// Suscripciones recurrentes de Efipay: el cobro mensual lo hace Efipay solo y nos avisa por webhook.
//
// Flujo:
//  1. El dueño elige un plan en "Mi plan" -> `crearEnlace` anota el intento y devuelve el enlace de pago
//     alojado por Efipay (ahí pone su tarjeta; nunca pasa por nuestro servidor).
//  2. Efipay cobra y manda `subscription.created` / `renewed` al mismo webhook de siempre
//     (/api/webhook/efipay). `procesarEvento` enlaza esa suscripción con el negocio (correo del suscriptor
//     o, si no coincide, el único intento de pago reciente) y activa el plan hasta el fin del ciclo.
//  3. Cada mes llega otro `renewed` y el plan se extiende solo. Si el cobro falla (`retry`) se mantiene el acceso
//     durante la gracia; si se agota (`finished`) o se cancela (`canceled`/`ended`) se corta o se deja de renovar.
//
// Docs: https://docs.efipay.co/subscription.html  y  https://docs.efipay.co/subscription-webhook.html
const axios = require('axios');
const db = require('../../db/config');
const billing = require('./billing');
const efipay = require('./efipay');
const { getPlan, getPlanPorEfipayId } = require('../../config/planConfig');
const validator = require('validator');

const PREFIJO_INTENTO = 'NOMA-SUB-';
const HORA = 3600000;

// Efipay cobra la renovación con un proceso diario a las 19:00 (Colombia) del día de `ends_at`, que llega a
// medianoche. Sin este margen, el negocio quedaría "vencido" ~19 horas cada mes mientras el cobro aún no corre
// (y recibiría el aviso de "tu plan venció"). El margen también deja llegar el webhook.
const MARGEN_COBRO_MS = 6 * HORA;
const HORA_COBRO_MS = 19 * HORA;

// status.key (el evento) por cada meta.event_type, para cuando el cuerpo no trae `status`.
const CLAVE_POR_TIPO = {
    'subscription.created': 'new',
    'subscription.renewed': 'renew',
    'subscription.payment_retry': 'retry',
    'subscription.finished': 'finished',
    'subscription.finished_by_limit': 'finished_by_limit',
    'subscription.canceled': 'canceled',
    'subscription.ended': 'ended',
    'subscription.paused': 'paused',
    'subscription.resumed': 'resumed',
    'subscription.plan_changed': 'plan_changed',
    'subscription.trial_will_end': 'trial_will_end',
    'subscription.invitation_accepted': 'renewed',
};

const EVENTOS_DE_COBRO = ['new', 'renew', 'renewed'];
const EVENTOS_DE_CORTE = ['finished', 'finished_by_limit', 'ended'];

// ¿Este cuerpo del webhook es de una suscripción (y no del pago único de antes)?
function esEventoSuscripcion(json) {
    const tipo = json?.meta?.event_type;
    return typeof tipo === 'string' && tipo.startsWith('subscription.') && !!json.subscription;
}

function claveDeEvento(json) {
    return json?.status?.key || CLAVE_POR_TIPO[json?.meta?.event_type] || null;
}

function pagoAprobado(json) {
    const t = json?.transaction;
    if (!t) return false;
    return t.status_key === 'approved' || efipay.clasificarEstado(t.status) === 'aprobado';
}

// "2026-10-07 00:00:00" viene en hora de Colombia (UTC-5, sin horario de verano).
function fechaColombia(texto) {
    if (!texto) return null;
    const d = new Date(String(texto).trim().replace(' ', 'T') + '-05:00');
    return Number.isNaN(d.getTime()) ? null : d;
}

function fechaISO(texto) {
    if (!texto) return null;
    const d = new Date(texto);
    return Number.isNaN(d.getTime()) ? null : d;
}

// Hasta cuándo queda pagado el ciclo que acaba de cobrarse: el cobro de la próxima renovación + margen.
function finDeCiclo(sub) {
    const proximoCobro = fechaISO(sub?.next_charge?.charge_scheduled_at);
    if (proximoCobro) return new Date(proximoCobro.getTime() + MARGEN_COBRO_MS);
    const fin = fechaISO(sub?.ends_at_iso) || fechaColombia(sub?.ends_at);
    return fin ? new Date(fin.getTime() + HORA_COBRO_MS + MARGEN_COBRO_MS) : null;
}

// Una referencia por (suscripción, ciclo): el mismo cobro, llegue por webhook o por la verificación manual,
// se factura una sola vez.
function referenciaDeCiclo(sub, json) {
    const fin = String(sub?.ends_at || '').slice(0, 10);
    if (fin) return `sub:${sub.id}:${fin}`;
    return String(json?.transaction?.transaction_id ?? `sub:${sub?.id}:${Date.now()}`);
}

function urlCheckout(planData) {
    const origen = new URL(efipay.apiUrl()).origin;
    return `${origen}/checkout/subscription-gateway/${planData.efipayPlanId}`;
}

