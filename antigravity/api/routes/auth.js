const express = require('express');
const jwt = require('jsonwebtoken');
const { esTokenDeSesion } = require('../services/tokenSesion');
const crypto = require('crypto');
const pool = require('../../db/config');
const { sanitizeAvatar, parseAvatar } = require('../services/avatar');
const { validarPassword, huellaPassword } = require('../services/passwordPolicy');
const { esAdmin, RESPUESTA_SUSPENDIDA } = require('../services/suspension');
const totp = require('../services/totp');
const google = require('../services/google');
const { PLANES_DE_REGISTRO, diasDePruebaAlRegistrarse } = require('../services/billing');
const { verificarAuth } = require('../middleware/auth');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;

const { body, validationResult } = require('express-validator');
const { registroRateLimit, loginRateLimit, passwordResetRateLimit, twoFactorRateLimit, sanitizeLog, blacklistToken, checkBlacklist } = require('../middleware/security');

function getClientIP(req) {
    return req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
}

// Envía un correo de seguridad sin que un fallo del SMTP rompa la petición.
async function avisarPorCorreo(tipo, email, data) {
    try {
        const { sendEmail } = require('../../queue/workers/emailWorker');
        await sendEmail(tipo, email, data);
    } catch (e) {
        console.error(`[Auth] No se pudo enviar el correo "${tipo}":`, e.message);
    }
}

// Columnas que el login necesita (nunca SELECT *: lo que se lee aquí no debe poder filtrarse por error).
const COLS_LOGIN = 'id, nombre, email_dueno, password, plan, rol, color_principal, logo_url, onboarding_completado, trial_hasta, suscripcion_activa, avatar_config, totp_secret, totp_activo, totp_backup_codes, totp_ultimo_paso, intentos_login_fallidos, cuenta_bloqueada, suspendido';

