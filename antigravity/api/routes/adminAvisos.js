// Admin → Avisos: conectar el WhatsApp de la plataforma, configurar los avisos de vencimiento y de pagos,
// y escribirle a los clientes a mano.
const express = require('express');
const router = express.Router();
const db = require('../../db/config');
const { verificarAuth } = require('../middleware/auth');
const { verificarAdmin } = require('../middleware/admin');
const avisos = require('../services/avisosPlataforma');
const { PLANTILLAS_BASE } = require('../services/renovacion');
const { enviarCorreo, correoConfigurado } = require('../services/correo');
const { enviarWhatsAppDetalle } = require('../services/automationsService');
const cuentas = require('../services/adminCuentas');
const { getPlan } = require('../../config/planConfig');

const { cabeceraInterna } = require('../../db/claveInterna');
const INSTANCE_MANAGER_URL = process.env.INSTANCE_MANAGER_URL || 'http://localhost:3001';
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DIA = 86400000;
const CANALES = ['whatsapp', 'correo'];

router.use(verificarAuth);
router.use(verificarAdmin);

const manejar = (contexto, fn) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error.status) return res.status(error.status).json({ error: error.message });
        console.error(`[Avisos] ${contexto}:`, error.code || error.message);
        res.status(500).json({ error: 'No se pudo completar. Inténtalo de nuevo.' });
    }
};

const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });

// Estado en vivo del WhatsApp de un negocio según el gestor de bots.
async function estadoWhatsApp(negocioId) {
    try {
        const r = await fetch(`${INSTANCE_MANAGER_URL}/internal/status/${negocioId}`, { headers: await cabeceraInterna(), signal: AbortSignal.timeout(5000) });
        if (!r.ok) return { disponible: false, conectado: false, numero: null, qr: null };
        const s = await r.json();
        return { disponible: true, conectado: !!s.connected, numero: s.phone || null, qr: s.qr || null };
    } catch {
        return { disponible: false, conectado: false, numero: null, qr: null };
    }
}

router.get('/', manejar('estado', async (req, res) => {
    const config = await avisos.leerConfig();
    const remitente = config.remitente_id || req.negocioId;
    const [[yo]] = await db.execute('SELECT email_dueno, whatsapp, numero_whatsapp FROM negocios WHERE id = ?', [req.negocioId]);
    res.json({
        config,
        plantillas_base: PLANTILLAS_BASE,
        remitente: {
            configurado: !!config.remitente_id,
            es_mi_cuenta: Number(remitente) === Number(req.negocioId),
            ...await estadoWhatsApp(remitente),
        },
        correo_listo: correoConfigurado(),
        yo: { correo: yo?.email_dueno || '', telefono: avisos.telefonoDeNegocio(yo) || '' },
        envio: avisos.estadoEnvio(),
    });
}));

router.put('/config', manejar('guardar', async (req, res) => {
    const { canal_whatsapp, canal_correo, etapas, plantillas, solo_avisos, bot_responde, avisar_pagos, pagos_telefono, pagos_correo } = req.body || {};
    if (pagos_correo && !CORREO_VALIDO.test(String(pagos_correo).trim())) throw fallo(400, 'Ese correo no es válido');
    if (pagos_telefono && !avisos.normalizarTelefono(pagos_telefono)) throw fallo(400, 'Ese número de WhatsApp no es válido (ejemplo: 300 123 4567)');
    const config = await avisos.guardarConfig({ canal_whatsapp, canal_correo, etapas, plantillas, solo_avisos, bot_responde, avisar_pagos, pagos_telefono, pagos_correo });
    res.json({ success: true, config });
}));

// Usa el WhatsApp de esta cuenta de administrador para los avisos y lo enciende (si hace falta, saldrá un QR).
router.post('/conectar', manejar('conectar', async (req, res) => {
    // `solo_avisos` se guarda junto con el número: así la IA no alcanza a contestar nada antes de que se elija.
    await avisos.guardarConfig({ remitente_id: req.negocioId, solo_avisos: req.body?.solo_avisos });
    let respuesta;
    try {
        respuesta = await fetch(`${INSTANCE_MANAGER_URL}/internal/start/${req.negocioId}`, { method: 'POST', headers: await cabeceraInterna(), signal: AbortSignal.timeout(20000) });
    } catch {
        throw fallo(502, 'El servicio de WhatsApp no responde. Revisa que esté encendido.');
    }
    if (!respuesta.ok) {
        const cuerpo = await respuesta.json().catch(() => ({}));
        throw fallo(502, `El servicio de WhatsApp no pudo arrancar: ${cuerpo.error || `error ${respuesta.status}`}`);
    }
    res.json({ success: true });
}));

