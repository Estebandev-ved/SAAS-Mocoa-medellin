// Los cobros de una suscripción solo se avisan a la dirección guardada en su plan de Efipay, y su panel no tiene
// dónde ponerla: solo se puede por la API (https://docs.efipay.co/plan.html). Al arrancar en producción se deja
// puesta en cada plan. Si no se logra no se pierde nada: la revisión automática activa los pagos igual.
const axios = require('axios');
const efipay = require('./efipay');
const billing = require('./billing');
const { PLANS } = require('../../config/planConfig');

// Solo una dirección propia y por https, porque allí Efipay manda datos de quien paga. En Railway se usa el dominio
// que la plataforma le asigna a este mismo servicio, que no depende de una variable escrita a mano.
function urlDeAviso(env = process.env) {
    const base = env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : env.API_PUBLIC_URL;
    try {
        const u = new URL(base);
        if (u.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return null;
        return `${u.origin}/api/webhook/efipay`;
    } catch {
        return null;
    }
}

// Efipay no documenta con qué nombre devuelve lo guardado: se busca en las formas que usa en sus respuestas.
function urlsDelPlan(data) {
    const plan = data?.plan || data?.data || data || {};
    return plan.advanced_options?.result_urls || plan.advancedOptions?.resultUrls || plan.result_urls || plan.resultUrls || null;
}

// Solo se envía `advanced_options`: el precio, el periodo y los cobros del plan no se tocan.
async function ponerAviso(plan, url) {
    const ruta = `${efipay.apiUrl()}/subscriptions/plan/${encodeURIComponent(plan.efipayPlanId)}`;
    const opciones = { headers: efipay.authHeaders(), timeout: 20000 };
    const actuales = urlsDelPlan((await axios.get(ruta, opciones)).data);
    if (actuales?.webhook === url) return 'ya_estaba';
    // Una dirección distinta la puso alguien a propósito: no se pisa.
    if (actuales?.webhook) return 'tiene_otra';
    const { data } = await axios.put(ruta, { advanced_options: { result_urls: { ...actuales, webhook: url } } }, opciones);
    return urlsDelPlan(data)?.webhook === url ? 'puesta' : 'sin_confirmar';
}

async function asegurarAvisoEnPlanes() {
    if (process.env.NODE_ENV !== 'production' || billing.modoPagos() !== 'efipay') return null;
    // Sin la clave de firma los avisos se rechazarían todos: no tiene sentido pedirle a Efipay que los mande.
    if (!process.env.EFIPAY_WEBHOOK_TOKEN) return null;
    const url = urlDeAviso();
    if (!url) {
        console.warn('[Efipay] No se puso el aviso en los planes: la API no tiene una dirección pública con https');
        return null;
    }

    const conteo = {};
    for (const plan of Object.values(PLANS).filter((p) => p.efipayPlanId)) {
        let resultado;
        try {
            resultado = await ponerAviso(plan, url);
            if (resultado === 'tiene_otra') console.warn(`[Efipay] El plan ${plan.id} ya avisa a otra dirección; no se cambió`);
            if (resultado === 'sin_confirmar') console.warn(`[Efipay] Efipay recibió el cambio del plan ${plan.id} pero no muestra la dirección guardada`);
        } catch (err) {
            resultado = 'error';
            console.error(`[Efipay] No se pudo poner el aviso en el plan ${plan.id}:`, err.response?.status || err.code || 'sin respuesta', err.response?.data?.message || '');
        }
        conteo[resultado] = (conteo[resultado] || 0) + 1;
    }
    console.log(`[Efipay] Aviso de pagos en los planes (${url}): ${JSON.stringify(conteo)}`);
    return conteo;
}

module.exports = { asegurarAvisoEnPlanes, urlDeAviso };