function firmarToken(negocio, extra = {}) {
    return jwt.sign(
        { negocio_id: negocio.id, email: negocio.email_dueno, plan: negocio.plan, nombre: negocio.nombre, pv: huellaPassword(negocio.password), ...extra },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
}

// El token intermedio del segundo paso se firma con OTRA llave: ningún verificador de sesión
// (API, sockets, rate limit) puede confundirlo con un token de sesión real.
const SECRETO_2FA = () => `${JWT_SECRET}:2fa-pendiente`;

// Cuenta un intento fallido de login (contraseña o 2FA) y bloquea al llegar a 5.
// Devuelve true si la cuenta quedó bloqueada.
async function registrarFallo(negocio) {
    const intentos = (negocio.intentos_login_fallidos || 0) + 1;
    if (intentos >= 5) {
        await pool.query('UPDATE negocios SET intentos_login_fallidos = ?, cuenta_bloqueada = true WHERE id = ?', [intentos, negocio.id]);
        avisarPorCorreo('cuenta_bloqueada', negocio.email_dueno, {
            mensaje: 'Bloqueamos tu cuenta tras 5 intentos fallidos de inicio de sesión. Si fuiste tú, usa "Olvidé mi contraseña" para recuperarla. Si no fuiste tú, hazlo igual y elige una contraseña nueva.'
        });
        return true;
    }
    await pool.query('UPDATE negocios SET intentos_login_fallidos = ? WHERE id = ?', [intentos, negocio.id]);
    return false;
}

const RESPUESTA_BLOQUEADA = { error: 'Cuenta bloqueada por demasiados intentos. Usa "Olvidé mi contraseña" para recuperarla.', codigo: 'CUENTA_BLOQUEADA' };

// Cierra un login exitoso: limpia intentos y arma la respuesta con token de sesión.
async function completarLogin(negocio, res) {
    if (negocio.suspendido && !esAdmin(negocio.rol)) return res.status(403).json(RESPUESTA_SUSPENDIDA);
    await pool.query('UPDATE negocios SET intentos_login_fallidos = 0, ultimo_login = NOW() WHERE id = ?', [negocio.id]);
    const [modulos] = await pool.query(
        'SELECT modulo_name FROM negocio_modulos WHERE negocio_id = ? AND activo = true',
        [negocio.id]
    );
    const token = firmarToken(negocio, { rol: negocio.rol || 'negocio' });
    res.json({
        token,
        negocio: {
            id: negocio.id,
            nombre: negocio.nombre,
            email: negocio.email_dueno,
            plan: negocio.plan,
            rol: negocio.rol || 'negocio',
            color_principal: negocio.color_principal || '#00D9FF',
            logo_url: negocio.logo_url,
            onboarding_completado: Boolean(negocio.onboarding_completado),
            trial_hasta: negocio.trial_hasta,
            suscripcion_activa: Boolean(negocio.suscripcion_activa),
            modulos_activos: modulos.map(m => m.modulo_name),
            avatar: parseAvatar(negocio.avatar_config),
            dos_factores: Boolean(negocio.totp_activo)
        }
    });
}

class Error2FAIlegible extends Error {}
// Responde el caso anterior; devuelve false si el error es otro.
function responder2FAIlegible(res, error) {
    if (!(error instanceof Error2FAIlegible)) return false;
    res.status(409).json({
        error: 'El servidor no puede leer tu app autenticadora porque cambió su clave. Entra con uno de tus códigos de respaldo y vuelve a configurar la verificación en dos pasos.',
        codigo: '2FA_ILEGIBLE'
    });
    return true;
}

// Valida un código TOTP o de respaldo contra la cuenta. Devuelve true/false y consume lo usado.
async function validarSegundoFactor(negocio, codigo) {
    if (!negocio.totp_secret) return false;
    // El secreto está cifrado con TOTP_ENC_KEY (o JWT_SECRET). Si esa clave cambia en el servidor ya no se puede
    // leer; los códigos de respaldo se guardan como huella, no cifrados, así que deben seguir sirviendo.
    let secreto = null;
    try {
        secreto = totp.descifrar(negocio.totp_secret);
    } catch (_) {
        console.error(`[Auth] No se puede leer el secreto 2FA de la cuenta ${negocio.id}: ¿cambió TOTP_ENC_KEY o JWT_SECRET? Solo sirven los códigos de respaldo.`);
    }
    const paso = secreto === null ? null : totp.verificarCodigo(secreto, codigo, { ultimoPaso: negocio.totp_ultimo_paso });
    if (paso !== null) {
        // UPDATE condicional: si dos peticiones llegan a la vez con el mismo código, solo una gana.
        const [r] = await pool.query(
            'UPDATE negocios SET totp_ultimo_paso = ? WHERE id = ? AND (totp_ultimo_paso IS NULL OR totp_ultimo_paso < ?)',
            [paso, negocio.id, paso]
        );
        return r.affectedRows === 1;
    }
    let hashes = [];
    try { hashes = JSON.parse(negocio.totp_backup_codes || '[]'); } catch (_) { /* sin respaldo */ }
    const resto = totp.consumirCodigoRespaldo(hashes, codigo);
    if (!resto) {
        // Un código de la app (6 dígitos) nunca podrá validar: se explica y no cuenta como intento fallido,
        // para no bloquear la cuenta. Un código de respaldo equivocado sí cuenta, como siempre.
        if (secreto === null && /^\d{6}$/.test(String(codigo || '').replace(/\s/g, ''))) throw new Error2FAIlegible();
        return false;
    }
    const [r] = await pool.query(
        'UPDATE negocios SET totp_backup_codes = ? WHERE id = ? AND totp_backup_codes = ?',
        [JSON.stringify(resto), negocio.id, negocio.totp_backup_codes]
    );
    return r.affectedRows === 1;
}

// Lee el avatar guardado. Tolerante: si la migración (avatar_config) aún no se corrió, devuelve null.
async function leerAvatar(negocioId) {
    try {
        const [rows] = await pool.query('SELECT avatar_config FROM negocios WHERE id = ?', [negocioId]);
        return parseAvatar(rows[0] && rows[0].avatar_config);
    } catch (e) {
        return null;
    }
}

router.post('/registro', registroRateLimit, [
    body('email_dueno').isEmail().withMessage('Debe ser un correo electrónico válido').normalizeEmail(),
    body('password').custom((v, { req }) => {
        const error = validarPassword(v, { email: req.body.email_dueno });
        if (error) throw new Error(error);
        return true;
    }),
    body('nombre').trim().notEmpty().withMessage('El nombre es requerido'),
    body('plan').optional({ checkFalsy: true }).isIn(PLANES_DE_REGISTRO).withMessage('Ese plan no se puede elegir al crear la cuenta'),
    body('whatsapp').optional({ checkFalsy: true }).trim().isLength({ min: 7, max: 20 }).withMessage('El número de WhatsApp debe tener entre 7 y 20 caracteres')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email_dueno, password, nombre, whatsapp, terminos_aceptados } = req.body;

        const [existente] = await pool.query(
            'SELECT id FROM negocios WHERE email_dueno = ?',
            [email_dueno]
        );

        if (existente.length > 0) {
            return res.status(400).json({ error: 'El email ya está registrado' });
        }

        const bcrypt = require('bcryptjs');
        const passwordHash = bcrypt.hashSync(password, 12);
        const plan = req.body.plan || 'starter';
        // Con bot, la prueba NO empieza al registrarse sino al conectar WhatsApp (las fechas quedan en NULL).
        // Sin bot (la caja) empieza ya. Ver billing.diasDePruebaAlRegistrarse.
        const dias = diasDePruebaAlRegistrarse(plan);

        const [result] = await pool.query(
            `INSERT INTO negocios (nombre, email_dueno, whatsapp, password, plan, trial_hasta, suscripcion_fin, suscripcion_activa, terminos_aceptados, terminos_fecha, color_principal) 
             VALUES (?, ?, ?, ?, ?, IF(? > 0, DATE_ADD(NOW(), INTERVAL ? DAY), NULL), IF(? > 0, DATE_ADD(NOW(), INTERVAL ? DAY), NULL), true, ?, NOW(), '#00D9FF')`,
            [nombre, email_dueno, whatsapp, passwordHash, plan, dias, dias, dias, dias, terminos_aceptados || false]
        );

        // Avatar elegido en el registro (opcional). Se valida contra lista blanca antes de guardarlo.
        let avatar = null;
        if (req.body.avatar) {
            avatar = sanitizeAvatar(req.body.avatar);
            try {
                await pool.query('UPDATE negocios SET avatar_config = ? WHERE id = ?', [JSON.stringify(avatar), result.insertId]);
            } catch (e) {
                console.error('[Auth] No se pudo guardar el avatar (¿migración pendiente?):', e.message);
                avatar = null;
            }
        }

        const token = firmarToken({ id: result.insertId, email_dueno, plan, nombre, password: passwordHash });

        res.status(201).json({
            token,
            mensaje: 'Cuenta creada',
            negocio: {
                id: result.insertId,
                nombre,
                email: email_dueno,
                plan,
                trial_hasta: dias ? new Date(Date.now() + dias * 86400000).toISOString() : null,
                color_principal: '#00D9FF',
                onboarding_completado: false,
                avatar
            }
        });

    } catch (error) {
        console.error('[Auth] Error en registro:', error);
        res.status(500).json({ error: 'Error al crear la cuenta' });
    }
});

