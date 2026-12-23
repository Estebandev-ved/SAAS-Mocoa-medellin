// Avisos automáticos de renovación. Quien paga con una suscripción de Efipay se renueva solo (no recibe los
// avisos previos «faltan N días»); para el resto —pago único, prueba gratis— estos avisos son lo que lo hace
// "automático". Etapas por cada ciclo (cada una se manda UNA sola vez):
//   faltan_3  quedan 2 o 3 días     faltan_1  queda 1 día
//   vencio    venció hace menos de 3 días     ultimo  venció hace 3 a 6 días (último aviso)
// Canales: correo (llega aunque el negocio no tenga bot, como la Caja), WhatsApp (desde el número que el admin
// conecta en Admin → Avisos; sin él, el del propio negocio) y la notificación del panel. El admin apaga etapas y
// canales o cambia los textos desde esa pantalla (`deps.config`). Quien canceló a propósito no recibe avisos.
const { calcularEstado } = require('./billing');
const { rellenar, textoConPago } = require('./avisosPlataforma');
const { getPlan } = require('../../config/planConfig');

const HORA = 3600000;
const DIA = 24 * HORA;

function ultimaFecha(...fechas) {
    const validas = fechas.filter(Boolean).map((f) => new Date(f)).filter((d) => !Number.isNaN(d.getTime()));
    return validas.length ? new Date(Math.max(...validas.map((d) => d.getTime()))) : null;
}

// Devuelve { etapa, dias, fin, esPrueba } o null si hoy no toca avisar a este negocio.
function etapaDeAviso(n, ahora = new Date()) {
    const { estado, acceso_hasta } = calcularEstado(n, ahora);
    if (estado === 'inactiva' || estado === 'cancelada') return null;

    if (estado === 'trial' || estado === 'activa') {
        if (!acceso_hasta) return null;
        const fin = new Date(acceso_hasta);
        const dias = Math.ceil((fin.getTime() - ahora.getTime()) / DIA);
        const etapa = dias === 1 ? 'faltan_1' : (dias === 2 || dias === 3) ? 'faltan_3' : null;
        return etapa ? { etapa, dias, fin, esPrueba: estado === 'trial' } : null;
    }

    // vencida
    const fin = ultimaFecha(n.suscripcion_fin, n.trial_hasta);
    if (!fin) return null;
    const horas = (ahora.getTime() - fin.getTime()) / HORA;
    const esPrueba = !n.suscripcion_inicio;
    if (horas > 0 && horas < 72) return { etapa: 'vencio', dias: 0, fin, esPrueba };
    if (horas >= 72 && horas < 144) return { etapa: 'ultimo', dias: 0, fin, esPrueba };
    return null;
}

// El recordatorio dentro de la web: el mismo criterio de los avisos «faltan N días». Devuelve null si no toca.
// A quien se le cobra solo cada mes no se le pide pagar (crearía un segundo cobro).
function porVencer(n, cobroAutomatico, ahora = new Date()) {
    const aviso = etapaDeAviso(n, ahora);
    if (!aviso || (aviso.etapa !== 'faltan_3' && aviso.etapa !== 'faltan_1')) return null;
    if (cobroAutomatico && !aviso.esPrueba) return null;
    return { dias: aviso.dias, es_prueba: aviso.esPrueba };
}

// Lo mismo, consultando si ESTE negocio tiene un cobro recurrente vivo (Efipay o Stripe).
async function porVencerDe(db, negocioId, n, { stripeSubId = null, ahora = new Date() } = {}) {
    if (!porVencer(n, false, ahora)) return null;
    let automatico = !!stripeSubId;
    try {
        const [filas] = await db.execute("SELECT 1 FROM suscripciones_efipay WHERE negocio_id = ? AND estado = 'activa' LIMIT 1", [negocioId]);
        automatico = automatico || filas.length > 0;
    } catch (error) {
        if (error.code !== 'ER_NO_SUCH_TABLE') throw error;
    }
    return porVencer(n, automatico, ahora);
}

// La referencia de las dos primeras etapas conserva el formato que ya usaba el scheduler
// (`<id>-<fecha de fin>-3|1`) para no repetir avisos de ciclos que ya se notificaron.
const SUFIJO = { faltan_3: '3', faltan_1: '1', vencio: 'v0', ultimo: 'v3' };
function refAviso(negocioId, fin, etapa) {
    return `${negocioId}-${new Date(fin).toISOString().slice(0, 10)}-${SUFIJO[etapa]}`;
}

function escapar(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Textos de siempre. El admin puede escribir los suyos por etapa con las mismas variables.
const PLANTILLAS_BASE = {
    faltan_3: 'Hola {nombre}, {que} vence en {dias} días. Renuévalo hoy y sigues sin interrupciones.',
    faltan_1: 'Hola {nombre}, {que} vence en 1 día. Renuévalo hoy y sigues sin interrupciones.',
    vencio: 'Hola {nombre}, {que} acaba de vencer y tu cuenta quedó en pausa. Renueva y sigues justo donde lo dejaste.',
    ultimo: 'Hola {nombre}, {que} venció hace unos días. Cuando quieras, renueva y sigues justo donde lo dejaste.',
};

const fechaCorta = (f) => (f ? new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'America/Bogota' }) : '');