// El enlace es el mismo para todos; el intento deja anotado quién lo pidió para poder enlazar el primer cobro.
async function crearEnlace(negocioId, plan, planData) {
    const referencia = `${PREFIJO_INTENTO}${negocioId}-${Date.now()}`;
    await db.execute(
        'INSERT INTO pagos_efipay (negocio_id, plan, monto, referencia) VALUES (?, ?, ?, ?)',
        [negocioId, plan, planData.price, referencia]
    );
    return { url: urlCheckout(planData), referencia };
}

// ===== Llamadas a la API de Efipay =====

async function cancelarEnEfipay(efipaySubId, { alFinal = true } = {}) {
    try {
        const { data } = await axios.put(
            `${efipay.apiUrl()}/subscriptions/subscription/cancel/${encodeURIComponent(efipaySubId)}`,
            { at_period_end: alFinal },
            { headers: efipay.authHeaders(), timeout: 20000 }
        );
        return data;
    } catch (err) {
        // Ya estaba cancelada: el resultado que queríamos.
        if (err.response?.data?.error?.code === 'subscription_already_canceled') return err.response.data;
        throw err;
    }
}

// Sin prorrateo: el plan nuevo se cobra desde la próxima renovación (así funciona el "bajar de plan al fin del ciclo").
async function cambiarPlanEnEfipay(efipaySubId, efipayPlanId) {
    const { data } = await axios.put(
        `${efipay.apiUrl()}/subscriptions/subscription/${encodeURIComponent(efipaySubId)}/change-plan`,
        { plan_id: efipayPlanId, mode: 'direct', proration_behavior: 'none' },
        { headers: efipay.authHeaders(), timeout: 20000 }
    );
    return data;
}

// ===== Lo que usan las rutas de "Mi plan" =====

// Si la migración aún no corrió, no hay suscripciones de Efipay: las rutas siguen como antes en vez de fallar.
async function ultimaSub(negocioId) {
    try {
        const [rows] = await db.execute(
            'SELECT * FROM suscripciones_efipay WHERE negocio_id = ? AND estado <> \'reemplazada\' ORDER BY id DESC LIMIT 1',
            [negocioId]
        );
        return rows[0] || null;
    } catch (err) {
        if (err.code === 'ER_NO_SUCH_TABLE') return null;
        throw err;
    }
}

async function subActiva(negocioId) {
    const ultima = await ultimaSub(negocioId);
    return ultima && ultima.estado === 'activa' ? ultima : null;
}

// Cancelar en la app = cancelar en Efipay (al final del ciclo). Si Efipay falla se lanza el error: marcar
// "cancelada" aquí sin cancelar allá dejaría a Efipay cobrando el mes siguiente.
async function cancelarAlFinal(negocioId) {
    const sub = await subActiva(negocioId);
    if (!sub) return null;
    await cancelarEnEfipay(sub.efipay_sub_id, { alFinal: true });
    await db.execute("UPDATE suscripciones_efipay SET estado = 'cancelada' WHERE id = ?", [sub.id]);
    return sub;
}

// Programar (o deshacer) un cambio de plan: lo que Efipay cobrará en la próxima renovación.
async function cambiarPlanProximaRenovacion(negocioId, planDestinoId) {
    const sub = await subActiva(negocioId);
    if (!sub) return null;
    const destino = getPlan(planDestinoId);
    if (!destino.efipayPlanId) return null;
    await cambiarPlanEnEfipay(sub.efipay_sub_id, destino.efipayPlanId);
    await db.execute('UPDATE suscripciones_efipay SET plan = ? WHERE id = ?', [planDestinoId, sub.id]);
    return sub;
}

// ===== Webhook =====

async function registrarEvento(eventId, tipo, efipaySubId, negocioId, resultado, json) {
    const id = eventId || `sin-id-${efipaySubId}-${tipo}-${Date.now()}`;
    // El cuerpo (con datos del suscriptor) solo se guarda si hay que revisarlo a mano.
    const cuerpo = ['sin_negocio', 'plan_desconocido'].includes(resultado) ? JSON.stringify(json).slice(0, 60000) : null;
    await db.execute(
        `INSERT INTO eventos_efipay (event_id, tipo, efipay_sub_id, negocio_id, resultado, cuerpo)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE resultado = VALUES(resultado), negocio_id = VALUES(negocio_id), cuerpo = VALUES(cuerpo)`,
        [id, tipo, efipaySubId, negocioId, resultado, cuerpo]
    );
}

