// Puente con la "caja" (inventario, ventas y plata para emprendedores, app aparte
// en Spring Boot). Antigravity solo vende el plan y prueba quién es el cliente:
// aquí se emite un JWT de corta vida que la caja valida con su propio secreto
// (CAJA_JWT_SECRET, distinto de JWT_SECRET — la caja nunca debe poder forjar ni
// aceptar tokens del panel).
const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../../db/config');
const { verificarAuth } = require('../middleware/auth');
const { injectTenantId } = require('../middleware/tenant');
const { hasFeature } = require('../../config/planConfig');
const { calcularEstado, stripeSubIdDe } = require('../services/billing');
const { porVencerDe } = require('../services/renovacion');

const router = express.Router();

const ISSUER = 'antigravity';
const AUDIENCE = 'caja';
// Desde la pantalla de la caja se entra con correo y contraseña: con 12 horas habría que escribirlos todos los días.
// Dura lo mismo que la sesión del panel; CAJA_TOKEN_EXPIRA lo cambia (p. ej. 12h, 3d).
const EXPIRA_EN = '7d';

// billing.calcularEstado distingue 5 estados; la caja solo entiende 3.
//   trial      -> trial
//   activa     -> activo
//   cancelada  -> activo   (ya pagó el ciclo: conserva acceso hasta vigente_hasta)
//   vencida / inactiva -> vencido
const ESTADO_CAJA = {
    trial: 'trial',
    activa: 'activo',
    cancelada: 'activo',
    vencida: 'vencido',
    inactiva: 'vencido',
};

function estadoParaCaja(negocio, ahora = new Date()) {
    if (negocio.suspendido) return { estado: 'vencido', vigente_hasta: null };
    const { estado, acceso_hasta } = calcularEstado(negocio, ahora);
    return {
        estado: ESTADO_CAJA[estado] || 'vencido',
        vigente_hasta: acceso_hasta ? new Date(acceso_hasta).toISOString() : null,
    };
}

// Desde cuántos días antes avisa renovacion.js (etapas «faltan 3» y «falta 1»).
const DIAS_DE_AVISO = 3;
const MS_DIA = 24 * 60 * 60 * 1000;

// ¿La caja debe recordarle a esta cuenta que renueve? El criterio es el de porVencerDe: nunca a quien se le cobra solo.
// Se pregunta como si ya faltaran 3 días porque el token dura 7: quien entra con 5 por delante también tiene que ver
// la franja cuando llegue el momento (la caja cuenta los días con `vigente_hasta`). Ante un fallo no se pide pagar:
// entrar a la caja no depende de este aviso.
async function debeRecordarPago(negocioId, negocio, { pool, ahora, buscarStripe }) {
    if (negocio.rol !== 'negocio') return false;   // igual que el panel: al administrador no se le cobra
    const { acceso_hasta } = calcularEstado(negocio, ahora);
    if (!acceso_hasta) return false;
    const alAvisar = new Date(Math.max(ahora.getTime(), new Date(acceso_hasta).getTime() - DIAS_DE_AVISO * MS_DIA));
    try {
        const stripeSubId = await buscarStripe(negocioId);
        return !!(await porVencerDe(pool, negocioId, negocio, { stripeSubId, ahora: alAvisar }));
    } catch (error) {
        console.warn(`[Caja] No se pudo saber si el negocio ${negocioId} paga a mano:`, error.code || error.message);
        return false;
    }
}

