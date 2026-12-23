// Lo que el administrador hace sobre una cuenta y cómo se lee su estado en las pantallas de admin.
// Una sola definición de "en prueba / pagando / vencida" (la de billing.calcularEstado): antes cada pantalla la
// calculaba a su manera y las cuentas en prueba salían como "Plan" o "Pagando".

const db = require('../../db/config');
const { PLANS, PLAN_ORDER, getPlan } = require('../../config/planConfig');
const billing = require('./billing');
const efipaySuscripcion = require('./efipaySuscripcion');
const { esAdmin } = require('./suspension');

// Las mismas reglas en SQL, para filtrar y contar. Ninguna puede dar NULL (así `NOT (...)` es fiable).
const SQL_TRIAL = '(n.trial_hasta IS NOT NULL AND n.trial_hasta > NOW() AND n.suscripcion_inicio IS NULL)';
const SQL_ACTIVA = `(NOT ${SQL_TRIAL} AND COALESCE(n.suscripcion_activa, 0) = 1 AND (n.suscripcion_fin IS NULL OR n.suscripcion_fin > NOW()))`;
const SQL_CANCELADA = `(NOT ${SQL_TRIAL} AND COALESCE(n.suscripcion_activa, 0) = 0 AND n.suscripcion_fin IS NOT NULL AND n.suscripcion_fin > NOW())`;
const SQL_CON_ACCESO = `(${SQL_TRIAL} OR ${SQL_ACTIVA} OR ${SQL_CANCELADA})`;
const SQL = {
    trial: SQL_TRIAL,
    activa: SQL_ACTIVA,
    conAcceso: SQL_CON_ACCESO,
    vencida: `(NOT ${SQL_CON_ACCESO})`,
    // Pagando de verdad: ciclo vigente que nació de un cobro (las cortesías y demos no tienen suscripcion_inicio).
    pagando: `(${SQL_ACTIVA} AND n.suscripcion_inicio IS NOT NULL)`,
};

/** Estado de una fila de `negocios` tal como lo muestra el admin. */
function estadoDe(n, ahora = new Date()) {
    const { estado, en_trial, acceso_hasta } = billing.calcularEstado(n, ahora);
    const suspendida = !!n.suspendido;
    return {
        estado: suspendida ? 'suspendida' : estado,
        es_trial: !suspendida && en_trial,
        pagando: !suspendida && estado === 'activa' && !!n.suscripcion_inicio,
        acceso_hasta: acceso_hasta || null,
    };
}

/** Enlace de pago de Efipay del plan de una cuenta vencida, para mandárselo; null en las demás y en las de administrador. */
function linkDePago(n, ahora = new Date()) {
    const plan = PLANS[n.plan];
    if (esAdmin(n.rol) || !plan?.efipayPlanId || estadoDe(n, ahora).estado !== 'vencida') return null;
    return efipaySuscripcion.urlCheckout(plan);
}

const fallo = (status, mensaje) => Object.assign(new Error(mensaje), { status });

// El admin puede tocar las cuentas de negocio y la suya propia (su negocio vive en esa misma cuenta),
// nunca la de otro administrador.
async function cargar(id, adminId) {
    const [filas] = await db.execute(
        `SELECT id, plan, rol, suspendido, suscripcion_activa, suscripcion_inicio, suscripcion_fin, trial_hasta
         FROM negocios WHERE id = ? AND (rol IS NULL OR rol = 'negocio' OR id = ?)`,
        [id, adminId]
    );
    if (!filas[0]) throw fallo(404, 'No encontramos esa cuenta (o es de otro administrador)');
    return filas[0];
}

/** Cambia el plan y devuelve el estado en que queda la cuenta y los avisos que el admin debe ver. */
async function cambiarPlan(id, plan, adminId) {
    if (!PLAN_ORDER.includes(plan)) throw fallo(400, `Plan no válido. Usa: ${PLAN_ORDER.join(', ')}`);
    const n = await cargar(id, adminId);
    const sub = await efipaySuscripcion.subActiva(n.id);

    await db.execute('UPDATE negocios SET plan = ?, plan_pendiente = NULL WHERE id = ?', [plan, n.id]);

    let { estado } = billing.calcularEstado(n);
    const propia = Number(n.id) === Number(adminId);
    // El dueño de la plataforma no se cobra a sí mismo: si su cuenta no tiene un ciclo pagado, queda activa sin
    // vencimiento. Sin esto el plan cambiaba pero seguía bloqueado por la prueba vencida.
    if (propia && !sub && !(n.suscripcion_inicio && estado === 'activa')) {
        await db.execute(
            'UPDATE negocios SET suscripcion_activa = 1, suscripcion_inicio = NULL, suscripcion_fin = NULL, trial_hasta = NULL WHERE id = ?',
            [n.id]
        );
        estado = 'activa';
    }

    const avisos = [];
    if (n.suspendido) avisos.push('La cuenta está suspendida: reactívala para que pueda usarlo.');
    if (estado === 'vencida' || estado === 'inactiva') {
        avisos.push('La cuenta está vencida y todavía no tiene acceso: para dárselo usa «Regalar un mes» en el detalle del negocio.');
    }
    if (sub) {
        avisos.push(`Tiene cobro automático en Efipay con el plan ${getPlan(sub.plan).nameEs}: en la próxima renovación volverá a ese plan. Lo que paga se cambia desde «Mi plan».`);
    }
    return { plan, estado, propia, avisos };
}

/** Cancela la renovación. Primero en la pasarela: marcarla aquí sin avisar allá dejaría cobrando cada mes. */
async function cancelarSuscripcion(id, adminId) {
    const n = await cargar(id, adminId);
    if (billing.calcularEstado(n).estado !== 'activa') throw fallo(409, 'Esta cuenta no tiene una suscripción activa que cancelar');
    try {
        await efipaySuscripcion.cancelarAlFinal(n.id);
        await billing.stripeCancelarAlFinal(n.id, true);
    } catch (e) {
        console.error(`[Admin] La pasarela no canceló la suscripción del negocio ${n.id}:`, e.message);
        throw fallo(502, 'No pudimos avisar a la pasarela de pagos, así que no se canceló (seguiría cobrando). Intenta de nuevo.');
    }
    // Con un ciclo pagado conserva el acceso hasta que termine; sin fecha de fin (cortesías) se corta ya.
    await db.execute(
        'UPDATE negocios SET suscripcion_activa = 0, plan_pendiente = NULL, suscripcion_fin = COALESCE(suscripcion_fin, NOW()) WHERE id = ?',
        [n.id]
    );
    await db.execute("UPDATE suscripciones SET estado = 'cancelada' WHERE negocio_id = ? AND estado = 'activa'", [n.id])
        .catch((e) => console.error('[Admin] No se pudo marcar la suscripción como cancelada:', e.code || e.message));
    return { acceso_hasta: n.suscripcion_fin || null };
}

/** Suspende o reactiva. Las cuentas de administrador no se suspenden (tampoco la propia). */
async function cambiarSuspension(id, suspender, razon) {
    const [r] = await db.execute(
        "UPDATE negocios SET suspendido = ?, suspendido_razon = ?, suspended_at = ? WHERE id = ? AND (rol IS NULL OR rol = 'negocio')",
        [suspender ? 1 : 0, suspender ? String(razon || '').slice(0, 255) || null : null, suspender ? new Date() : null, id]
    );
    if (!r.affectedRows) throw fallo(409, 'No se puede suspender una cuenta de administrador, y tampoco la tuya');
}

module.exports = { SQL, estadoDe, linkDePago, cambiarPlan, cancelarSuscripcion, cambiarSuspension };