// ¿De qué negocio es esta suscripción? Primero lo ya enlazado; luego el correo del suscriptor; por último el
// único negocio que pidió ese mismo plan en las últimas 3 horas (por si pagó con otro correo).
async function resolverNegocio(sub, planId, { conciliacion = false, soloCorreo = false } = {}) {
    const [[enlace]] = await db.execute(
        'SELECT negocio_id, estado FROM suscripciones_efipay WHERE efipay_sub_id = ?', [String(sub.id)]
    );
    if (enlace) return { negocioId: enlace.negocio_id, enlace };

    const correo = String(sub.subscriber?.email || '').trim().toLowerCase();
    if (correo) {
        const [porCorreo] = await db.execute(
            "SELECT id FROM negocios WHERE LOWER(email_dueno) IN (?, ?) AND activo = 1 AND rol = 'negocio'", [correo, canonico(correo)]
        );
        if (porCorreo.length === 1) return { negocioId: porCorreo[0].id, enlace: null };
    }
    // El plan de prueba no se adivina: podría caerle a un cliente que justo está pagando ese plan.
    if (soloCorreo) return null;

    // El intento tiene que ser de antes de que naciera la suscripción. En la revisión automática, si no se sabe
    // cuándo nació (o es vieja) no se adivina: solo vale el correo.
    const creada = fechaColombia(sub.created_at);
    const edad = creada ? Math.floor((Date.now() - creada.getTime()) / 1000) : null;
    if (conciliacion && (edad === null || edad > 3 * 3600)) return null;
    const margen = Math.max(0, (edad || 0) - 120);

    const [intentos] = await db.execute(
        `SELECT DISTINCT negocio_id FROM pagos_efipay
         WHERE referencia LIKE '${PREFIJO_INTENTO}%' AND estado = 'pendiente' AND plan = ?
           AND created_at > (NOW() - INTERVAL 3 HOUR) AND created_at <= (NOW() - INTERVAL ${margen} SECOND)`,
        [planId]
    );
    if (intentos.length === 1) return { negocioId: intentos[0].negocio_id, enlace: null };
    return null;
}

// Enlaza la suscripción con el negocio. Si ya tenía otra suscripción activa (subió de plan pagando de nuevo),
// la anterior se marca reemplazada y se cancela en Efipay: dos suscripciones activas cobrarían doble.
async function vincular(negocioId, sub, planId) {
    const [anteriores] = await db.execute(
        "SELECT efipay_sub_id FROM suscripciones_efipay WHERE negocio_id = ? AND efipay_sub_id <> ? AND estado = 'activa'",
        [negocioId, String(sub.id)]
    );
    await db.execute(
        `INSERT INTO suscripciones_efipay (efipay_sub_id, negocio_id, plan, subscriber_email, estado)
         VALUES (?, ?, ?, ?, 'activa')
         ON DUPLICATE KEY UPDATE plan = VALUES(plan)`,
        [String(sub.id), negocioId, planId, sub.subscriber?.email || null]
    );
    for (const previa of anteriores) {
        await db.execute("UPDATE suscripciones_efipay SET estado = 'reemplazada' WHERE efipay_sub_id = ?", [previa.efipay_sub_id]);
        try {
            await cancelarEnEfipay(previa.efipay_sub_id, { alFinal: false });
            console.log(`[Efipay] Suscripción ${previa.efipay_sub_id} reemplazada y cancelada (negocio ${negocioId})`);
        } catch (err) {
            console.error(`[Efipay] ATENCIÓN: no se pudo cancelar la suscripción anterior ${previa.efipay_sub_id} del negocio ${negocioId}; cancélala a mano en el panel de Efipay o se cobrará doble:`, err.response?.data?.message || err.message);
        }
    }
}

async function aplicarCobro(ctx) {
    const { negocioId, planData, sub, json } = ctx;
    if (!pagoAprobado(json)) return 'sin_cobro';
    const ref = referenciaDeCiclo(sub, json);
    const [[yaFacturado]] = await db.execute(
        'SELECT id FROM invoices WHERE negocio_id = ? AND stripe_payment_intent = ? LIMIT 1', [negocioId, ref]
    );
    if (yaFacturado) return 'duplicado';

    await billing.activarPlan(negocioId, planData.id, { metodo: 'efipay', referenciaPago: ref, fin: finDeCiclo(sub) });
    await db.execute("UPDATE suscripciones_efipay SET estado = 'activa', plan = ? WHERE efipay_sub_id = ?", [planData.id, String(sub.id)]);
    await db.execute(
        `UPDATE pagos_efipay SET estado = 'aprobado', efipay_status = 'suscripcion'
         WHERE negocio_id = ? AND referencia LIKE '${PREFIJO_INTENTO}%' AND estado = 'pendiente'`,
        [negocioId]
    );
    console.log(`[Efipay] Cobro de suscripción: negocio ${negocioId}, plan ${planData.id}, ciclo ${ref}`);
    return 'activado';
}