// Enlaces: cuentas de Antigravity que usan un negocio que YA existe en la caja (p. ej. el dueño, cuyos datos de
// siempre están como negocio 1). Sin mover ningún dato: el token le dice a la caja "este es el negocio N".
//   CAJA_ENLACES="dueno@correo.co:1,42:5"   → la clave es el correo o el id de Antigravity; el valor, el negocio de la caja.
// Cualquier otra cuenta entra a su propio negocio, que es el número de su cuenta en Antigravity.
function parsearEnlaces(texto) {
    const porEmail = new Map();
    const porId = new Map();
    for (const par of String(texto || '').split(',')) {
        const corte = par.lastIndexOf(':');
        if (corte < 1) continue;
        const clave = par.slice(0, corte).trim();
        const destino = Number(par.slice(corte + 1).trim());
        if (!clave || !Number.isInteger(destino) || destino <= 0) continue;
        if (clave.includes('@')) porEmail.set(clave.toLowerCase(), destino);
        else if (/^\d+$/.test(clave)) porId.set(Number(clave), destino);
    }
    return { porEmail, porId };
}

// El negocio 1 de la caja es el del dueño (el del PIN). Si una cuenta de Antigravity cualquiera tuviera el id 1,
// entraría a esos datos: por eso nadie llega al negocio reservado si no está enlazado a propósito.
const NEGOCIO_RESERVADO_POR_DEFECTO = 1;

// Solo horas o días (12h, 7d); cualquier otra cosa se ignora para no emitir accesos de duración rara.
function duracion(texto) {
    const limpio = String(texto || '').trim();
    return /^[1-9]\d{0,2}[hd]$/.test(limpio) ? limpio : EXPIRA_EN;
}

// Qué negocio de la caja corresponde a una cuenta. `permitido` es falso si caería en el reservado sin estar enlazada.
function negocioEnCaja(id, email, env) {
    const enlaces = parsearEnlaces(env.CAJA_ENLACES);
    const correo = String(email || '').trim().toLowerCase();
    const enlazado = enlaces.porEmail.get(correo) ?? enlaces.porId.get(id);
    const negocioCaja = enlazado ?? id;
    const crudo = String(env.CAJA_NEGOCIO_RESERVADO ?? '').trim();
    const reservado = /^\d+$/.test(crudo) ? Number(crudo) : NEGOCIO_RESERVADO_POR_DEFECTO;   // 0 lo apaga
    return { negocioCaja, enlazado, reservado, permitido: enlazado !== undefined || negocioCaja !== reservado };
}

// Pantalla de pago del panel. `pagar=1` abre directo el cobro del plan que ya tiene la cuenta (ver SuscripcionPage).
function urlRenovar(env) {
    const base = String(env.FRONTEND_URL || 'http://localhost:5173').trim().replace(/\/+$/, '');
    return `${base}/suscripcion?pagar=1&desde=caja`;
}

