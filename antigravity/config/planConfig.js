// planConfig.js - FUENTE ÚNICA DE VERDAD para planes, precios y features
// Todo el sistema debe importar de aquí, NUNCA hardcodear precios o features

// Lo que la Caja trae en los dos planes que la venden (Universitario y Emprendedor). El bot no va en ninguno.
const FEATURES_SOLO_CAJA = {
    maxMessages: 0,
    maxProducts: 0,
    maxClients: 0,
    maxAgents: 0,
    maxUsers: 1,
    maxWhatsAppNumbers: 0,
    maxCampaigns: 0,
    maxCalls: 0,

    cajaInventario: true,
    ventaMostrador: false, // la caja aparte ya cubre la venta del local
    cajaAvanzada: false,
    soporteEmail: true,

    botVentas: false,
    catalogoProductos: false,
    pedidosWhatsApp: false,
    reportesBasicos: false,
    analyticsBasico: false,
    analyticsAvanzado: false,
    automatizaciones: false,
    personalizacionCompleta: false,
    multiplesMetodosPago: false,
    soportePrioritario: false,
    apiAccess: false,
    multiSede: false,
    integraciones: false,
    ocrPagos: false,
    campañasMasivas: false,
    domicilios: false,
    multiUsuario: false,
    voiceBot: false,
    telegramBot: false,
    instagramBot: false,
};

const PLANS = {
    // La misma Caja que Emprendedor, más barata, para estudiantes que demuestran serlo con su correo de la
    // universidad (api/services/universitario.js). La verificación vale un semestre y se renueva igual.
    universitario: {
        id: 'universitario',
        name: 'Universitario',
        nameEs: 'Universitario',
        price: 20000,
        priceUSD: 5,
        trialDays: 7,
        efipayPlanId: '01a29007-e19e-7e28-acab-b75efe534c33',
        requiereCorreoUniversitario: true,
        features: { ...FEATURES_SOLO_CAJA },
        automations: [],
        color: '#8b5cf6',
        popular: false,
    },
    emprendedor: {
        id: 'emprendedor',
        name: 'Emprendedor',
        nameEs: 'Emprendedor',
        price: 30000,
        priceUSD: 7,
        trialDays: 7,
        efipayPlanId: '01a29003-a68d-7049-923c-78be06abd62a',
        // Este plan vende solo la "caja" (app aparte), no el bot de WhatsApp.
        features: { ...FEATURES_SOLO_CAJA },
        automations: [],
        color: '#f97316',
        popular: false,
    },
    starter: {
        id: 'starter',
        name: 'Starter',
        nameEs: 'Inicial',
        price: 89000,
        priceUSD: 22,
        trialDays: 7,
        efipayPlanId: '01a29009-7c6a-7a45-b3ba-4099c70b87c6',
        features: {
            // Límites
            maxMessages: 1000,
            maxProducts: 20,
            maxClients: 100,
            maxAgents: 2,
            maxUsers: 1,
            maxWhatsAppNumbers: 1,
            maxCampaigns: 0,
            maxCalls: 0,

            // Features
            botVentas: true,
            catalogoProductos: true,
            pedidosWhatsApp: true,
            reportesBasicos: true,
            soporteEmail: true,
            analyticsBasico: true,

            // No incluido
            cajaInventario: false,
            ventaMostrador: true,  // cobrar en el local con el mismo inventario del bot
            cajaAvanzada: false,
            analyticsAvanzado: false,
            automatizaciones: false,
            personalizacionCompleta: false,
            multiplesMetodosPago: false,
            soportePrioritario: false,
            apiAccess: false,
            multiSede: false,
            integraciones: false,
            ocrPagos: false,
            campañasMasivas: false,
            domicilios: false,
            multiUsuario: false,
            voiceBot: false,
            telegramBot: false,
            instagramBot: false,
        },
        automations: ['recordatorio_pago', 'stock_bajo'],
        color: '#22c55e',
        popular: false,
    },
    professional: {
        id: 'professional',
        name: 'Professional',
        nameEs: 'Profesional',
        price: 189000,
        priceUSD: 47,
        trialDays: 7,
        efipayPlanId: '01a2900a-4b98-7272-8f7f-a48cbcaa7d91',
        features: {
            // Límites
            maxMessages: 5000,
            maxProducts: -1, // ilimitado
            maxClients: 500,
            maxAgents: 4,
            maxUsers: 5,
            maxWhatsAppNumbers: 3,
            maxCampaigns: 10,
            maxCalls: 0,

            // Features
            botVentas: true,
            catalogoProductos: true,
            pedidosWhatsApp: true,
            reportesBasicos: true,
            soporteEmail: true,
            analyticsBasico: true,
            analyticsAvanzado: true,
            automatizaciones: true,
            personalizacionCompleta: true,
            multiplesMetodosPago: true,
            soportePrioritario: true,
            apiAccess: true,
            campañasMasivas: true,
            domicilios: true,
            multiUsuario: true,
            telegramBot: true,
            instagramBot: true,

            // No incluido
            cajaInventario: false,
            ventaMostrador: true,
            cajaAvanzada: true,    // turnos con arqueo, gastos e historial de cierres
            multiSede: false,
            integraciones: false,
            ocrPagos: false,
            voiceBot: false,
        },
        automations: ['recordatorio_pago', 'stock_bajo', 'reengagement', 'reporte_semanal', 'campaña_masiva'],
        color: '#3b82f6',
        popular: true,
    },
    enterprise: {
        id: 'enterprise',
        name: 'Enterprise',
        nameEs: 'Empresarial',
        price: 449000,
        priceUSD: 110,
        trialDays: 7,
        efipayPlanId: '01a2900a-e368-7c6e-ba92-edf7a98c12ec',
        features: {
            // Límites (todo ilimitado)
            maxMessages: -1,
            maxProducts: -1,
            maxClients: -1,
            maxAgents: -1,
            maxUsers: -1,
            maxWhatsAppNumbers: -1,
            maxCampaigns: -1,
            maxCalls: -1,

            // Todo incluido (menos la caja: es un producto aparte, plan Emprendedor)
            cajaInventario: false,
            ventaMostrador: true,
            cajaAvanzada: true,
            botVentas: true,
            catalogoProductos: true,
            pedidosWhatsApp: true,
            reportesBasicos: true,
            soporteEmail: true,
            analyticsBasico: true,
            analyticsAvanzado: true,
            automatizaciones: true,
            personalizacionCompleta: true,
            multiplesMetodosPago: true,
            soportePrioritario: true,
            apiAccess: true,
            campañasMasivas: true,
            domicilios: true,
            multiUsuario: true,
            multiSede: true,
            integraciones: true,
            ocrPagos: true,
            voiceBot: true,
            telegramBot: true,
            instagramBot: true,
        },
        automations: ['recordatorio_pago', 'stock_bajo', 'reengagement', 'reporte_semanal', 'campaña_masiva', 'ocr_pagos'],
        color: '#eab308',
        popular: false,
    },
};