router.post('/login', [
    loginRateLimit,
    body('email').isEmail().withMessage('Debe ser un correo electrónico válido').normalizeEmail(),
    body('password').notEmpty().withMessage('La contraseña es requerida')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { email, password } = req.body;

        const [negocios] = await pool.query(
            `SELECT ${COLS_LOGIN} FROM negocios WHERE email_dueno = ?`,
            [email]
        );

        if (negocios.length === 0) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const negocio = negocios[0];

        if (negocio.cuenta_bloqueada) {
            return res.status(403).json({ error: 'Cuenta bloqueada por demasiados intentos. Usa "Olvidé mi contraseña" para recuperarla.', codigo: 'CUENTA_BLOQUEADA' });
        }

        // Verify password with bcrypt
        let passwordValida = false;
        if (negocio.password) {
            const bcrypt = require('bcryptjs');
            passwordValida = bcrypt.compareSync(password, negocio.password);
        }

        if (!passwordValida) {
            if (await registrarFallo(negocio)) return res.status(403).json(RESPUESTA_BLOQUEADA);
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        // Con 2FA activo la contraseña sola no abre sesión: se entrega un token corto que
        // solo sirve para /login/2fa. Los intentos no se reinician hasta completar el segundo paso.
        if (negocio.totp_activo) {
            const token2fa = jwt.sign({ negocio_id: negocio.id, proposito: '2fa', pv: huellaPassword(negocio.password) }, SECRETO_2FA(), { expiresIn: '5m' });
            return res.json({ requiere_2fa: true, token_2fa: token2fa });
        }

        return await completarLogin(negocio, res);

    } catch (error) {
        console.error('[Auth] Error en login:', error);
        res.status(500).json({ error: 'Error al iniciar sesión' });
    }
});