// Deja de usarlo para los avisos. Si solo mandaba avisos, además se apaga: encendido como un bot más,
// la IA empezaría a contestarle a cualquiera que escriba. Si es bot de ventas, sigue funcionando.
router.post('/desactivar', manejar('desactivar', async (req, res) => {
    const previa = await avisos.leerConfig();
    if (previa.remitente_id && previa.solo_avisos) {
        const apagado = await fetch(`${INSTANCE_MANAGER_URL}/internal/stop/${previa.remitente_id}`, { method: 'POST', headers: await cabeceraInterna(), signal: AbortSignal.timeout(10000) })
            .then((r) => r.ok, () => false);
        if (!apagado) throw fallo(502, 'No pude apagar ese WhatsApp (el servicio no responde). Inténtalo de nuevo.');
    }
    res.json({ success: true, config: await avisos.guardarConfig({ remitente_id: null }) });
}));

// Clientes con su estado, para elegir a quién escribirle.
async function clientes(adminId) {
    const [filas] = await db.execute(
        `SELECT n.id, n.nombre, n.email_dueno, n.whatsapp, n.numero_whatsapp, n.plan, n.suspendido,
                n.suscripcion_activa, n.suscripcion_inicio, n.suscripcion_fin, n.trial_hasta,
                (SELECT MAX(x.created_at) FROM notificaciones x
                  WHERE x.negocio_id = n.id AND x.tipo IN ('${avisos.TIPOS_AVISO.join("','")}')) AS ultimo_aviso
         FROM negocios n
         WHERE n.rol = 'negocio' AND n.activo = 1 AND n.id <> ?
         ORDER BY n.id DESC LIMIT 1000`,
        [adminId]
    );
    return filas.map((n) => {
        const e = cuentas.estadoDe(n);
        const fin = e.acceso_hasta || n.suscripcion_fin || n.trial_hasta || null;
        return {
            id: n.id,
            nombre: n.nombre,
            email_dueno: n.email_dueno,
            whatsapp: n.whatsapp,
            numero_whatsapp: n.numero_whatsapp,
            telefono: avisos.telefonoDeNegocio(n),
            plan: n.plan,
            plan_nombre: getPlan(n.plan).nameEs,
            estado: e.estado,
            fin,
            dias: fin ? Math.ceil((new Date(fin).getTime() - Date.now()) / DIA) : null,
            ultimo_aviso: n.ultimo_aviso || null,
            link_pago: cuentas.linkDePago(n),
        };
    });
}

router.get('/clientes', manejar('clientes', async (req, res) => {
    res.json({ clientes: (await clientes(req.negocioId)).map(({ whatsapp, numero_whatsapp, ...c }) => c) });
}));

function canalesDe(body) {
    const canales = CANALES.filter((c) => Array.isArray(body?.canales) && body.canales.includes(c));
    if (!canales.length) throw fallo(400, 'Elige WhatsApp, correo o ambos');
    return canales;
}

// Comprueba antes de enviar que el canal elegido puede funcionar, para no «enviar» al vacío.
async function exigirCanales(canales, config) {
    if (canales.includes('correo') && !correoConfigurado()) {
        throw fallo(409, 'El correo no está configurado: faltan SMTP_USER y SMTP_PASS en la API. Desmarca «Correo» o configúralo.');
    }
    if (canales.includes('whatsapp')) {
        if (!config.remitente_id) throw fallo(409, 'Primero conecta tu WhatsApp en esta pantalla');
        const s = await estadoWhatsApp(config.remitente_id);
        if (!s.conectado) throw fallo(409, 'Tu WhatsApp no está conectado. Conéctalo y vuelve a intentar.');
    }
}