const PLAN_ORDER = ['universitario', 'emprendedor', 'starter', 'professional', 'enterprise'];

// Cada plan tiene su gemelo en Efipay (Suscripciones → Planes, ambiente Producción, cobro mensual).
// `efipayPlanId` es el UUID de ese plan: con él se arma el enlace de pago y se reconoce el plan en el webhook.
// El precio de Efipay tiene que coincidir con `price` de arriba: quien cobra es Efipay.
function getPlanPorEfipayId(efipayPlanId) {
    if (!efipayPlanId) return null;
    const id = String(efipayPlanId).toLowerCase();
    const real = PLAN_ORDER.map((p) => PLANS[p]).find((p) => p.efipayPlanId && p.efipayPlanId.toLowerCase() === id);
    if (real) return real;
    // Plan barato creado en Efipay para probar el cobro de verdad: activa Emprendedor mientras la variable
    // EFIPAY_PLAN_PRUEBA tenga su UUID. Va en variable y no aquí: con el UUID cualquiera arma el enlace de pago.
    const prueba = String(process.env.EFIPAY_PLAN_PRUEBA || '').trim().toLowerCase();
    return id === prueba ? { ...PLANS.emprendedor, efipayPlanId: prueba, esPrueba: true } : null;
}

// Planes que exigen algo más que pagar (hoy: el correo de la universidad verificado).
function requiereCorreoUniversitario(planId) {
    return PLANS[planId]?.requiereCorreoUniversitario === true;
}

// Etiquetas en español para mostrarle al negocio qué gana si sube de plan.
// Única fuente de verdad para esto también — si se agrega una feature nueva
// arriba, se le pone su etiqueta acá y automáticamente aparece en las
// comparaciones de upgrade (GET /api/business/plan) sin tocar nada más.
// Solo se le pone etiqueta a lo que el sistema YA hace: lo que no la tiene no se anuncia en ninguna tarjeta.
// (multiSede, integraciones, apiAccess y multiUsuario existen como banderas, pero no están construidos.)
const FEATURE_LABELS = {
    // Features base (las tiene también Starter) — sin esto, getIncludedFeatureLabels('starter')
    // devolvía [] y la tarjeta "Inicial" de la grilla de comparación (GET /api/business/plan)
    // se mostraba vacía, sin ningún check ✓, mientras Professional/Enterprise sí listaban las suyas.
    botVentas: 'Bot de ventas por WhatsApp',
    catalogoProductos: 'Catálogo de productos',
    pedidosWhatsApp: 'Pedidos por WhatsApp',
    reportesBasicos: 'Reportes básicos',
    soporteEmail: 'Soporte por email',
    analyticsBasico: 'Analytics básico',
    analyticsAvanzado: 'Analytics avanzado',
    automatizaciones: 'Automatizaciones (recordatorios, reenganche, campañas)',
    personalizacionCompleta: 'Personalización completa del bot',
    multiplesMetodosPago: 'Múltiples métodos de pago',
    soportePrioritario: 'Soporte prioritario',
    ocrPagos: 'Verificación de pagos con OCR',
    campañasMasivas: 'Campañas masivas por WhatsApp',
    domicilios: 'Gestión de domicilios propios',
    voiceBot: 'Llamadas con IA (se configuran contigo)',
    telegramBot: 'Bot en Telegram',
    instagramBot: 'Bot en Instagram',
    cajaInventario: 'Caja: inventario, ventas y plata',
    ventaMostrador: 'Venta de mostrador (cobrar en el local con tu inventario)',
    cajaAvanzada: 'Caja avanzada: turnos con arqueo, gastos y cierres',
};