router.post('/login/2fa', [
    twoFactorRateLimit,
    body('token_2fa').isString().isLength({ min: 20, max: 1000 }),
    body('codigo').isString().isLength({ min: 6, max: 12 })
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: 'Ingresa el código de 6 dígitos' });
    try {
        let decoded;
        try {
            decoded = jwt.verify(req.body.token_2fa, SECRETO_2FA());
        } catch (_) {
            return res.status(401).json({ error: 'El tiempo para ingresar el código venció. Inicia sesión de nuevo.', codigo: 'TOKEN_2FA_EXPIRADO' });
        }
        if (decoded.proposito !== '2fa') return res.status(401).json({ error: 'Token inválido' });

        const [negocios] = await pool.query(`SELECT ${COLS_LOGIN} FROM negocios WHERE id = ?`, [decoded.negocio_id]);
        const negocio = negocios[0];
        if (!negocio || !negocio.totp_activo) return res.status(401).json({ error: 'Token inválido' });
        if (negocio.cuenta_bloqueada) return res.status(403).json(RESPUESTA_BLOQUEADA);
        if (decoded.pv !== huellaPassword(negocio.password)) {
            return res.status(401).json({ error: 'Inicia sesión de nuevo.', codigo: 'TOKEN_2FA_EXPIRADO' });
        }

        if (!(await validarSegundoFactor(negocio, req.body.codigo))) {
            if (await registrarFallo(negocio)) return res.status(403).json(RESPUESTA_BLOQUEADA);
            return res.status(401).json({ error: 'Código incorrecto', codigo: 'CODIGO_2FA_INVALIDO' });
        }
        return await completarLogin(negocio, res);
    } catch (error) {
        if (responder2FAIlegible(res, error)) return;
        console.error('[Auth] Error en login 2FA:', error);
        res.status(500).json({ error: 'Error al verificar el código' });
    }
});

// ============ ENTRAR CON GOOGLE ============
// Solo abre cuentas que ya la enlazaron desde Ajustes (con su contraseña): nunca se empareja sola por el correo.
// Las columnas google_* se consultan únicamente aquí: el ingreso con contraseña no depende de ellas.

router.get('/google/config', (req, res) => res.json({ client_id: google.clientId() }));