// Mensaje de prueba a uno mismo.
router.post('/probar', manejar('probar', async (req, res) => {
    const canales = canalesDe(req.body);
    const config = await avisos.leerConfig();
    await exigirCanales(canales, config);
    const [[yo]] = await db.execute('SELECT nombre, email_dueno, whatsapp, numero_whatsapp FROM negocios WHERE id = ?', [req.negocioId]);
    const texto = 'Prueba de avisos de Antigravity: si lees esto, está funcionando ✅';
    const resultado = {};

    if (canales.includes('correo')) {
        const para = config.pagos_correo || yo.email_dueno;
        const r = await enviarCorreo({ para, asunto: 'Prueba de avisos', texto, html: `<p>${texto}</p>` });
        resultado.correo = { ok: r.ok, a: para, motivo: r.motivo };
    }
    if (canales.includes('whatsapp')) {
        const telefono = avisos.normalizarTelefono(req.body.telefono) || avisos.normalizarTelefono(config.pagos_telefono) || avisos.telefonoDeNegocio(yo);
        if (!telefono) throw fallo(400, 'Escribe a qué número mandar la prueba');
        const r = await enviarWhatsAppDetalle(config.remitente_id, `+${telefono}`, texto);
        resultado.whatsapp = { ok: r.ok, a: `+${telefono}`, motivo: r.motivo };
    }
    res.json({ success: true, resultado });
}));

router.post('/enviar', manejar('enviar', async (req, res) => {
    const canales = canalesDe(req.body);
    const mensaje = String(req.body.mensaje || '').trim();
    const asunto = String(req.body.asunto || '').trim().slice(0, 150) || 'Un mensaje de Antigravity';
    if (!mensaje) throw fallo(400, 'Escribe el mensaje');
    if (mensaje.length > avisos.MAX_TEXTO) throw fallo(400, `El mensaje no puede pasar de ${avisos.MAX_TEXTO} caracteres`);
    const ids = new Set((Array.isArray(req.body.negocio_ids) ? req.body.negocio_ids : []).map(Number));
    if (!ids.size) throw fallo(400, 'Elige al menos un cliente');
    if (ids.size > avisos.MAX_DESTINATARIOS) throw fallo(400, `Máximo ${avisos.MAX_DESTINATARIOS} clientes por envío, para que no bloqueen tu número`);

    const config = await avisos.leerConfig();
    await exigirCanales(canales, config);

    const elegidos = (await clientes(req.negocioId)).filter((c) => ids.has(c.id));
    if (!elegidos.length) throw fallo(404, 'No encontramos esos clientes');
    if (avisos.estadoEnvio().en_curso) throw fallo(409, 'Ya hay un envío en curso: espera a que termine');

    const negocios = elegidos.map((c) => ({
        ...c,
        valores: {
            plan: c.plan_nombre,
            que: c.estado === 'trial' ? 'tu prueba gratis' : 'tu plan',
            dias: Math.max(c.dias ?? 0, 0),
            fecha: c.fin ? new Date(c.fin).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' }) : '',
        },
    }));
    // Sale en segundo plano: entre WhatsApps hay una pausa y el navegador no debe quedarse esperando.
    avisos.enviarAVarios({ negocios, canales, asunto, mensaje, config })
        .catch((e) => console.error('[Avisos] El envío se detuvo:', e.message));
    res.status(202).json({ success: true, total: negocios.length });
}));

router.get('/historial', manejar('historial', async (req, res) => {
    const [filas] = await db.execute(
        `SELECT x.id, x.tipo, x.titulo, x.mensaje, x.datos, x.created_at, n.nombre
         FROM notificaciones x JOIN negocios n ON n.id = x.negocio_id
         WHERE x.tipo IN ('${avisos.TIPOS_AVISO.join("','")}')
            OR (x.tipo IN ('pago_recibido', 'respuesta_aviso') AND x.negocio_id = ?)
         ORDER BY x.id DESC LIMIT 60`,
        [req.negocioId]
    );
    res.json({
        envio: avisos.estadoEnvio(),
        historial: filas.map((f) => {
            let datos = {};
            try { datos = typeof f.datos === 'string' ? JSON.parse(f.datos) : f.datos || {}; } catch { /* datos cortados */ }
            const propio = f.tipo === 'pago_recibido' || f.tipo === 'respuesta_aviso';
            return {
                id: f.id,
                tipo: f.tipo,
                cliente: propio ? null : f.nombre,
                titulo: f.titulo,
                mensaje: f.mensaje,
                whatsapp: datos.enviado_whatsapp ?? null,
                correo: datos.enviado_correo ?? null,
                motivo_whatsapp: datos.motivo_whatsapp || null,
                motivo_correo: datos.motivo_correo || null,
                fecha: f.created_at,
            };
        }),
    });
}));

module.exports = router;