// Un cobro falló pero Efipay lo reintentará dentro de la gracia: sigue dando servicio (no cortar hasta `finished`).
async function aplicarReintento(ctx) {
    const { negocioId, sub } = ctx;
    const graciaHasta = fechaColombia(sub.grace_ends_at);
    if (!graciaHasta || graciaHasta.getTime() <= Date.now()) return 'sin_gracia';
    const hasta = new Date(graciaHasta.getTime() + MARGEN_COBRO_MS);
    await db.execute(
        'UPDATE negocios SET suscripcion_fin = GREATEST(COALESCE(suscripcion_fin, ?), ?) WHERE id = ? AND suscripcion_activa = 1',
        [hasta, hasta, negocioId]
    );
    console.log(`[Efipay] Cobro fallido, en gracia hasta ${hasta.toISOString()}: negocio ${negocioId}`);
    try {
        await avisos.cobroFallido(negocioId, graciaHasta);
    } catch (err) {
        // El aviso es un extra: si falla, el webhook igual se procesó bien (si devolviera error, Efipay lo reenviaría).
        console.error(`[Efipay] No se pudo avisar del cobro fallido (negocio ${negocioId}):`, err.code || err.message);
    }
    return 'en_gracia';
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Le dice al dueño que no se pudo cobrar (correo + WhatsApp + panel), una sola vez por periodo de gracia.
// Efipay reintenta solo; el aviso es para que revise su tarjeta antes de que se acabe la gracia.
async function avisarCobroFallido(negocioId, graciaHasta) {
    const { yaSeNotifico, registrarNotificacion } = require('./automationsService');
    const { enviarCorreo } = require('./correo');
    const plataforma = require('./avisosPlataforma');

    const [rows] = await db.execute('SELECT nombre, email_dueno, whatsapp, numero_whatsapp FROM negocios WHERE id = ?', [negocioId]);
    const n = rows[0];
    if (!n) return false;

    const ref = `cobro-${negocioId}-${graciaHasta.toISOString().slice(0, 10)}`;
    if (await yaSeNotifico(negocioId, 'cobro_fallido', ref)) return false;

    const url = `${(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '')}/suscripcion`;
    const limite = graciaHasta.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' });
    const titulo = 'No pudimos cobrar tu suscripción';
    const texto = `Hola ${n.nombre || ''}`.trim() + `, no se pudo cobrar tu plan. Revisa que tu tarjeta esté vigente y tenga saldo: Efipay vuelve a intentarlo solo hasta el ${limite}. Si no se logra, tu cuenta quedará en pausa.`;
    const html = `<div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111">`
        + `<h2 style="margin:0 0 12px">${esc(titulo)}</h2><p style="line-height:1.5">${esc(texto)}</p>`
        + `<p><a href="${esc(url)}" style="display:inline-block;background:#E53935;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Ver mi suscripción</a></p></div>`;

    const config = await plataforma.leerConfig();
    const correo = config.canal_correo ? await enviarCorreo({ para: n.email_dueno, asunto: titulo, texto: `${texto}\n\n${url}`, html }) : { ok: false };
    const whatsapp = config.canal_whatsapp
        ? (await plataforma.enviarWhatsAppACliente({ ...n, id: negocioId }, `⚠️ ${texto}\n${url}`, { config })).ok
        : false;
    await plataforma.avisarAlAdmin({
        titulo: 'Falló el cobro de un cliente',
        texto: `⚠️ No se pudo cobrar a ${n.nombre || `el negocio ${negocioId}`} (${n.email_dueno}). Efipay reintenta hasta el ${limite}.`,
        referencia: ref,
    });
    await registrarNotificacion(negocioId, 'cobro_fallido', titulo, texto, ref, {
        gracia_hasta: graciaHasta.toISOString(), enviado_correo: !!correo?.ok, enviado_whatsapp: !!whatsapp,
    });
    return true;
}

// Llegó un cobro aprobado que no se pudo atribuir a ningún negocio: se asigna a mano en Admin → Cobros.
async function avisarPagoSinNegocio(sub, planData) {
    return require('./avisosPlataforma').avisarAlAdmin({
        titulo: 'Entró un pago sin negocio asignado',
        texto: `💸 Entró un cobro del plan ${planData.nameEs} (${sub.subscriber?.email || 'correo no disponible'}) que no coincide con ninguna cuenta. Asígnalo en Admin → Cobros Efipay.`,
        referencia: `sin-negocio-${sub.id}-${String(sub.ends_at || '').slice(0, 10)}`,
    });
}

// Se llaman por `avisos.*` para poder cambiarlos en las pruebas sin enviar nada.
async function avisarSuscripcionRepetida(sub, correo) {
    return require('./avisosPlataforma').avisarAlAdmin({
        titulo: 'Un cliente tiene dos suscripciones activas en Efipay',
        texto: `⚠️ ${correo || 'Un suscriptor'} tiene más de una suscripción activa en Efipay: puede que le estén cobrando doble. Revisa el panel de Efipay y cancela la que sobre (${sub.id}).`,
        referencia: `repetida-${sub.id}`,
    });
}

const avisos = { cobroFallido: avisarCobroFallido, pagoSinNegocio: avisarPagoSinNegocio, suscripcionRepetida: avisarSuscripcionRepetida };

// Se acabó el servicio (gracia agotada, tarjeta inservible, cancelación que llegó a su fin).
async function aplicarCorte(ctx) {
    const { negocioId, sub } = ctx;
    await db.execute(
        'UPDATE negocios SET suscripcion_activa = 0, suscripcion_fin = LEAST(COALESCE(suscripcion_fin, NOW()), NOW()) WHERE id = ?',
        [negocioId]
    );
    await db.execute("UPDATE suscripciones_efipay SET estado = 'finalizada' WHERE efipay_sub_id = ?", [String(sub.id)]);
    await db.execute("UPDATE suscripciones SET estado = 'cancelada' WHERE negocio_id = ? AND estado = 'activa'", [negocioId]);
    console.log(`[Efipay] Suscripción terminada, acceso cortado: negocio ${negocioId}`);
    return 'cortado';
}

// El cliente canceló (por ejemplo desde su portal de Efipay): conserva el acceso hasta el fin del ciclo.
async function aplicarCancelacion(ctx) {
    const { negocioId, planData, sub } = ctx;
    await db.execute("UPDATE suscripciones_efipay SET estado = 'cancelada' WHERE efipay_sub_id = ?", [String(sub.id)]);
    const [r] = await db.execute(
        'UPDATE negocios SET suscripcion_activa = 0, plan_pendiente = NULL WHERE id = ? AND suscripcion_activa = 1', [negocioId]
    );
    if (r.affectedRows) {
        await db.execute("UPDATE suscripciones SET estado = 'cancelada' WHERE negocio_id = ? AND estado = 'activa'", [negocioId]);
        await db.execute(
            `INSERT INTO billing_history (negocio_id, tipo, plan_anterior, monto, descripcion, metadata)
             VALUES (?, 'cancellation', ?, 0, ?, ?)`,
            [negocioId, planData.id, 'Cancelación desde Efipay', JSON.stringify({ origen: 'efipay' })]
        );
    }
    return 'cancelada';
}

// El mismo cobro puede llegar a la vez por el webhook y por la revisión automática: se procesan de uno en uno
// por suscripción para no facturar dos veces.
const enCurso = new Map();
function procesarEvento(json, opciones) {
    const clave = String(json.subscription?.id || '');
    const turno = (enCurso.get(clave) || Promise.resolve()).catch(() => {}).then(() => procesarUno(json, opciones));
    enCurso.set(clave, turno);
    return turno.finally(() => { if (enCurso.get(clave) === turno) enCurso.delete(clave); });
}

async function procesarUno(json, opciones) {
    const meta = json.meta || {};
    const sub = json.subscription || {};
    const clave = claveDeEvento(json);
    const eventId = meta.event_id ? String(meta.event_id) : '';
    const subId = sub.id ? String(sub.id) : null;
    if (!subId || !clave) return { ignorado: 'evento sin suscripción' };

    if (eventId) {
        const [[previo]] = await db.execute('SELECT resultado FROM eventos_efipay WHERE event_id = ?', [eventId]);
        if (previo && previo.resultado !== 'sin_negocio') return { duplicado: true };
    }

    const planData = getPlanPorEfipayId(sub.plan?.id);
    if (!planData) {
        await registrarEvento(eventId, clave, subId, null, 'plan_desconocido', json);
        console.warn(`[Efipay] Evento ${clave} de un plan que no conocemos (${sub.plan?.id}): revisa planConfig.efipayPlanId`);
        return { ignorado: 'plan desconocido' };
    }

    const encontrado = await resolverNegocio(sub, planData.id, { ...opciones, soloCorreo: planData.esPrueba === true });
    if (!encontrado) {
        await registrarEvento(eventId, clave, subId, null, 'sin_negocio', json);
        console.warn(`[Efipay] Evento ${clave} sin negocio asignable (suscriptor ${sub.subscriber?.email || '?'}, plan ${planData.id}). Guardado en eventos_efipay para asignarlo a mano.`);
        // Entró plata que no sabemos de quién es: el administrador debe asignarla.
        if (EVENTOS_DE_COBRO.includes(clave) && pagoAprobado(json)) {
            try {
                await avisos.pagoSinNegocio(sub, planData);
            } catch (err) {
                console.error('[Efipay] No se pudo avisar del pago sin negocio:', err.code || err.message);
            }
        }
        return { ignorado: 'sin negocio' };
    }

    let { negocioId, enlace } = encontrado;
    // Solo un cobro enlaza una suscripción nueva: un aviso suelto (cancelación, corte) de una suscripción que
    // nunca vimos no debe tocar el plan de nadie.
    if (!enlace) {
        if (!EVENTOS_DE_COBRO.includes(clave)) {
            await registrarEvento(eventId, clave, subId, negocioId, 'sin_enlace', json);
            return { ignorado: 'suscripción sin enlazar' };
        }
        await vincular(negocioId, sub, planData.id);
        enlace = { negocio_id: negocioId, estado: 'activa' };
    }

    const ctx = { negocioId, planData, sub, json, enlace };
    let resultado;
    if (enlace.estado === 'reemplazada') {
        resultado = 'sub_reemplazada';
    } else if (EVENTOS_DE_COBRO.includes(clave)) {
        resultado = await aplicarCobro(ctx);
    } else if (clave === 'retry') {
        resultado = await aplicarReintento(ctx);
    } else if (EVENTOS_DE_CORTE.includes(clave)) {
        resultado = await aplicarCorte(ctx);
    } else if (clave === 'canceled') {
        resultado = await aplicarCancelacion(ctx);
    } else if (clave === 'plan_changed') {
        // Lo hicimos nosotros al programar un cambio: el plan del negocio cambia en la próxima renovación
        // (llega como `renewed` con el plan nuevo), no ahora.
        await db.execute('UPDATE suscripciones_efipay SET plan = ? WHERE efipay_sub_id = ?', [planData.id, subId]);
        resultado = 'plan_registrado';
    } else {
        resultado = 'ignorado';
    }

    await registrarEvento(eventId, clave, subId, negocioId, resultado, json);
    return { evento: clave, resultado };
}

// El administrador enlaza a mano una suscripción cuyos avisos quedaron como `sin_negocio` (el suscriptor pagó con otro
// correo y no había un intento de pago reciente) y se vuelven a procesar sus avisos guardados, en el orden en que llegaron.
async function asignarSuscripcion(efipaySubId, negocioId) {
    const subId = String(efipaySubId || '').trim();
    const idNegocio = Number(negocioId);
    if (!subId || !Number.isInteger(idNegocio) || idNegocio <= 0) {
        const e = new Error('Faltan la suscripción o el negocio'); e.status = 400; throw e;
    }
    const [[negocio]] = await db.execute("SELECT id FROM negocios WHERE id = ? AND rol = 'negocio'", [idNegocio]);
    if (!negocio) { const e = new Error('Ese negocio no existe'); e.status = 404; throw e; }

    const [pendientes] = await db.execute(
        "SELECT cuerpo FROM eventos_efipay WHERE efipay_sub_id = ? AND resultado = 'sin_negocio' AND cuerpo IS NOT NULL ORDER BY id ASC",
        [subId]
    );
    if (!pendientes.length) { const e = new Error('Esa suscripción no tiene avisos pendientes de asignar'); e.status = 404; throw e; }

    const eventos = [];
    for (const p of pendientes) {
        try { eventos.push(JSON.parse(p.cuerpo)); } catch { /* cuerpo cortado: no se puede reprocesar */ }
    }
    if (!eventos.length) { const e = new Error('Los avisos guardados están incompletos: asígnalo desde el panel de Efipay'); e.status = 422; throw e; }
    const primero = eventos[0];
    const planData = getPlanPorEfipayId(primero.subscription?.plan?.id);
    if (!planData) { const e = new Error('El plan de esa suscripción no se reconoce'); e.status = 400; throw e; }

    const [[ya]] = await db.execute('SELECT negocio_id FROM suscripciones_efipay WHERE efipay_sub_id = ?', [subId]);
    if (ya && Number(ya.negocio_id) !== idNegocio) {
        const e = new Error('Esa suscripción ya está enlazada a otro negocio'); e.status = 409; throw e;
    }
    await vincular(idNegocio, primero.subscription, planData.id);

    const resultados = [];
    for (const ev of eventos) resultados.push(await procesarEvento(ev));
    console.log(`[Efipay] Suscripción ${subId} asignada a mano al negocio ${idNegocio} (${eventos.length} avisos reprocesados)`);
    return { negocio_id: idNegocio, reprocesados: eventos.length, resultados };
}

// Lo llama efipay.manejarWebhook ya con la firma verificada.
async function manejarEvento(json, res) {
    try {
        const r = await procesarEvento(json);
        // Así se ve en el log que Efipay sí está avisando (sin datos de quien paga).
        console.log(`[Efipay] Aviso de Efipay: ${claveDeEvento(json)} -> ${r.resultado || r.ignorado || 'repetido'}`);
        res.json({ ok: true, ...r });
    } catch (error) {
        // 500 -> Efipay reintenta (hasta 7 veces en ~17 horas) y el evento no queda marcado como procesado.
        console.error('[Efipay] Error procesando evento de suscripción:', error.message);
        res.status(500).json({ error: 'Error procesando webhook' });
    }
}

// ===== Respaldo del webhook: preguntarle a Efipay =====

async function consultar(ruta, params) {
    const { data } = await axios.get(`${efipay.apiUrl()}${ruta}`, { headers: efipay.authHeaders(), timeout: 15000, params });
    return data;
}

const comoLista = (data) => [data, data?.data, data?.subscriptions, data?.data?.data, data?.subscriptions?.data].find(Array.isArray) || [];
const vigente = (s) => ['activa', 'trial'].includes(String(s.status || '').toLowerCase());

// Efipay no documenta qué campos trae su lista: lo que falte se completa con el detalle de la suscripción.
async function completar(s) {
    const falta = !(s.subscription_plan_id && s.ends_at && s.created_at && s.subscriber?.email);
    if (!falta || (s.status && !vigente(s))) return s;
    const data = await consultar(rutaDe(s.id), { 'expand[]': 'subscriber' });
    const detalle = data?.data || data?.subscription || data;
    return { ...s, ...detalle, subscription_plan_id: detalle?.subscription_plan_id || detalle?.plan?.id || s.subscription_plan_id };
}

// Por qué una suscripción de la lista no se aplica (para que el log lo diga); null si sí aplica.
function descarte(s) {
    if (!vigente(s)) return `estado_${String(s.status || 'vacio').toLowerCase()}`;
    if (!planDe(s)) return 'plan_desconocido';
    if (s.canceled || s.cancel_at_period_end) return 'cancelada';
    return s.ends_at ? null : 'sin_fecha_de_fin';
}
const minusculas = (correo) => String(correo || '').trim().toLowerCase();
// El registro guarda los Gmail sin puntos ni "+algo" (normalizeEmail) y Efipay los devuelve como se escribieron
// al pagar: para cruzarlos hay que ponerlos en la misma forma.
const canonico = (correo) => {
    const c = minusculas(correo);
    return (c && validator.normalizeEmail(c)) || c;
};
const rutaDe = (subId) => `/subscriptions/subscription/${encodeURIComponent(subId)}`;

async function listarSuscripciones(params) {
    const todas = [];
    for (let page = 1; page <= 10; page += 1) {
        const data = await consultar('/subscriptions/subscription', { ...params, sort: '-created_at', 'expand[]': 'subscriber', page });
        const lista = comoLista(data);
        todas.push(...lista);
        if (!lista.length || page >= (data?.last_page || data?.meta?.last_page || 1)) break;
    }
    return todas;
}

async function correoDe(s) {
    if (s.subscriber?.email) return s.subscriber.email;
    const data = await consultar(rutaDe(s.id), { 'expand[]': 'subscriber' });
    return (data?.data || data)?.subscriber?.email || null;
}

// Los planes son mensuales: un cobro de más de 36 días antes del fin del ciclo es el del mes pasado.
const VENTANA_CICLO_MS = 36 * 24 * HORA;

// Que la suscripción salga "activa" no basta: solo se activa el plan con un cobro aprobado de este ciclo a la vista.
// Sin fecha en el cobro solo se acepta el primero (en una renovación no se sabría de qué mes es).
async function tieneCobroAprobado(sub, { renovacion }) {
    const fin = fechaColombia(sub.ends_at);
    const delCiclo = (texto) => {
        const fecha = fechaISO(texto);
        return fecha && fin ? fecha.getTime() >= fin.getTime() - VENTANA_CICLO_MS : !renovacion;
    };
    const cobros = comoLista(await consultar(`${rutaDe(sub.id)}/transaction-history`));
    if (cobros.some((c) => (Number(c.approved) === 1 || pagoAprobado(c)) && delCiclo(c.transaction?.approved_at || c.charge_at))) return true;
    const facturas = comoLista(await consultar(`${rutaDe(sub.id)}/invoices`));
    return facturas.some((f) => f.status === 'paid' && delCiclo(f.paid_at || f.period_start));
}

const planDe = (s) => getPlanPorEfipayId(s.subscription_plan_id || s.plan?.id);

// Aplica el cobro de una suscripción leída de Efipay, si aún no está en la app. Devuelve 'activado' o por qué no.
async function aplicarSiPagada(s, correo) {
    const planData = planDe(s);
    const subId = String(s.id);
    const base = { id: s.id, ends_at: s.ends_at, ends_at_iso: s.ends_at_iso, created_at: s.created_at, plan: { id: planData.efipayPlanId } };

    const [[facturada]] = await db.execute(
        'SELECT id FROM invoices WHERE stripe_payment_intent = ? LIMIT 1', [referenciaDeCiclo(base)]
    );
    if (facturada) return 'ya_aplicada';
    const [[enlace]] = await db.execute('SELECT negocio_id, estado FROM suscripciones_efipay WHERE efipay_sub_id = ?', [subId]);
    if (enlace && enlace.estado !== 'activa') return 'no_aplica';
    if (!enlace) {
        // Ya está esperando en Admin → Cobros Efipay a que la asignen: no avisar otra vez.
        const [[enCola]] = await db.execute(
            "SELECT id FROM eventos_efipay WHERE efipay_sub_id = ? AND resultado = 'sin_negocio' LIMIT 1", [subId]
        );
        if (enCola) return 'sin_negocio';
    }
    if (!(await tieneCobroAprobado(s, { renovacion: !!enlace }))) return 'sin_cobro';

    const clave = enlace ? 'renew' : 'new';
    const r = await procesarEvento({
        meta: { event_id: `verif-${subId}-${String(s.ends_at).slice(0, 10)}`, event_type: enlace ? 'subscription.renewed' : 'subscription.created' },
        subscription: { ...base, subscriber: { email: correo } },
        transaction: { status_key: 'approved' },
        status: { key: clave },
    }, { conciliacion: true });
    if (r.ignorado === 'sin negocio') return 'sin_negocio';
    return r.resultado || 'duplicado';
}

// Recibe las suscripciones de la más nueva a la más vieja. Por correo solo cuenta la más nueva que esté pagada:
// enlazar una vieja cancelaría la nueva. Si queda otra activa, se le avisa al administrador (no se cancela sola).
async function aplicarLista(lista) {
    const vigentes = new Set();
    const conteo = {};
    for (const cruda of lista) {
        let resultado;
        let s = cruda;
        try {
            s = await completar(cruda);
            const motivo = descarte(s);
            if (motivo) {
                conteo[motivo] = (conteo[motivo] || 0) + 1;
                continue;
            }
            const correo = await correoDe(s);
            const quien = canonico(correo) || String(s.subscriber_id || s.id);
            if (vigentes.has(quien)) {
                resultado = 'repetida';
                await avisos.suscripcionRepetida(s, correo);
            } else {
                resultado = await aplicarSiPagada(s, correo);
                if (['activado', 'ya_aplicada', 'duplicado'].includes(resultado)) vigentes.add(quien);
            }
        } catch (err) {
            resultado = 'error';
            console.error(`[Efipay] No se pudo revisar la suscripción ${s.id}:`, err.response?.status || err.message);
        }
        conteo[resultado] = (conteo[resultado] || 0) + 1;
    }
    return conteo;
}

// Lo corre el scheduler: activa los pagos aprobados que no llegaron por webhook, aunque el cliente no vuelva al sitio.
let conciliando = false;
let ultimoInforme = '';
async function conciliarSuscripciones() {
    if (conciliando) return null;
    conciliando = true;
    try {
        const lista = await listarSuscripciones({ 'filter[status]': 'activa' });
        const conteo = await aplicarLista(lista);
        // Se escribe en el log al arrancar y cada vez que cambia: así se ve qué está encontrando.
        const informe = `${lista.length} activas en Efipay ${JSON.stringify(conteo)}`;
        if (informe !== ultimoInforme) console.log(`[Efipay] Revisión automática: ${informe}`);
        ultimoInforme = informe;
        return { revisadas: lista.length, activadas: conteo.activado || 0 };
    } finally {
        conciliando = false;
    }
}

// Al volver del checkout o al pulsar "Revisar ahora": solo las suscripciones del correo del dueño.
async function verificarSuscripciones(negocioId) {
    const [[n]] = await db.execute('SELECT email_dueno FROM negocios WHERE id = ?', [negocioId]);
    const correo = canonico(n?.email_dueno);
    if (!correo) return { revisados: 0, aprobados: 0 };

    try {
        // El filtro de Efipay es por coincidencia parcial ("ana@x.co" también trae "juliana@x.co"): se exige igual.
        // Con Gmail no se filtra: allá puede estar escrito con puntos y el filtro no lo encontraría.
        const filtro = correo.endsWith('@gmail.com') ? {} : { 'filter[email]': correo };
        const suyas = [];
        for (const s of await listarSuscripciones(filtro)) {
            if (canonico(await correoDe(s)) === correo) suyas.push(s);
        }
        const conteo = await aplicarLista(suyas);
        return { revisados: suyas.length, aprobados: conteo.activado || 0 };
    } catch (err) {
        console.error('[Efipay] No se pudieron consultar las suscripciones:', err.response?.status || err.message);
        return { revisados: 0, aprobados: 0 };
    }
}

module.exports = {
    asignarSuscripcion,
    avisos,
    avisarCobroFallido,
    esEventoSuscripcion,
    claveDeEvento,
    pagoAprobado,
    fechaColombia,
    finDeCiclo,
    referenciaDeCiclo,
    urlCheckout,
    crearEnlace,
    cancelarEnEfipay,
    cambiarPlanEnEfipay,
    ultimaSub,
    subActiva,
    cancelarAlFinal,
    cambiarPlanProximaRenovacion,
    procesarEvento,
    manejarEvento,
    verificarSuscripciones,
    conciliarSuscripciones,
};