router.post('/google', [
    loginRateLimit,
    body('credential').isString().isLength({ min: 100, max: 4000 })
], async (req, res) => {
    if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'No llegó la respuesta de Google. Intenta de nuevo.' });
    try {
        const cuenta = await google.verificarCredencial(req.body.credential);
        if (!cuenta) return res.status(401).json({ error: 'No pudimos comprobar tu cuenta de Google. Intenta de nuevo.' });
        const [negocios] = await pool.query(`SELECT ${COLS_LOGIN} FROM negocios WHERE google_sub = ?`, [cuenta.sub]);
        const negocio = negocios[0];
        if (!negocio) {
            return res.status(404).json({
                error: 'Esa cuenta de Google todavía no está enlazada. Entra con tu correo y contraseña y enlázala en Ajustes → Seguridad.',
                codigo: 'GOOGLE_SIN_ENLAZAR'
            });
        }
        if (negocio.cuenta_bloqueada) return res.status(403).json(RESPUESTA_BLOQUEADA);
        // Google no reemplaza la verificación en dos pasos: si está activa, se pide igual.
        if (negocio.totp_activo) {
            const token2fa = jwt.sign({ negocio_id: negocio.id, proposito: '2fa', pv: huellaPassword(negocio.password) }, SECRETO_2FA(), { expiresIn: '5m' });
            return res.json({ requiere_2fa: true, token_2fa: token2fa });
        }
        return await completarLogin(negocio, res);
    } catch (error) {
        console.error('[Auth] Error en login con Google:', error);
        res.status(500).json({ error: 'No se pudo entrar con Google' });
    }
});

router.get('/google/estado', verificarAuth, async (req, res) => {
    try {
        const [r] = await pool.query('SELECT google_email, google_sub, totp_activo FROM negocios WHERE id = ?', [req.negocioId]);
        res.json({
            disponible: Boolean(google.clientId()),
            client_id: google.clientId(),
            enlazada: Boolean(r[0]?.google_sub),
            correo: r[0]?.google_email || null,
            pide_codigo: Boolean(r[0]?.totp_activo)
        });
    } catch (error) {
        console.error('[Auth] Error estado Google:', error);
        res.status(500).json({ error: 'No se pudo consultar' });
    }
});

// Agregar o quitar una puerta de entrada pide la contraseña (y el código si hay dos pasos): una sesión abierta no basta.
async function confirmarParaGoogle(negocio, { password, codigo }) {
    const bcrypt = require('bcryptjs');
    if (!password || !negocio?.password || !bcrypt.compareSync(String(password), negocio.password)) return 'Contraseña incorrecta';
    if (negocio.totp_activo && !(await validarSegundoFactor(negocio, codigo))) return 'Código incorrecto';
    return null;
}

router.post('/google/enlazar', verificarAuth, twoFactorRateLimit, async (req, res) => {
    try {
        const negocio = await cargarNegocio2FA(req.negocioId);
        const problema = await confirmarParaGoogle(negocio, req.body);
        if (problema) return res.status(401).json({ error: problema });
        const cuenta = await google.verificarCredencial(req.body.credential);
        if (!cuenta) return res.status(400).json({ error: 'No pudimos comprobar tu cuenta de Google. Intenta de nuevo.' });
        await pool.query('UPDATE negocios SET google_sub = ?, google_email = ? WHERE id = ?', [cuenta.sub, cuenta.email, negocio.id]);
        avisarPorCorreo('google_enlazado', negocio.email_dueno, {});
        res.json({ enlazada: true, correo: cuenta.email });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Esa cuenta de Google ya está enlazada a otro negocio.' });
        if (responder2FAIlegible(res, error)) return;
        console.error('[Auth] Error al enlazar Google:', error);
        res.status(500).json({ error: 'No se pudo enlazar' });
    }
});

router.post('/google/quitar', verificarAuth, twoFactorRateLimit, async (req, res) => {
    try {
        const negocio = await cargarNegocio2FA(req.negocioId);
        const problema = await confirmarParaGoogle(negocio, req.body);
        if (problema) return res.status(401).json({ error: problema });
        await pool.query('UPDATE negocios SET google_sub = NULL, google_email = NULL WHERE id = ?', [negocio.id]);
        res.json({ enlazada: false });
    } catch (error) {
        if (responder2FAIlegible(res, error)) return;
        console.error('[Auth] Error al quitar Google:', error);
        res.status(500).json({ error: 'No se pudo quitar' });
    }
});

// ============ VERIFICACIÓN EN DOS PASOS (configuración, requiere sesión) ============

async function cargarNegocio2FA(id) {
    const [r] = await pool.query(
        'SELECT id, email_dueno, password, totp_secret, totp_activo, totp_backup_codes, totp_ultimo_paso FROM negocios WHERE id = ?', [id]
    );
    return r[0];
}