// Para saber si la API y la caja usan la misma clave sin mostrarla: largo y 8 letras de su resumen SHA-256.
// `node caja-check.js` calcula la misma huella con la clave de la caja.
function huellaDeClave(secreto) {
    const texto = String(secreto);
    const avisos = [];
    if (texto !== texto.trim()) avisos.push('tiene espacios o saltos de línea en los bordes');
    if (/^["']|["']$/.test(texto)) avisos.push('tiene comillas');
    if (texto.includes('${{')) avisos.push('la referencia de Railway no se resolvió');
    const huella = crypto.createHash('sha256').update(texto).digest('hex').slice(0, 8);
    return `${texto.length} caracteres, huella ${huella}${avisos.length ? ' (OJO: ' + avisos.join(', ') + ')' : ''}`;
}

// Todo lo que hay que comprobar antes de hablar con la caja: configuración, plan, estado de la suscripción y a qué
// negocio de la caja corresponde esta cuenta. Devuelve { fallo: { status, body } } o { token, negocioCaja, urlCaja }.
// `buscarStripe` solo lo pasa quien abre la caja: las lecturas del panel no necesitan el recordatorio de pago.
async function prepararAcceso(req, { pool, env, ahora, buscarStripe = null }) {
    const secreto = env.CAJA_JWT_SECRET;
    const urlCaja = env.CAJA_URL;
    if (!secreto || !urlCaja) {
        console.error('[Caja] Faltan CAJA_JWT_SECRET y/o CAJA_URL en las variables de entorno');
        return { fallo: { status: 503, body: {
            error: 'La caja no está configurada en este servidor',
            codigo: 'CAJA_NO_CONFIGURADA'
        } } };
    }

    const { id, nombre, plan } = req.negocio;

    if (!hasFeature(plan, 'cajaInventario')) {
        return { fallo: { status: 403, body: {
            error: 'Tu plan no incluye la caja. Cambia al plan Emprendedor para usarla.',
            codigo: 'PLAN_INSUFICIENTE',
            plan_actual: plan,
            upgrade_url: '/dashboard/plan'
        } } };
    }

    const [rows] = await pool.execute(
        `SELECT suscripcion_activa, suscripcion_inicio, suscripcion_fin, trial_hasta, rol
         FROM negocios WHERE id = ?`,
        [id]
    );
    if (!rows[0]) {
        return { fallo: { status: 404, body: { error: 'Negocio no encontrado', codigo: 'NEGOCIO_NO_EXISTE' } } };
    }

    const momento = ahora();
    const { estado, vigente_hasta } = estadoParaCaja(rows[0], momento);

    const { negocioCaja, enlazado, reservado, permitido } = negocioEnCaja(id, req.negocio.email, env);
    if (!permitido) {
        console.error(`[Caja] La cuenta ${id} coincide con el negocio reservado ${reservado} de la caja y no está enlazada: no se emite token`);
        return { fallo: { status: 403, body: {
            error: 'Esta cuenta todavía no se puede conectar a la caja. Escríbenos y la activamos.',
            codigo: 'CAJA_NEGOCIO_RESERVADO'
        } } };
    }
    if (enlazado !== undefined) console.log(`[Caja] Cuenta ${id} enlazada al negocio ${negocioCaja} de la caja`);

    const recordar = !!buscarStripe && await debeRecordarPago(id, rows[0], { pool, ahora: momento, buscarStripe });

    // Nunca ha pagado (prueba gratis o plan regalado), el mismo criterio de los avisos por correo y WhatsApp. Ya vencida,
    // la caja no podría distinguir «se acabó tu prueba» de «tu plan venció».
    const sinPagar = !rows[0].suscripcion_inicio;

    // `renovar`: a dónde manda la caja a quien se le acabó la prueba (o el mes). Va dentro del token firmado para que
    // la caja no necesite saber la dirección del panel ni pueda mandar a otro sitio.
    // `recordar_pago`: avisar antes de vencer (la caja no sabe si la cuenta se cobra sola).
    const token = jwt.sign(
        { negocio_id: negocioCaja, nombre, plan, estado, vigente_hasta, renovar: urlRenovar(env), ...(recordar && { recordar_pago: true }), ...(sinPagar && { prueba: true }) },
        secreto,
        { algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE, expiresIn: duracion(env.CAJA_TOKEN_EXPIRA) }
    );

    return { token, negocioCaja, urlCaja, secreto };
}

// Fábrica para poder probar el handler sin base de datos ni servidor.
function crearTokenHandler({ pool = db, env = process.env, ahora = () => new Date(), buscarStripe = stripeSubIdDe } = {}) {
    return async function emitirTokenCaja(req, res) {
        try {
            const acceso = await prepararAcceso(req, { pool, env, ahora, buscarStripe });
            if (acceso.fallo) return res.status(acceso.fallo.status).json(acceso.fallo.body);
            const { token, negocioCaja, urlCaja, secreto } = acceso;

            console.log(`[Caja] Acceso firmado para el negocio ${negocioCaja} con una clave de ${huellaDeClave(secreto)}`);

            // El token va en el fragmento (#), no en el query: el fragmento no viaja
            // al servidor de la caja ni queda en sus logs de acceso.
            res.json({ token, url: urlCaja.replace(/\/+$/, '') + '/#token=' + token });
        } catch (error) {
            console.error('[Caja] Error emitiendo token:', error.message);
            res.status(500).json({ error: 'Error al abrir la caja' });
        }
    };
}

// Las analíticas de la caja dentro del panel de Antigravity. El navegador nunca habla con la caja: lo hace este
// servidor con un token de 5 minutos, así el plan y el negocio se comprueban aquí y el panel no necesita CORS.
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

function hoyBogota(ahora) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora);
}