const LIMIT_LABELS = {
    maxMessages: 'Mensajes de IA al mes',
    maxClients: 'Clientes',
    maxProducts: 'Productos en catálogo',
    maxCampaigns: 'Campañas masivas al mes',
    maxCalls: 'Llamadas al mes',
    maxAgents: 'Agentes de IA activos',
};

function getIncludedFeatureLabels(planId) {
    const features = getPlanFeatures(planId);
    return Object.entries(FEATURE_LABELS)
        .filter(([key]) => features[key] === true)
        .map(([, label]) => label);
}

// Compara el plan actual contra el siguiente y arma, en español, qué
// features nuevas desbloquea y qué límites mejoran — para mostrarle al
// negocio "esto es lo que ganas" cuando está en un plan más bajo.
function getUpgradeBenefits(currentPlanId) {
    const next = getNextPlan(currentPlanId);
    if (!next) return null;

    const actuales = getPlanFeatures(currentPlanId);
    const nuevas = next.features;

    const nuevasFeatures = Object.entries(FEATURE_LABELS)
        .filter(([key]) => !actuales[key] && nuevas[key])
        .map(([, label]) => label);

    const limitesMejorados = Object.entries(LIMIT_LABELS)
        .map(([key, label]) => ({ key, label, actual: actuales[key], nuevo: nuevas[key] }))
        .filter(({ actual, nuevo }) => nuevo === -1 ? actual !== -1 : nuevo > actual);

    return {
        plan_id: next.id,
        nombre: next.nameEs,
        precio: next.price,
        nuevas_features: nuevasFeatures,
        limites_mejorados: limitesMejorados,
    };
}

function getPlan(planId) {
    return PLANS[planId] || PLANS.starter;
}

function getPlanPrice(planId) {
    return PLANS[planId]?.price || 0;
}

function getPlanFeatures(planId) {
    // Clon superficial a propósito: esto devolvía la misma referencia del
    // objeto compartido en PLANS, y quien la mutara sin clonar corrompía el
    // plan para todo el sistema (ver el bug de maxProducts=null del 16 sept,
    // corregido entonces solo en el punto de llamada de tenant.js). Clonar
    // acá, en la fuente, cierra la clase completa de bug de una vez.
    return { ...(PLANS[planId]?.features || PLANS.starter.features) };
}

function hasFeature(planId, feature) {
    const features = getPlanFeatures(planId);
    return features[feature] === true;
}

function checkLimit(planId, metric, currentUsage) {
    const features = getPlanFeatures(planId);
    const limit = features[metric];
    if (limit === -1) return { allowed: true, limit: -1, remaining: -1, usage: currentUsage, percentage: 0 };
    if (limit === undefined) return { allowed: false, limit: 0, remaining: 0, usage: currentUsage, percentage: 0 };
    return {
        allowed: currentUsage < limit,
        limit,
        remaining: Math.max(0, limit - currentUsage),
        usage: currentUsage,
        percentage: Math.round((currentUsage / limit) * 100),
    };
}

function getNextPlan(currentPlan) {
    const idx = PLAN_ORDER.indexOf(currentPlan);
    if (idx < PLAN_ORDER.length - 1) {
        return PLANS[PLAN_ORDER[idx + 1]];
    }
    return null;
}

function getPrevPlan(currentPlan) {
    const idx = PLAN_ORDER.indexOf(currentPlan);
    if (idx > 0) {
        return PLANS[PLAN_ORDER[idx - 1]];
    }
    return null;
}

function getAllPlans() {
    return PLAN_ORDER.map(id => PLANS[id]);
}

module.exports = {
    PLANS,
    PLAN_ORDER,
    FEATURE_LABELS,
    LIMIT_LABELS,
    getPlan,
    getPlanPorEfipayId,
    getPlanPrice,
    getPlanFeatures,
    hasFeature,
    checkLimit,
    getNextPlan,
    getPrevPlan,
    getAllPlans,
    getIncludedFeatureLabels,
    getUpgradeBenefits,
    requiereCorreoUniversitario,
};