// Pide contraseña + (código o respaldo) para acciones sensibles: robar una sesión abierta no basta.
async function confirmarIdentidad(negocio, { password, codigo }) {
    const bcrypt = require('bcryptjs');
    if (!password || !negocio.password || !bcrypt.compareSync(String(password), negocio.password)) return 'Contraseña incorrecta';
    if (!(await validarSegundoFactor(negocio, codigo))) return 'Código incorrecto';
    return null;
}

router.get('/2fa/estado', verificarAuth, async (req, res) => {
    try {
        const n = await cargarNegocio2FA(req.negocioId);
        let restantes = 0;
        try { restantes = JSON.parse(n.totp_backup_codes || '[]').length; } catch (_) { /* vacío */ }
        // legible = false: la clave del servidor cambió y la app autenticadora ya no sirve (hay que reconfigurar).
        let legible = true;
        if (n.totp_activo) {
            try { totp.descifrar(n.totp_secret); } catch (_) { legible = false; }
        }
        res.json({ activo: Boolean(n.totp_activo), codigos_respaldo_restantes: n.totp_activo ? restantes : 0, legible });
    } catch (error) {
        console.error('[Auth] Error estado 2FA:', error);
        res.status(500).json({ error: 'Error consultando la verificación en dos pasos' });
    }
});

router.post('/2fa/setup', verificarAuth, twoFactorRateLimit, async (req, res) => {
    try {
        const n = await cargarNegocio2FA(req.negocioId);
        if (n.totp_activo) return res.status(400).json({ error: 'La verificación en dos pasos ya está activa' });
        const secreto = totp.generarSecreto();
        // Queda inactivo hasta que se confirme con un código real (/2fa/activar).
        await pool.query('UPDATE negocios SET totp_secret = ?, totp_activo = false, totp_ultimo_paso = NULL WHERE id = ?', [totp.cifrar(secreto), n.id]);
        res.json({ secreto, otpauth_url: totp.otpauthUrl(secreto, n.email_dueno) });
    } catch (error) {
        console.error('[Auth] Error setup 2FA:', error);
        res.status(500).json({ error: 'No se pudo iniciar la configuración' });
    }
});

router.post('/2fa/activar', verificarAuth, twoFactorRateLimit, async (req, res) => {
    try {
        const n = await cargarNegocio2FA(req.negocioId);
        if (n.totp_activo) return res.status(400).json({ error: 'La verificación en dos pasos ya está activa' });
        if (!n.totp_secret) return res.status(400).json({ error: 'Primero genera el código QR' });
        const paso = totp.verificarCodigo(totp.descifrar(n.totp_secret), req.body.codigo);
        if (paso === null) return res.status(401).json({ error: 'Código incorrecto. Revisa que la hora de tu celular sea automática.', codigo: 'CODIGO_2FA_INVALIDO' });
        const { claros, hashes } = totp.generarCodigosRespaldo(8);
        await pool.query(
            'UPDATE negocios SET totp_activo = true, totp_backup_codes = ?, totp_ultimo_paso = ? WHERE id = ?',
            [JSON.stringify(hashes), paso, n.id]
        );
        avisarPorCorreo('dos_factores_activado', n.email_dueno, {});
        // Los códigos de respaldo se muestran UNA sola vez: en la base solo queda su hash.
        res.json({ activo: true, codigos_respaldo: claros });
    } catch (error) {
        console.error('[Auth] Error activar 2FA:', error);
        res.status(500).json({ error: 'No se pudo activar' });
    }
});

