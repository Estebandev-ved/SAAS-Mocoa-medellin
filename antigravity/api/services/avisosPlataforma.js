// Mensajes del dueño de la plataforma a sus clientes (los negocios) por WhatsApp y correo.
// El WhatsApp es el mismo bot de siempre: el que el administrador conecta en Admin → Avisos (normalmente el de
// su propia cuenta). La configuración vive en `platform_config` (sección «avisos»).
// Lo usan la API (avisos de vencimiento, envíos a mano) y el bot (para no contestar solo las respuestas a un aviso),
// así que aquí arriba solo se requiere la base: el resto se carga al usarlo.
const db = require('../../db/config');

const SECCION = 'avisos';
const ETAPAS = ['faltan_3', 'faltan_1', 'vencio', 'ultimo'];
const TIPOS_AVISO = ['renovacion_plan', 'cobro_fallido', 'aviso_admin'];
const MAX_TEXTO = 1000;
const MAX_DESTINATARIOS = 50;
// Pausa entre mensajes de WhatsApp: mandarlos de golpe es la forma más rápida de que bloqueen el número.
const PAUSA_MS = 5000;
const HORAS_RESPUESTA = 72;

const CONFIG_INICIAL = {
    remitente_id: null,      // negocio cuyo WhatsApp envía los avisos (null = sin configurar)
    canal_whatsapp: true,
    canal_correo: true,
    etapas: { faltan_3: true, faltan_1: true, vencio: true, ultimo: true },
    plantillas: { faltan_3: '', faltan_1: '', vencio: '', ultimo: '' }, // vacío = texto de siempre
    // El número puede ser el personal del administrador: de fábrica la IA no le contesta a nadie desde ahí.
    solo_avisos: true,
    bot_responde: false,     // si es además bot de ventas: cuando un cliente contesta un aviso, ¿responde la IA?
    avisar_pagos: true,      // avisar al administrador cuando entra (o falla) un cobro
    pagos_telefono: '',      // a dónde avisarle; vacío = los datos de su propia cuenta
    pagos_correo: '',
};

// Solo entran claves conocidas y con el tipo correcto; lo demás se queda como estaba en `base`.
function normalizarConfig(datos, base = CONFIG_INICIAL) {
    const d = datos && typeof datos === 'object' ? datos : {};
    const si = (v, previo) => (typeof v === 'boolean' ? v : previo);
    const id = d.remitente_id === null ? null
        : Number.isInteger(d.remitente_id) && d.remitente_id > 0 ? d.remitente_id : base.remitente_id;
    return {
        remitente_id: id,
        canal_whatsapp: si(d.canal_whatsapp, base.canal_whatsapp),
        canal_correo: si(d.canal_correo, base.canal_correo),
        etapas: Object.fromEntries(ETAPAS.map((e) => [e, si(d.etapas?.[e], base.etapas[e])])),
        plantillas: Object.fromEntries(ETAPAS.map((e) => [e,
            typeof d.plantillas?.[e] === 'string' ? d.plantillas[e].trim().slice(0, MAX_TEXTO) : base.plantillas[e]])),
        solo_avisos: si(d.solo_avisos, base.solo_avisos),
        bot_responde: si(d.bot_responde, base.bot_responde),
        avisar_pagos: si(d.avisar_pagos, base.avisar_pagos),
        pagos_telefono: typeof d.pagos_telefono === 'string' ? d.pagos_telefono.trim().slice(0, 30) : base.pagos_telefono,
        pagos_correo: typeof d.pagos_correo === 'string' ? d.pagos_correo.trim().slice(0, 150) : base.pagos_correo,
    };
}

async function leerFila(base) {
    const [filas] = await base.execute('SELECT datos FROM platform_config WHERE seccion = ?', [SECCION]);
    const datos = filas?.[0]?.datos;
    return normalizarConfig(typeof datos === 'string' ? JSON.parse(datos) : datos);
}

// Nunca falla: si no se puede leer, se usan los valores de siempre.
async function leerConfig(base = db) {
    try {
        return await leerFila(base);
    } catch (e) {
        if (e.code !== 'ER_NO_SUCH_TABLE') console.warn('[Avisos] No se pudo leer la configuración:', e.code || e.message);
        return normalizarConfig(null);
    }
}

// Aquí sí falla si no puede leer: guardar encima de los valores de fábrica borraría lo configurado.
async function guardarConfig(cambios, base = db) {
    const nueva = normalizarConfig(cambios, await leerFila(base));
    await base.execute(
        'INSERT INTO platform_config (seccion, datos) VALUES (?, ?) ON DUPLICATE KEY UPDATE datos = VALUES(datos)',
        [SECCION, JSON.stringify(nueva)]
    );
    return nueva;
}