// `correoDePago` viene cuando `url` es el enlace de Efipay (cuenta vencida): ver textoConPago.
function construirAviso({ nombre, plan, etapa, dias, fin, esPrueba, correoDePago }, url, plantilla = '') {
    const Que = esPrueba ? 'Tu prueba gratis' : 'Tu plan';
    let titulo;
    if (etapa === 'faltan_3' || etapa === 'faltan_1') titulo = `${Que} vence en ${dias} día${dias === 1 ? '' : 's'}`;
    else if (etapa === 'vencio') titulo = `${Que} venció`;
    else titulo = 'Tu cuenta sigue en pausa';

    const usada = plantilla || PLANTILLAS_BASE[etapa];
    const relleno = rellenar(usada, {
        nombre: nombre || '', que: esPrueba ? 'tu prueba gratis' : 'tu plan', dias, enlace: url,
        plan: plan ? getPlan(plan).nameEs : '', fecha: fechaCorta(fin),
    });
    const texto = correoDePago ? textoConPago(relleno, url, correoDePago, usada.includes('{enlace}')) : relleno;
    const html = `<div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111">`
        + `<h2 style="margin:0 0 12px">${escapar(titulo)}</h2>`
        + `<p style="line-height:1.5;white-space:pre-line">${escapar(texto)}</p>`
        + `<p><a href="${escapar(url)}" style="display:inline-block;background:#E53935;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${correoDePago ? 'Pagar con Efipay' : 'Renovar ahora'}</a></p>`
        + `<p style="color:#666;font-size:13px">Si ya pagaste, ignora este mensaje.</p></div>`;
    // `conEnlace`: el texto ya lleva a dónde pagar y quien envía no tiene que agregarlo.
    return { titulo, texto, html, conEnlace: !!correoDePago || usada.includes('{enlace}') };
}

let avisoSmtpDado = false;

// Negocios con una suscripción de Efipay viva: su plan se cobra solo cada mes, así que el «vence en 3 días, renueva»
// sería falso y molesto. Sí reciben los avisos de «venció» (si el cobro falló) y el de cobro fallido (efipaySuscripcion).
async function conRenovacionAutomatica(db) {
    try {
        const [filas] = await db.execute("SELECT DISTINCT negocio_id FROM suscripciones_efipay WHERE estado = 'activa'");
        return new Set(filas.map((f) => Number(f.negocio_id)));
    } catch (error) {
        if (error.code !== 'ER_NO_SUCH_TABLE') console.warn('[Renovación] No se pudo leer suscripciones_efipay:', error.code || error.message);
        return new Set();
    }
}

// Todo lo externo llega por `deps` para poder probarlo sin base de datos ni envíos reales.
async function revisarRenovaciones(deps) {
    const { db, yaSeNotifico, registrarNotificacion, enviarWhatsApp, enviarCorreo, urlApp, linkDePago = () => null, config = null, ahora = () => new Date() } = deps;
    const [negocios] = await db.execute(
        `SELECT id, nombre, email_dueno, whatsapp, numero_whatsapp, plan, suscripcion_activa, suscripcion_inicio, suscripcion_fin, trial_hasta
         FROM negocios WHERE activo = 1 AND rol = 'negocio' AND COALESCE(suspendido, 0) = 0`
    );
    const resumen = { revisados: negocios.length, avisados: 0 };
    const automaticos = await conRenovacionAutomatica(db);

    for (const n of negocios) {
        try {
            const aviso = etapaDeAviso(n, ahora());
            if (!aviso) continue;
            if (config?.etapas?.[aviso.etapa] === false) continue;
            const previo = aviso.etapa === 'faltan_3' || aviso.etapa === 'faltan_1';
            if (previo && !aviso.esPrueba && automaticos.has(Number(n.id))) continue;
            const ref = refAviso(n.id, aviso.fin, aviso.etapa);
            if (await yaSeNotifico(n.id, 'renovacion_plan', ref)) continue;

            // A quien ya venció se le manda a pagar su plan en Efipay; a quien le quedan días, a su panel.
            const pago = previo ? null : linkDePago(n, ahora());
            const { titulo, texto, html, conEnlace } = construirAviso(
                { nombre: n.nombre, plan: n.plan, ...aviso, correoDePago: pago ? n.email_dueno : null },
                pago || urlApp, config?.plantillas?.[aviso.etapa]);
            const correo = config?.canal_correo === false
                ? { ok: false, motivo: 'apagado' }
                : await enviarCorreo({ para: n.email_dueno, asunto: titulo, texto: conEnlace ? texto : `${texto}\n\nRenovar: ${urlApp}`, html });
            if (!correo.ok && correo.motivo === 'sin_smtp' && !avisoSmtpDado) {
                avisoSmtpDado = true;
                console.warn('[Renovación] SMTP_USER/SMTP_PASS sin configurar: los avisos de renovación solo salen por WhatsApp y por el panel. Configúralos para que lleguen por correo.');
            }
            const conNumero = n.whatsapp || n.numero_whatsapp;
            const whatsapp = conNumero && config?.canal_whatsapp !== false
                ? await enviarWhatsApp(n.id, conNumero, conEnlace ? `⏰ ${texto}` : `⏰ ${texto}\n${urlApp}`, n)
                : false;

            await registrarNotificacion(n.id, 'renovacion_plan', titulo, texto, ref, {
                etapa: aviso.etapa, dias: aviso.dias, enviado_correo: !!correo.ok, enviado_whatsapp: !!whatsapp,
                motivo_correo: correo.ok ? null : correo.motivo,
            });
            resumen.avisados += 1;
            console.log(`[Renovación] Aviso ${aviso.etapa}: negocio ${n.id} (correo: ${correo.ok ? 'sí' : correo.motivo}, whatsapp: ${whatsapp ? 'sí' : 'no'})`);
        } catch (error) {
            console.error(`[Renovación] Error con el negocio ${n.id}:`, error.code || error.message);
        }
    }
    return resumen;
}

module.exports = { porVencer, porVencerDe, etapaDeAviso, refAviso, construirAviso, revisarRenovaciones, PLANTILLAS_BASE };