function rangoDe(query, ahora) {
    const hoy = hoyBogota(ahora);
    const hasta = FECHA.test(query.hasta || '') ? query.hasta : hoy;
    let desde = FECHA.test(query.desde || '') ? query.desde : null;
    if (!desde) {
        const d = new Date(`${hasta}T12:00:00Z`);
        d.setUTCDate(d.getUTCDate() - 29);
        desde = d.toISOString().slice(0, 10);
    }
    return desde <= hasta ? { desde, hasta } : { desde: hasta, hasta: desde };
}

// Lee de la caja con un token propio de 5 minutos (el de 7 días solo sirve para la pantalla de la caja).
// `rutas(req, ahora)` dice qué pedir; `armar` convierte lo recibido en la respuesta del panel.
function crearLecturaHandler({ rutas, armar, etiqueta }, { pool = db, env = process.env, ahora = () => new Date(), pedir = fetch } = {}) {
    return async function leerDeLaCaja(req, res) {
        try {
            const acceso = await prepararAcceso(req, { pool, env, ahora });
            if (acceso.fallo) return res.status(acceso.fallo.status).json(acceso.fallo.body);

            const { negocio_id, nombre, plan, estado, vigente_hasta } = jwt.decode(acceso.token);
            const corto = jwt.sign({ negocio_id, nombre, plan, estado, vigente_hasta }, env.CAJA_JWT_SECRET,
                { algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE, expiresIn: '5m' });

            const base = acceso.urlCaja.replace(/\/+$/, '');
            const cabeceras = { Authorization: `Bearer ${corto}`, Accept: 'application/json' };
            const leer = async (ruta) => {
                const r = await pedir(base + ruta, { headers: cabeceras, signal: AbortSignal.timeout(15000) });
                if (!r.ok) throw new Error(`La caja respondió ${r.status} en ${ruta.split('?')[0]}`);
                return r.json();
            };

            const { pedidos, contexto } = rutas(req, ahora());
            const recibido = await Promise.all(pedidos.map(leer));
            res.json({ origen: 'caja', negocio: { id: acceso.negocioCaja, nombre }, ...contexto, ...armar(recibido, contexto) });
        } catch (error) {
            console.error(`[Caja] Error leyendo ${etiqueta}:`, error.message);
            res.status(502).json({
                error: 'No pudimos leer los datos de tu caja. Intenta de nuevo en un momento.',
                codigo: 'CAJA_NO_RESPONDE'
            });
        }
    };
}

// Estadísticas del periodo: el reporte y el cierre del mes.
function crearAnaliticasHandler(opciones = {}) {
    return crearLecturaHandler({
        etiqueta: 'analíticas',
        rutas: (req, ahora) => {
            const { desde, hasta } = rangoDe(req.query || {}, ahora);
            const mes = MES.test(String(req.query?.mes || '')) ? String(req.query.mes) : hasta.slice(0, 7);
            return {
                pedidos: [`/api/reportes?desde=${desde}&hasta=${hasta}`, `/api/reportes/mes?mes=${mes}`],
                contexto: { desde, hasta, mes },
            };
        },
        armar: ([reporte, cierre]) => ({ reporte, cierre }),
    }, opciones);
}