// Número listo para WhatsApp (solo dígitos, con indicativo) o null. Un celular colombiano de 10 dígitos
// se guarda normalmente sin el 57.
function normalizarTelefono(numero) {
    let d = String(numero || '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.length === 10 && d.startsWith('3')) d = `57${d}`;
    if (d.length < 11 || d.length > 15 || d === '573000000000') return null; // el último es el de las cuentas demo
    return d;
}

const telefonoDeNegocio = (n) => normalizarTelefono(n?.whatsapp) || normalizarTelefono(n?.numero_whatsapp);

// Cambia {nombre}, {plan}, {que}, {dias}, {fecha} y {enlace}. Lo que no se reconoce se deja tal cual.
function rellenar(plantilla, valores) {
    return String(plantilla || '')
        .replace(/\{(nombre|plan|que|dias|fecha|enlace)\}/g, (_, clave) => String(valores[clave] ?? ''))
        .replace(/[ \t]+([,.!?])/g, '$1'); // «Hola ,» cuando no hay nombre
}

function urlSuscripcion(env = process.env) {
    return `${(env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '')}/suscripcion`;
}

// El enlace de Efipay de un plan es el mismo para todos: el pago solo se asigna solo si lo hacen con el correo de la
// cuenta. Por eso un aviso para pagar lleva siempre el enlace (aunque el texto no tenga {enlace}) y ese correo.
function textoConPago(texto, url, correo, yaLlevaEnlace) {
    return `${texto}${yaLlevaEnlace ? '' : `\n\nPaga aquí: ${url}`}\n\nPaga con el correo ${correo} para que tu cuenta se active sola.`;
}

/**
 * Manda un WhatsApp a un negocio desde el número de la plataforma. Sin número configurado, o si está
 * desconectado, y salvo que se pida `soloPlataforma`, sale por el bot del propio negocio (como antes).
 * Cualquier otro error no se reintenta por otro lado: el mensaje pudo haber salido y llegaría repetido.
 */
async function enviarWhatsAppACliente(negocio, texto, { config, soloPlataforma = false, enviar } = {}) {
    const telefono = telefonoDeNegocio(negocio);
    if (!telefono) return { ok: false, motivo: 'sin_numero' };
    const mandar = enviar || require('./automationsService').enviarWhatsAppDetalle;
    const cfg = config || await leerConfig();

    if (cfg.remitente_id) {
        const r = await mandar(cfg.remitente_id, `+${telefono}`, texto);
        if (r.ok || soloPlataforma || r.motivo !== 'no_conectado') return { ...r, via: 'plataforma' };
    } else if (soloPlataforma) {
        return { ok: false, motivo: 'sin_remitente' };
    }
    return { ...await mandar(negocio.id, `+${telefono}`, texto), via: 'negocio' };
}

// ===== Envío a mano desde el admin =====

const envioVacio = () => ({ en_curso: false, total: 0, hechos: 0, whatsapp: 0, correo: 0, fallidos: 0 });
let envio = envioVacio();
const estadoEnvio = () => ({ ...envio });

function htmlCorreo(titulo, texto, url, boton = 'Ver mi plan') {
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return `<div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111">`
        + `<h2 style="margin:0 0 12px">${esc(titulo)}</h2>`
        + `<p style="line-height:1.5;white-space:pre-line">${esc(texto)}</p>`
        + `<p><a href="${esc(url)}" style="display:inline-block;background:#E53935;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${esc(boton)}</a></p></div>`;
}

/**
 * Envía el mismo mensaje (con sus variables) a varios negocios, uno por uno. Cada resultado queda en
 * `notificaciones` (el cliente lo ve en su panel y el admin en el historial).
 */
async function enviarAVarios({ negocios, canales, asunto, mensaje, config }, deps = {}) {
    const {
        enviarCorreo = require('./correo').enviarCorreo,
        registrarNotificacion = require('./automationsService').registrarNotificacion,
        enviar, esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
        url = urlSuscripcion(),
    } = deps;

    if (envio.en_curso) throw Object.assign(new Error('Ya hay un envío en curso: espera a que termine'), { status: 409 });
    envio = { ...envioVacio(), en_curso: true, total: negocios.length };

    try {
        for (let i = 0; i < negocios.length; i += 1) {
            const n = negocios[i];
            try {
                // A un cliente vencido (trae `link_pago`) se le manda el Efipay de su plan; a los demás, el panel.
                const pago = n.link_pago || null;
                const enlace = pago || url;
                const valores = { ...n.valores, nombre: n.nombre || '', enlace };
                const conEnlace = mensaje.includes('{enlace}');
                const relleno = rellenar(mensaje, valores);
                const texto = pago ? textoConPago(relleno, pago, n.email_dueno, conEnlace) : relleno;
                const titulo = rellenar(asunto, valores);

                let correo = { ok: false, motivo: 'no_pedido' };
                if (canales.includes('correo')) {
                    correo = await enviarCorreo({ para: n.email_dueno, asunto: titulo, texto: conEnlace || pago ? texto : `${texto}\n\n${url}`, html: htmlCorreo(titulo, texto, enlace, pago ? 'Pagar con Efipay' : undefined) });
                }
                let wa = { ok: false, motivo: 'no_pedido' };
                if (canales.includes('whatsapp')) {
                    wa = await enviarWhatsAppACliente(n, texto, { config, soloPlataforma: true, enviar });
                }

                if (correo.ok) envio.correo += 1;
                if (wa.ok) envio.whatsapp += 1;
                if (!correo.ok && !wa.ok) envio.fallidos += 1;

                await registrarNotificacion(n.id, 'aviso_admin', titulo, texto, `manual-${Date.now()}-${n.id}`, {
                    enviado_correo: !!correo.ok, enviado_whatsapp: !!wa.ok,
                    motivo_correo: correo.ok ? null : correo.motivo,
                    motivo_whatsapp: wa.ok ? null : wa.motivo,
                });
            } catch (e) {
                envio.fallidos += 1;
                console.error(`[Avisos] Error enviando al negocio ${n.id}:`, e.code || e.message);
            }
            envio.hechos += 1;
            if (canales.includes('whatsapp') && i < negocios.length - 1) await esperar(PAUSA_MS + Math.floor(Math.random() * 2000));
        }
    } finally {
        envio.en_curso = false;
    }
    return estadoEnvio();
}

// ===== Respuestas de los clientes al número de la plataforma =====

/**
 * ¿Este mensaje que llegó al bot `negocioId` es un cliente de la plataforma contestando un aviso reciente?
 * Si lo es, el bot no debe tratarlo como a un comprador suyo. Devuelve el negocio cliente o null.
 */
async function clienteQueResponde(negocioId, telefono, base = db, leida = null) {
    const numero = normalizarTelefono(telefono);
    if (!numero) return null;
    const config = leida || await leerConfig(base);
    if (Number(config.remitente_id) !== Number(negocioId)) return null;
    if (config.bot_responde && !config.solo_avisos) return null;
    try {
        const [filas] = await base.execute(
            `SELECT n.id, n.nombre, n.whatsapp, n.numero_whatsapp, x.datos
             FROM notificaciones x JOIN negocios n ON n.id = x.negocio_id
             WHERE x.tipo IN ('${TIPOS_AVISO.join("','")}') AND x.created_at >= DATE_SUB(NOW(), INTERVAL ${HORAS_RESPUESTA} HOUR)
               AND n.id <> ?
             ORDER BY x.id DESC LIMIT 500`,
            [negocioId]
        );
        return filas.find((f) => {
            const datos = typeof f.datos === 'string' ? JSON.parse(f.datos) : f.datos;
            return datos?.enviado_whatsapp && [normalizarTelefono(f.whatsapp), normalizarTelefono(f.numero_whatsapp)].includes(numero);
        }) || null;
    } catch (e) {
        console.error('[Avisos] No se pudo revisar si era respuesta a un aviso:', e.code || e.message);
        return null;
    }
}

// Deja la respuesta a la vista del administrador (historial de Avisos y notificaciones de su panel).
async function registrarRespuesta(negocioId, cliente, texto, base = db) {
    try {
        await base.execute(
            'INSERT INTO notificaciones (negocio_id, tipo, titulo, mensaje, datos) VALUES (?, ?, ?, ?, ?)',
            [negocioId, 'respuesta_aviso', `${cliente.nombre || 'Un cliente'} respondió tu aviso`.slice(0, 255), String(texto).slice(0, 500),
             JSON.stringify({ referencia_id: String(cliente.id), cliente_negocio_id: cliente.id })]
        );
    } catch (e) {
        console.error('[Avisos] No se pudo guardar la respuesta:', e.code || e.message);
    }
}

/**
 * ¿El bot tiene que quedarse callado con este mensaje? Solo aplica al número de la plataforma.
 * Si es un cliente contestando un aviso, queda anotado para el administrador.
 */
async function atenderEntrante(negocioId, telefono, texto, base = db) {
    const config = await leerConfig(base);
    if (Number(config.remitente_id) !== Number(negocioId)) return false;
    const cliente = await clienteQueResponde(negocioId, telefono, base, config);
    if (cliente) await registrarRespuesta(negocioId, cliente, texto, base);
    return config.solo_avisos || !!cliente;
}

// ===== Avisos al administrador cuando entra (o falla) un cobro =====

const pesos = (v) => `$${Math.round(Number(v) || 0).toLocaleString('es-CO')}`;

/**
 * Le avisa al dueño de la plataforma por correo, WhatsApp, panel y push. Nunca lanza: el cobro ya quedó
 * aplicado y un aviso que falla no puede tumbar el webhook de la pasarela.
 */
async function avisarAlAdmin({ titulo, texto, referencia, push = {} }, deps = {}) {
    try {
        const base = deps.db || db;
        const config = await leerConfig(base);
        if (!config.avisar_pagos) return { ok: false, motivo: 'apagado' };
        const [admins] = await base.execute(
            "SELECT id, email_dueno, whatsapp, numero_whatsapp FROM negocios WHERE rol IN ('admin', 'superadmin') ORDER BY id"
        );
        if (!admins?.length) return { ok: false, motivo: 'sin_admin' };
        const principal = admins.find((a) => Number(a.id) === Number(config.remitente_id)) || admins[0];

        const automatizaciones = deps.automatizaciones || require('./automationsService');
        if (await automatizaciones.yaSeNotifico(principal.id, 'pago_recibido', referencia)) return { ok: false, motivo: 'repetido' };

        const enviarCorreo = deps.enviarCorreo || require('./correo').enviarCorreo;
        const url = urlSuscripcion().replace(/\/suscripcion$/, '/admin/avisos');
        const correo = await enviarCorreo({
            para: config.pagos_correo || principal.email_dueno, asunto: titulo, texto: `${texto}\n\n${url}`, html: htmlCorreo(titulo, texto, url, 'Ver en el admin'),
        });
        let whatsapp = { ok: false, motivo: 'sin_remitente' };
        const telefono = normalizarTelefono(config.pagos_telefono) || telefonoDeNegocio(principal);
        if (config.remitente_id && telefono) {
            const enviar = deps.enviar || automatizaciones.enviarWhatsAppDetalle;
            whatsapp = await enviar(config.remitente_id, `+${telefono}`, texto);
        }

        const avisarPush = deps.push || require('./push').enviarAlNegocio;
        for (const a of admins) {
            await automatizaciones.registrarNotificacion(a.id, 'pago_recibido', titulo, texto, referencia, {
                enviado_correo: !!correo?.ok, enviado_whatsapp: !!whatsapp.ok,
            });
            await avisarPush(a.id, 'pago_recibido', { titulo, texto, ...push });
        }
        return { ok: true, correo: !!correo?.ok, whatsapp: !!whatsapp.ok };
    } catch (e) {
        console.error('[Avisos] No se pudo avisar al administrador:', e.code || e.message);
        return { ok: false, motivo: 'error' };
    }
}

async function avisarPago({ negocioId, plan, monto, factura }, deps = {}) {
    try {
        const base = deps.db || db;
        const [filas] = await base.execute('SELECT nombre, email_dueno FROM negocios WHERE id = ?', [negocioId]);
        const n = filas?.[0] || {};
        const nombrePlan = require('../../config/planConfig').getPlan(plan).nameEs;
        return await avisarAlAdmin({
            titulo: `Entró un pago de ${pesos(monto)}`,
            texto: `💸 Entró un pago: ${n.nombre || `negocio ${negocioId}`}${n.email_dueno ? ` (${n.email_dueno})` : ''} pagó ${pesos(monto)} del plan ${nombrePlan}.`,
            referencia: factura,
            push: { negocio: n.nombre, monto },
        }, deps);
    } catch (e) {
        console.error('[Avisos] No se pudo avisar del pago:', e.code || e.message);
        return { ok: false, motivo: 'error' };
    }
}

module.exports = {
    avisarAlAdmin, avisarPago,
    ETAPAS, TIPOS_AVISO, MAX_TEXTO, MAX_DESTINATARIOS, CONFIG_INICIAL,
    normalizarConfig, leerConfig, guardarConfig,
    normalizarTelefono, telefonoDeNegocio, rellenar, urlSuscripcion, textoConPago,
    enviarWhatsAppACliente, enviarAVarios, estadoEnvio,
    clienteQueResponde, registrarRespuesta, atenderEntrante,
};