router.post('/2fa/desactivar', verificarAuth, twoFactorRateLimit, async (req, res) => {
    try {
        const n = await cargarNegocio2FA(req.negocioId);
        if (!n.totp_activo) return res.status(400).json({ error: 'La verificación en dos pasos no está activa' });
        const problema = await confirmarIdentidad(n, req.body);
        if (problema) return res.status(401).json({ error: problema });
        await pool.query('UPDATE negocios SET totp_activo = false, totp_secret = NULL, totp_backup_codes = NULL, totp_ultimo_paso = NULL WHERE id = ?', [n.id]);
        avisarPorCorreo('dos_factores_desactivado', n.email_dueno, {});
        res.json({ activo: false });
    } catch (error) {
        if (responder2FAIlegible(res, error)) return;
        console.error('[Auth] Error desactivar 2FA:', error);
        res.status(500).json({ error: 'No se pudo desactivar' });
    }
});

router.post('/2fa/codigos-respaldo', verificarAuth, twoFactorRateLimit, async (req, res) => {
    try {
        const n = await cargarNegocio2FA(req.negocioId);
        if (!n.totp_activo) return res.status(400).json({ error: 'La verificación en dos pasos no está activa' });
        const problema = await confirmarIdentidad(n, req.body);
        if (problema) return res.status(401).json({ error: problema });
        const { claros, hashes } = totp.generarCodigosRespaldo(8);
        // Reemplaza los anteriores (que quedan inservibles).
        await pool.query('UPDATE negocios SET totp_backup_codes = ? WHERE id = ?', [JSON.stringify(hashes), n.id]);
        res.json({ codigos_respaldo: claros });
    } catch (error) {
        if (responder2FAIlegible(res, error)) return;
        console.error('[Auth] Error regenerando códigos:', error);
        res.status(500).json({ error: 'No se pudieron generar los códigos' });
    }
});

router.post('/logout', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            try {
                const decoded = jwt.verify(token, JWT_SECRET);
                if (decoded && decoded.exp) {
                    await blacklistToken(token, decoded.exp);
                }
            } catch (err) {
                // Token falso o ya vencido: no hay nada que revocar.
                if (!['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(err.name)) console.error('[Auth] No se pudo revocar el token:', err.message);
            }
        }
        res.json({ mensaje: 'Sesión cerrada' });
    } catch (error) {
        res.status(500).json({ error: 'Error al cerrar sesión' });
    }
});

router.get('/verify', checkBlacklist, async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Token requerido' });
        }

        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        if (!esTokenDeSesion(decoded)) return res.status(401).json({ error: 'Token inválido' });

        const [negocios] = await pool.query(
            'SELECT id, nombre, email_dueno, plan, color_principal, logo_url, onboarding_completado, trial_hasta, suscripcion_activa, rol, totp_activo, password, suspendido FROM negocios WHERE id = ?',
            [decoded.negocio_id]
        );

        if (negocios.length === 0) {
            return res.status(401).json({ error: 'Negocio no encontrado' });
        }

        const negocio = negocios[0];

        if (negocio.suspendido && !esAdmin(negocio.rol)) return res.status(401).json(RESPUESTA_SUSPENDIDA);

        // Misma regla que verificarAuth: cambiar la contraseña cierra las sesiones anteriores.
        if (decoded.pv && decoded.pv !== huellaPassword(negocio.password)) {
            return res.status(401).json({ error: 'Tu contraseña cambió. Inicia sesión de nuevo.', codigo: 'SESION_REVOCADA' });
        }

        const [modulos] = await pool.query(
            'SELECT modulo_name FROM negocio_modulos WHERE negocio_id = ? AND activo = true',
            [negocio.id]
        );
        const modulosActivos = modulos.map(m => m.modulo_name);

        res.json({
            negocio: {
                id: negocio.id,
                nombre: negocio.nombre,
                email: negocio.email_dueno,
                plan: negocio.plan,
                rol: negocio.rol || 'negocio',
                color_principal: negocio.color_principal,
                logo_url: negocio.logo_url,
                onboarding_completado: Boolean(negocio.onboarding_completado),
                trial_hasta: negocio.trial_hasta,
                suscripcion_activa: Boolean(negocio.suscripcion_activa),
                modulos_activos: modulosActivos,
                avatar: await leerAvatar(negocio.id),
                dos_factores: Boolean(negocio.totp_activo)
            }
        });
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expirado' });
        }
        res.status(401).json({ error: 'Token inválido' });
    }
});