// Lo de hoy para la portada del panel: lo mismo que ve el dueño al abrir la caja, sin lo que no hace falta.
function resumenDeHoy(estado) {
    const hoy = estado?.hoy || {};
    const productos = Array.isArray(estado?.productos) ? estado.productos : [];
    return {
        perfil: typeof estado?.perfil === 'string' ? estado.perfil : null,
        dia: estado?.dia || null,
        hoy: {
            total: hoy.total || 0, nequi: hoy.nequi || 0, efectivo: hoy.efectivo || 0,
            unidades: hoy.unidades || 0, ganancia: hoy.ganancia || 0, gastos: hoy.gastos || 0,
            porSabor: Array.isArray(hoy.porSabor) ? hoy.porSabor.slice(0, 5) : [],
        },
        meta: { valor: estado?.meta?.valor || 0, racha: estado?.meta?.racha || 0 },
        ultimas: Array.isArray(estado?.ultimas) ? estado.ultimas.slice(0, 6) : [],
        porAcabar: productos
            .filter((p) => p.activo !== false && p.stockMinimo > 0 && p.stock <= p.stockMinimo)
            .sort((a, b) => a.stock - b.stock)
            .slice(0, 6)
            .map((p) => ({ id: p.id, nombre: p.nombre || p.sabor, stock: p.stock, stockMinimo: p.stockMinimo })),
    };
}

function crearHoyHandler(opciones = {}) {
    return crearLecturaHandler({
        etiqueta: 'el día',
        rutas: () => ({ pedidos: ['/api/estado'], contexto: {} }),
        armar: ([estado]) => resumenDeHoy(estado),
    }, opciones);
}

// Para el administrador de la plataforma (ver api/routes/admin.js): ¿esta cuenta usa la caja?
function usaCaja(negocio, env = process.env) {
    return hasFeature(negocio.plan, 'cajaInventario') || negocioEnCaja(negocio.id, negocio.email_dueno, env).enlazado !== undefined;
}