// ============ RECUPERACIÓN DE CONTRASEÑA ============

const MENSAJE_RECUPERACION = 'Si el correo está registrado, te enviamos un enlace para recuperar tu contraseña. Revisa también tu carpeta de spam.';

router.post('/forgot-password', [
    passwordResetRateLimit,
    body('email').isEmail().withMessage('Email requerido').normalizeEmail()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: 'Email requerido' });
    try {
        const { email } = req.body;

        const [negocios] = await pool.query('SELECT id FROM negocios WHERE email_dueno = ?', [email]);
        if (negocios.length === 0) {
            // Misma respuesta exista o no el correo, para no revelar qué correos tienen cuenta.
            return res.json({ success: true, mensaje: MENSAJE_RECUPERACION });
        }

        const resetToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
        const expires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutos de validez

        await pool.query(
            'UPDATE negocios SET reset_token_hash = ?, reset_token_expires = ? WHERE id = ?',
            [tokenHash, expires, negocios[0].id]
        );

        const base = process.env.FRONTEND_URL || 'http://localhost:5173';
        const enlace = `${base.replace(/\/$/, '')}/reset-password?token=${resetToken}&email=${encodeURIComponent(email)}`;

        if (process.env.SMTP_USER && process.env.SMTP_PASS) {
            await avisarPorCorreo('recuperar_password', email, { enlace });
        } else if (process.env.NODE_ENV !== 'production') {
            console.log(`[Seguridad] SMTP sin configurar. Enlace de recuperación (solo dev): ${enlace}`);
        } else {
            console.error('[Seguridad] Falta SMTP_USER/SMTP_PASS: no se pudo enviar el correo de recuperación');
        }

        res.json({ success: true, mensaje: MENSAJE_RECUPERACION });
    } catch (error) {
        console.error('[Auth] Error forgot password:', error);
        res.status(500).json({ error: 'Error procesando solicitud' });
    }
});

router.post('/reset-password', [
    passwordResetRateLimit,
    body('email').isEmail().normalizeEmail(),
    body('token').isString().isLength({ min: 20, max: 200 })
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: 'Datos incompletos' });
    try {
        const { email, token, newPassword } = req.body;

        const errorPassword = validarPassword(newPassword, { email });
        if (errorPassword) return res.status(400).json({ error: errorPassword });

        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

        const [negocios] = await pool.query(
            'SELECT id FROM negocios WHERE email_dueno = ? AND reset_token_hash = ? AND reset_token_expires > NOW()',
            [email, tokenHash]
        );

        if (negocios.length === 0) {
            return res.status(400).json({ error: 'El enlace es inválido o ha expirado. Solicita uno nuevo.' });
        }

        const bcrypt = require('bcryptjs');
        const passwordHash = bcrypt.hashSync(newPassword, 12);

        // Además de cambiar la contraseña: el enlace es de un solo uso y se desbloquea la
        // cuenta (poder leer el correo prueba que es el dueño). Cambiar el hash invalida
        // las sesiones abiertas antes (ver huellaPassword).
        await pool.query(
            `UPDATE negocios SET password = ?, reset_token_hash = NULL, reset_token_expires = NULL,
                    intentos_login_fallidos = 0, cuenta_bloqueada = false WHERE id = ?`,
            [passwordHash, negocios[0].id]
        );

        // Recuperar la cuenta también quita Google: si alguien ajeno la había enlazado, pierde esa entrada.
        try {
            await pool.query('UPDATE negocios SET google_sub = NULL, google_email = NULL WHERE id = ?', [negocios[0].id]);
        } catch (e) {
            console.error('[Auth] No se pudo quitar Google (¿migración pendiente?):', e.message);
        }

        avisarPorCorreo('password_cambiada', email, {});

        res.json({ success: true, mensaje: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' });
    } catch (error) {
        console.error('[Auth] Error reset password:', error);
        res.status(500).json({ error: 'Error actualizando contraseña' });
    }
});

module.exports = router;