// El reporte de caja de UN negocio para el administrador. El token va siempre como "vencido": la caja solo
// deja leer con él. Se devuelven totales, días y productos; nada de clientes ni fiados.
async function leerVentasDeCaja(negocio, query, { env = process.env, ahora = () => new Date(), pedir = fetch } = {}) {
    if (!env.CAJA_JWT_SECRET || !env.CAJA_URL) throw new Error('La caja no está configurada en este servidor');
    const { negocioCaja, permitido } = negocioEnCaja(negocio.id, negocio.email_dueno, env);
    if (!permitido) throw new Error('Esta cuenta no está conectada a la caja');

    const token = jwt.sign(
        { negocio_id: negocioCaja, nombre: negocio.nombre, plan: negocio.plan, estado: 'vencido', vigente_hasta: null },
        env.CAJA_JWT_SECRET, { algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE, expiresIn: '5m' });
    const { desde, hasta } = rangoDe(query || {}, ahora());
    const r = await pedir(`${env.CAJA_URL.replace(/\/+$/, '')}/api/reportes?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error(`La caja respondió ${r.status}`);
    const reporte = await r.json();

    const porDia = (reporte.porDia || []).filter((d) => d.unidades > 0 || d.total > 0)
        .map((d) => ({ dia: d.dia, unidades: d.unidades, total: d.total }))
        .sort((a, b) => b.dia.localeCompare(a.dia));
    const t = reporte.totales || {};
    return {
        desde, hasta,
        totales: { ventas: t.ventas || 0, unidades: t.unidades || 0, gastos: t.gastos || 0, ganancia: t.ganancia || 0 },
        porDia,
        porProducto: (reporte.porSabor || []).map((p) => ({ nombre: p.sabor, unidades: p.unidades, ventas: p.ingresos }))
            .sort((a, b) => b.unidades - a.unidades).slice(0, 10),
        ultimaVenta: porDia[0]?.dia || null,
    };
}

// A qué cuenta de Antigravity corresponde un negocio de la caja: lo contrario de negocioEnCaja.
// Devuelve { sql, valor } para buscar la fila del negocio, o null si ningún negocio de Antigravity cae allí.
function cuentaDeNegocioCaja(negocioCaja, env) {
    const { porEmail, porId } = parsearEnlaces(env.CAJA_ENLACES);
    for (const [id, destino] of porId) if (destino === negocioCaja) return { columna: 'id', valor: id };
    for (const [email, destino] of porEmail) if (destino === negocioCaja) return { columna: 'email_dueno', valor: email };
    const crudo = String(env.CAJA_NEGOCIO_RESERVADO ?? '').trim();
    const reservado = /^\d+$/.test(crudo) ? Number(crudo) : NEGOCIO_RESERVADO_POR_DEFECTO;
    // Sin enlace, el negocio N de la caja es la cuenta N; pero esa cuenta no puede estar enlazada a otro negocio ni ser la reservada.
    if (negocioCaja === reservado || porId.has(negocioCaja)) return null;
    return { columna: 'id', valor: negocioCaja };
}

// La caja pregunta si el negocio sigue al día cuando entra un TRABAJADOR con PIN (su token es de la propia caja y no
// lleva el estado del plan; sin esta consulta, si el dueño deja de pagar su equipo seguiría vendiendo).
// La caja firma un token de 5 minutos con la misma CAJA_JWT_SECRET: iss "caja", aud "antigravity", negocio_id.
// Solo devuelve el estado y la fecha, nada más del negocio.
function crearEstadoNegocioHandler({ pool = db, env = process.env, ahora = () => new Date() } = {}) {
    return async function estadoDeUnNegocio(req, res) {
        try {
            const secreto = env.CAJA_JWT_SECRET;
            if (!secreto) return res.status(503).json({ error: 'La caja no está configurada en este servidor', codigo: 'CAJA_NO_CONFIGURADA' });

            const cabecera = String(req.headers?.authorization || '');
            const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7).trim() : '';
            let claims;
            try {
                claims = jwt.verify(token, secreto, { algorithms: ['HS256'], issuer: 'caja', audience: 'antigravity' });
            } catch {
                return res.status(401).json({ error: 'Token inválido', codigo: 'TOKEN_INVALIDO' });
            }

            const negocioCaja = Number(claims.negocio_id);
            if (!Number.isInteger(negocioCaja) || negocioCaja <= 0) {
                return res.status(400).json({ error: 'Falta el negocio', codigo: 'NEGOCIO_INVALIDO' });
            }
            const cuenta = cuentaDeNegocioCaja(negocioCaja, env);
            if (!cuenta) return res.status(404).json({ error: 'Negocio no encontrado', codigo: 'NEGOCIO_NO_EXISTE' });

            const [rows] = await pool.execute(
                `SELECT suscripcion_activa, suscripcion_inicio, suscripcion_fin, trial_hasta, suspendido
                 FROM negocios WHERE ${cuenta.columna} = ? LIMIT 1`,
                [cuenta.valor]
            );
            if (!rows[0]) return res.status(404).json({ error: 'Negocio no encontrado', codigo: 'NEGOCIO_NO_EXISTE' });

            res.json(estadoParaCaja(rows[0], ahora()));
        } catch (error) {
            console.error('[Caja] Error consultando el estado de un negocio:', error.message);
            res.status(500).json({ error: 'Error al consultar el estado' });
        }
    };
}

router.post('/token', verificarAuth, injectTenantId, crearTokenHandler());
router.get('/estado-negocio', crearEstadoNegocioHandler());
router.get('/analiticas', verificarAuth, injectTenantId, crearAnaliticasHandler());
router.get('/hoy', verificarAuth, injectTenantId, crearHoyHandler());

module.exports = router;
module.exports.crearTokenHandler = crearTokenHandler;
module.exports.crearAnaliticasHandler = crearAnaliticasHandler;
module.exports.crearHoyHandler = crearHoyHandler;
module.exports.crearEstadoNegocioHandler = crearEstadoNegocioHandler;
module.exports.cuentaDeNegocioCaja = cuentaDeNegocioCaja;
module.exports.resumenDeHoy = resumenDeHoy;
module.exports.rangoDe = rangoDe;
module.exports.estadoParaCaja = estadoParaCaja;
module.exports.parsearEnlaces = parsearEnlaces;
module.exports.huellaDeClave = huellaDeClave;
module.exports.urlRenovar = urlRenovar;
module.exports.usaCaja = usaCaja;
module.exports.leerVentasDeCaja = leerVentasDeCaja;
