const test = require('node:test');
const assert = require('node:assert/strict');

process.env.EFIPAY_WEBHOOK_TOKEN = 'token-de-prueba';
delete process.env.EFIPAY_API_URL;

const db = require('../../db/config');
const billing = require('../../api/services/billing');
const { PLANS, PLAN_ORDER, getPlanPorEfipayId } = require('../../config/planConfig');
const s = require('../../api/services/efipaySuscripcion');

// ===== Planes de Efipay =====

test('cada plan tiene su plan de Efipay, con UUID distinto, y se reconoce al revés', () => {
    const ids = PLAN_ORDER.map((p) => PLANS[p].efipayPlanId);
    ids.forEach((id) => assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/));
    assert.equal(new Set(ids).size, PLAN_ORDER.length);
    for (const p of PLAN_ORDER) assert.equal(getPlanPorEfipayId(PLANS[p].efipayPlanId).id, p);
    assert.equal(getPlanPorEfipayId(PLANS.starter.efipayPlanId.toUpperCase()).id, 'starter');
    assert.equal(getPlanPorEfipayId('no-existe'), null);
    assert.equal(getPlanPorEfipayId(undefined), null);
});

test('el enlace de pago es el checkout alojado de Efipay del plan', () => {
    assert.equal(
        s.urlCheckout(PLANS.emprendedor),
        'https://sag.efipay.co/checkout/subscription-gateway/01a29003-a68d-7049-923c-78be06abd62a'
    );
});

// ===== Reconocer y leer los avisos =====

test('esEventoSuscripcion distingue los avisos de suscripción del pago único de antes', () => {
    assert.equal(s.esEventoSuscripcion({ meta: { event_type: 'subscription.renewed' }, subscription: { id: 'x' } }), true);
    assert.equal(s.esEventoSuscripcion({ transaction: { status: 'Aprobada' }, checkout: {} }), false);
    assert.equal(s.esEventoSuscripcion({ meta: { event_type: 'subscription.renewed' } }), false);
    assert.equal(s.esEventoSuscripcion(null), false);
});

test('claveDeEvento usa status.key y cae al tipo del evento', () => {
    assert.equal(s.claveDeEvento({ status: { key: 'renew' }, meta: { event_type: 'subscription.created' } }), 'renew');
    assert.equal(s.claveDeEvento({ meta: { event_type: 'subscription.payment_retry' } }), 'retry');
    assert.equal(s.claveDeEvento({ meta: { event_type: 'subscription.invitation_accepted' } }), 'renewed');
    assert.equal(s.claveDeEvento({}), null);
});

test('pagoAprobado solo acepta transacciones aprobadas', () => {
    assert.equal(s.pagoAprobado({ transaction: { status_key: 'approved' } }), true);
    assert.equal(s.pagoAprobado({ transaction: { status: 'Aprobada' } }), true);
    assert.equal(s.pagoAprobado({ transaction: { status_key: 'rejected', status: 'Rechazada' } }), false);
    assert.equal(s.pagoAprobado({}), false);
});

test('finDeCiclo da el cobro de la próxima renovación más el margen, y sin él, el día de ends_at a las 19:00 más el margen', () => {
    const conProximo = { next_charge: { charge_scheduled_at: '2026-10-07T19:00:00-05:00' } };
    assert.equal(s.finDeCiclo(conProximo).toISOString(), '2026-10-08T06:00:00.000Z'); // 19:00 COL + 6 h
    const soloFin = { ends_at: '2026-10-07 00:00:00', ends_at_iso: '2026-10-07T00:00:00-05:00' };
    assert.equal(s.finDeCiclo(soloFin).toISOString(), '2026-10-08T06:00:00.000Z');
    assert.equal(s.finDeCiclo({ ends_at: '2026-10-07 00:00:00' }).toISOString(), '2026-10-08T06:00:00.000Z');
    assert.equal(s.finDeCiclo({}), null);
});

test('referenciaDeCiclo es una por suscripción y ciclo', () => {
    const a = { id: 'u1', ends_at: '2026-10-07 00:00:00' };
    const b = { id: 'u1', ends_at: '2026-11-07 00:00:00' };
    assert.equal(s.referenciaDeCiclo(a, {}), 'sub:u1:2026-10-07');
    assert.notEqual(s.referenciaDeCiclo(a, {}), s.referenciaDeCiclo(b, {}));
});

// ===== Flujo del webhook con una base de datos en memoria =====

function baseFalsa({ negocios = [], enlaces = [], intentos = [] } = {}) {
    const estado = { eventos: new Map(), enlaces: new Map(enlaces.map((e) => [e.efipay_sub_id, { ...e }])), llamadas: [], facturas: new Set() };
    const original = db.execute;
    db.execute = async (sql, params = []) => {
        estado.llamadas.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
        if (sql.includes('SELECT resultado FROM eventos_efipay')) {
            const e = estado.eventos.get(params[0]);
            return [e ? [e] : []];
        }
        if (sql.includes('INSERT INTO eventos_efipay')) {
            estado.eventos.set(params[0], { resultado: params[4], negocio_id: params[3] });
            return [{ affectedRows: 1 }];
        }
        if (sql.includes('SELECT negocio_id, estado FROM suscripciones_efipay')) {
            const e = estado.enlaces.get(params[0]);
            return [e ? [e] : []];
        }
        if (sql.includes('FROM negocios WHERE LOWER(email_dueno)')) {
            return [negocios.filter((n) => params.includes(n.email.toLowerCase())).map((n) => ({ id: n.id }))];
        }
        if (sql.includes('FROM pagos_efipay') && sql.includes('SELECT DISTINCT')) return [intentos.map((id) => ({ negocio_id: id }))];
        if (sql.includes('SELECT efipay_sub_id FROM suscripciones_efipay')) {
            return [[...estado.enlaces.values()].filter((e) => e.negocio_id === params[0] && e.efipay_sub_id !== params[1] && e.estado === 'activa')];
        }
        if (sql.includes('INSERT INTO suscripciones_efipay')) {
            estado.enlaces.set(params[0], { efipay_sub_id: params[0], negocio_id: params[1], estado: 'activa', plan: params[2] });
            return [{ affectedRows: 1 }];
        }
        if (sql.includes("UPDATE suscripciones_efipay SET estado = 'reemplazada'")) {
            estado.enlaces.get(params[0]).estado = 'reemplazada';
            return [{ affectedRows: 1 }];
        }
        if (sql.includes('SELECT id FROM invoices')) return [estado.facturas.has(params[1]) ? [{ id: 1 }] : []];
        return [{ affectedRows: 1 }];
    };
    return { estado, restaurar: () => { db.execute = original; } };
}

const SUB = (extra = {}) => ({
    id: 'sub-1',
    ends_at: '2026-10-07 00:00:00',
    ends_at_iso: '2026-10-07T00:00:00-05:00',
    plan: { id: PLANS.emprendedor.efipayPlanId },
    subscriber: { email: 'Ana@Correo.com' },
    ...extra,
});
const EVENTO = (clave, sub = SUB(), extra = {}) => ({
    meta: { event_id: `ev-${clave}-${Math.random()}`, event_type: `subscription.${clave}` },
    subscription: sub,
    status: { key: clave },
    ...extra,
});
const COBRO_OK = { transaction: { transaction_id: 90210, status_key: 'approved' } };

test('un primer cobro aprobado enlaza la suscripción por correo y activa el plan hasta el fin del ciclo', async () => {
    const { estado, restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }] });
    const original = billing.activarPlan;
    const activaciones = [];
    billing.activarPlan = async (...args) => { activaciones.push(args); return {}; };
    try {
        const r = await s.procesarEvento(EVENTO('new', SUB(), COBRO_OK));
        assert.equal(r.resultado, 'activado');
        assert.equal(activaciones.length, 1);
        const [negocioId, plan, opciones] = activaciones[0];
        assert.equal(negocioId, 7);
        assert.equal(plan, 'emprendedor');
        assert.equal(opciones.metodo, 'efipay');
        assert.equal(opciones.referenciaPago, 'sub:sub-1:2026-10-07');
        assert.equal(opciones.fin.toISOString(), '2026-10-08T06:00:00.000Z');
        assert.equal(estado.enlaces.get('sub-1').negocio_id, 7);
    } finally { billing.activarPlan = original; restaurar(); }
});

test('el mismo aviso repetido por Efipay no activa el plan dos veces', async () => {
    const { restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }] });
    const original = billing.activarPlan;
    let n = 0;
    billing.activarPlan = async () => { n += 1; return {}; };
    try {
        const evento = EVENTO('new', SUB(), COBRO_OK);
        assert.equal((await s.procesarEvento(evento)).resultado, 'activado');
        assert.equal((await s.procesarEvento(evento)).duplicado, true);
        assert.equal(n, 1);
    } finally { billing.activarPlan = original; restaurar(); }
});

test('una renovación de una suscripción ya enlazada extiende el plan', async () => {
    const { restaurar } = baseFalsa({ enlaces: [{ efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'activa' }] });
    const original = billing.activarPlan;
    const activaciones = [];
    billing.activarPlan = async (...args) => { activaciones.push(args); return {}; };
    try {
        // Sin correo que coincida: lo que manda es el enlace ya guardado.
        const sub = SUB({ ends_at: '2026-11-07 00:00:00', ends_at_iso: '2026-11-07T00:00:00-05:00', subscriber: { email: 'otro@correo.com' } });
        const r = await s.procesarEvento(EVENTO('renew', sub, COBRO_OK));
        assert.equal(r.resultado, 'activado');
        assert.equal(activaciones[0][0], 7);
        assert.equal(activaciones[0][2].referenciaPago, 'sub:sub-1:2026-11-07');
    } finally { billing.activarPlan = original; restaurar(); }
});

test('un cobro rechazado no activa nada', async () => {
    const { restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }] });
    const original = billing.activarPlan;
    let n = 0;
    billing.activarPlan = async () => { n += 1; return {}; };
    try {
        const r = await s.procesarEvento(EVENTO('new', SUB(), { transaction: { status_key: 'rejected' } }));
        assert.equal(r.resultado, 'sin_cobro');
        assert.equal(n, 0);
    } finally { billing.activarPlan = original; restaurar(); }
});

test('sin correo ni intento que coincidan, el aviso se guarda sin tocar ningún negocio', async () => {
    const { estado, restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }] });
    const original = billing.activarPlan;
    let n = 0;
    billing.activarPlan = async () => { n += 1; return {}; };
    try {
        const r = await s.procesarEvento(EVENTO('new', SUB({ subscriber: { email: 'desconocido@correo.com' } }), COBRO_OK));
        assert.equal(r.ignorado, 'sin negocio');
        assert.equal(n, 0);
        assert.ok([...estado.eventos.values()].some((e) => e.resultado === 'sin_negocio'));
    } finally { billing.activarPlan = original; restaurar(); }
});

test('si el correo no coincide pero un solo negocio pidió ese plan hace poco, es ese', async () => {
    const { restaurar } = baseFalsa({ negocios: [], intentos: [9] });
    const original = billing.activarPlan;
    const activaciones = [];
    billing.activarPlan = async (...args) => { activaciones.push(args); return {}; };
    try {
        const r = await s.procesarEvento(EVENTO('new', SUB({ subscriber: { email: 'otro@correo.com' } }), COBRO_OK));
        assert.equal(r.resultado, 'activado');
        assert.equal(activaciones[0][0], 9);
    } finally { billing.activarPlan = original; restaurar(); }
});

test('un plan de Efipay que no conocemos se guarda y no activa nada', async () => {
    const { estado, restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }] });
    try {
        const r = await s.procesarEvento(EVENTO('new', SUB({ plan: { id: 'uuid-de-otro-plan' } }), COBRO_OK));
        assert.equal(r.ignorado, 'plan desconocido');
        assert.ok([...estado.eventos.values()].some((e) => e.resultado === 'plan_desconocido'));
    } finally { restaurar(); }
});

test('el corte (finished) deja el negocio sin renovación y sin acceso desde ya', async () => {
    const { estado, restaurar } = baseFalsa({ enlaces: [{ efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'activa' }] });
    try {
        const r = await s.procesarEvento(EVENTO('finished'));
        assert.equal(r.resultado, 'cortado');
        const corte = estado.llamadas.find((c) => c.sql.startsWith('UPDATE negocios SET suscripcion_activa = 0, suscripcion_fin = LEAST'));
        assert.ok(corte, 'debe cortar el acceso del negocio');
        assert.deepEqual(corte.params, [7]);
    } finally { restaurar(); }
});

test('los avisos de una suscripción reemplazada (subió de plan) no tocan el plan nuevo', async () => {
    const { estado, restaurar } = baseFalsa({ enlaces: [{ efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'reemplazada' }] });
    try {
        for (const clave of ['canceled', 'ended', 'finished']) {
            const r = await s.procesarEvento(EVENTO(clave));
            assert.equal(r.resultado, 'sub_reemplazada');
        }
        assert.equal(estado.llamadas.some((c) => c.sql.startsWith('UPDATE negocios')), false);
    } finally { restaurar(); }
});

test('un aviso suelto de una suscripción que nunca vimos no enlaza ni corta nada', async () => {
    const { estado, restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }] });
    try {
        const r = await s.procesarEvento(EVENTO('ended'));
        assert.equal(r.ignorado, 'suscripción sin enlazar');
        assert.equal(estado.llamadas.some((c) => c.sql.startsWith('UPDATE negocios')), false);
        assert.equal(estado.enlaces.size, 0);
    } finally { restaurar(); }
});

test('el cambio de plan solo se anota: el plan del negocio cambia en la próxima renovación', async () => {
    const { estado, restaurar } = baseFalsa({ enlaces: [{ efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'activa' }] });
    try {
        const r = await s.procesarEvento(EVENTO('plan_changed'));
        assert.equal(r.resultado, 'plan_registrado');
        assert.equal(estado.llamadas.some((c) => c.sql.startsWith('UPDATE negocios')), false);
    } finally { restaurar(); }
});

test('un cobro fallido (retry) deja el acceso durante la gracia y avisa al dueño', async () => {
    const { restaurar } = baseFalsa({ enlaces: [{ efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'activa' }] });
    const avisados = [];
    const original = s.avisos.cobroFallido;
    s.avisos.cobroFallido = async (negocioId, graciaHasta) => { avisados.push([negocioId, graciaHasta.toISOString()]); };
    try {
        const r = await s.procesarEvento(EVENTO('retry', SUB({ grace_ends_at: '2099-01-10 00:00:00' })));
        assert.equal(r.resultado, 'en_gracia');
        assert.equal(avisados.length, 1);
        assert.equal(avisados[0][0], 7);
        assert.ok(avisados[0][1].startsWith('2099-01-10'));
    } finally { s.avisos.cobroFallido = original; restaurar(); }
});

test('si el aviso de cobro fallido falla, el evento se procesa igual (Efipay no lo reenvía)', async () => {
    const { restaurar } = baseFalsa({ enlaces: [{ efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'activa' }] });
    const original = s.avisos.cobroFallido;
    s.avisos.cobroFallido = async () => { throw new Error('SMTP caído'); };
    const prev = console.error; console.error = () => {};
    try {
        const r = await s.procesarEvento(EVENTO('retry', SUB({ grace_ends_at: '2099-01-10 00:00:00' })));
        assert.equal(r.resultado, 'en_gracia');
    } finally { console.error = prev; s.avisos.cobroFallido = original; restaurar(); }
});

// ---- Asignar a mano una suscripción que quedó «sin_negocio» ----
function conAsignacion({ pendientes, enlazadoA = null, negocioExiste = true }) {
    const { estado, restaurar } = baseFalsa({});
    const delegado = db.execute;
    db.execute = async (sql, params = []) => {
        if (sql.includes('FROM negocios WHERE id = ? AND rol')) return [negocioExiste ? [{ id: params[0] }] : []];
        if (sql.includes('SELECT cuerpo FROM eventos_efipay')) return [pendientes.map((cuerpo) => ({ cuerpo }))];
        if (sql.includes('SELECT negocio_id FROM suscripciones_efipay WHERE efipay_sub_id = ?')) return [enlazadoA ? [{ negocio_id: enlazadoA }] : []];
        return delegado(sql, params);
    };
    return { estado, restaurar };
}

test('asignarSuscripcion enlaza la suscripción al negocio elegido y reprocesa sus avisos', async () => {
    const { estado, restaurar } = conAsignacion({ pendientes: [JSON.stringify(EVENTO('new', SUB(), COBRO_OK))] });
    const original = billing.activarPlan;
    const activaciones = [];
    billing.activarPlan = async (...args) => { activaciones.push(args); return {}; };
    try {
        const r = await s.asignarSuscripcion('sub-1', 7);
        assert.equal(r.reprocesados, 1);
        assert.equal(estado.enlaces.get('sub-1').negocio_id, 7);
        assert.equal(activaciones.length, 1);
        assert.equal(activaciones[0][0], 7);
        assert.equal(activaciones[0][1], 'emprendedor');
    } finally { billing.activarPlan = original; restaurar(); }
});

test('asignarSuscripcion rechaza datos incompletos, negocio inexistente, suscripción ya enlazada a otro y avisos vacíos', async () => {
    const casos = [
        { args: ['', 7], opts: { pendientes: [] }, status: 400 },
        { args: ['sub-1', 0], opts: { pendientes: [] }, status: 400 },
        { args: ['sub-1', 7], opts: { pendientes: [], negocioExiste: false }, status: 404 },
        { args: ['sub-1', 7], opts: { pendientes: [] }, status: 404 },
        { args: ['sub-1', 7], opts: { pendientes: [JSON.stringify(EVENTO('new', SUB(), COBRO_OK))], enlazadoA: 9 }, status: 409 },
        { args: ['sub-1', 7], opts: { pendientes: ['{"cortado":'] }, status: 422 },
    ];
    for (const c of casos) {
        const { restaurar } = conAsignacion(c.opts);
        try {
            await assert.rejects(() => s.asignarSuscripcion(...c.args), (e) => e.status === c.status, JSON.stringify(c.args) + ' ' + c.status);
        } finally { restaurar(); }
    }
});

// ---- Revisión automática contra Efipay (respaldo del webhook) ----
const axios = require('axios');

const DE_EFIPAY = (extra = {}) => ({
    id: 'sub-1', status: 'activa', subscription_plan_id: PLANS.emprendedor.efipayPlanId,
    ends_at: '2099-10-07 00:00:00', ends_at_iso: '2099-10-07T00:00:00-05:00',
    subscriber: { email: 'Ana@Correo.com' }, ...extra,
});

async function conEfipay({ lista, cobros = [{ approved: 1 }], negocios = [{ id: 7, email: 'ana@correo.com' }], facturadas = [] }, probar) {
    const { estado, restaurar } = baseFalsa({ negocios });
    const delegado = db.execute;
    db.execute = async (sql, params = []) => {
        if (sql.includes('SELECT id FROM invoices WHERE stripe_payment_intent')) return [facturadas.includes(params[0]) ? [{ id: 1 }] : []];
        if (sql.includes('SELECT email_dueno FROM negocios')) return [[{ email_dueno: negocios[0].email }]];
        if (sql.includes("resultado = 'sin_negocio' LIMIT 1")) return [[]];
        return delegado(sql, params);
    };
    const get = axios.get;
    axios.get = async (url) => {
        if (url.endsWith('/transaction-history')) return { data: { data: cobros } };
        if (url.endsWith('/invoices')) return { data: { data: [] } };
        const uno = lista.find((x) => url.endsWith(`/subscriptions/subscription/${x.id}`));
        if (uno) return { data: { data: uno.detalle || uno } };
        return { data: { data: lista } };
    };
    const activar = billing.activarPlan;
    const activaciones = [];
    billing.activarPlan = async (...args) => { activaciones.push(args); return {}; };
    try {
        await probar({ estado, activaciones });
    } finally { billing.activarPlan = activar; axios.get = get; restaurar(); }
}

test('sin webhook, la revisión automática activa un pago aprobado', async () => {
    await conEfipay({ lista: [DE_EFIPAY()] }, async ({ activaciones }) => {
        assert.deepEqual(await s.conciliarSuscripciones(), { revisadas: 1, activadas: 1 });
        assert.equal(activaciones[0][0], 7);
        assert.equal(activaciones[0][2].referenciaPago, 'sub:sub-1:2099-10-07');
    });
});

test('la revisión automática no activa un cobro que sigue pendiente', async () => {
    await conEfipay({ lista: [DE_EFIPAY()], cobros: [{ approved: 0, transaction: { status: 'Pendiente' } }] }, async ({ activaciones }) => {
        assert.equal((await s.conciliarSuscripciones()).activadas, 0);
        assert.equal(activaciones.length, 0);
    });
});

test('la revisión automática no repite un ciclo ya facturado ni revive una cancelada', async () => {
    const lista = [DE_EFIPAY(), DE_EFIPAY({ id: 'sub-2', cancel_at_period_end: true })];
    await conEfipay({ lista, facturadas: ['sub:sub-1:2099-10-07'] }, async ({ activaciones }) => {
        assert.equal((await s.conciliarSuscripciones()).activadas, 0);
        assert.equal(activaciones.length, 0);
    });
});

test('en una renovación sin webhook, el cobro del mes pasado no paga el mes nuevo', async () => {
    const cobro = (fecha) => [{ approved: 1, transaction: { status: 'Aprobada', approved_at: fecha } }];
    for (const [fecha, activadas] of [['2099-08-07 19:00:00', 0], ['2099-09-07 19:00:00', 1]]) {
        await conEfipay({ lista: [DE_EFIPAY()], cobros: cobro(fecha) }, async ({ estado }) => {
            estado.enlaces.set('sub-1', { efipay_sub_id: 'sub-1', negocio_id: 7, estado: 'activa' });
            assert.equal((await s.conciliarSuscripciones()).activadas, activadas, fecha);
        });
    }
});

test('con dos suscripciones activas del mismo correo solo se aplica la más nueva y se avisa, sin cancelar nada', async () => {
    const nueva = DE_EFIPAY({ id: 'sub-nueva', subscription_plan_id: PLANS.starter.efipayPlanId });
    const vieja = DE_EFIPAY({ id: 'sub-vieja' });
    const avisadas = [];
    const original = s.avisos.suscripcionRepetida;
    s.avisos.suscripcionRepetida = async (sub) => { avisadas.push(sub.id); };
    try {
        await conEfipay({ lista: [nueva, vieja] }, async ({ activaciones, estado }) => {
            assert.equal((await s.conciliarSuscripciones()).activadas, 1);
            assert.equal(activaciones[0][1], 'starter');
            assert.equal(estado.enlaces.has('sub-vieja'), false);
            assert.deepEqual(avisadas, ['sub-vieja']);
        });
    } finally { s.avisos.suscripcionRepetida = original; }
});

test('verificar solo acepta el correo exacto, no uno que lo contenga', async () => {
    const lista = [DE_EFIPAY({ subscriber: { email: 'juliana@correo.com' } })];
    await conEfipay({ lista }, async ({ activaciones }) => {
        assert.deepEqual(await s.verificarSuscripciones(7), { revisados: 0, aprobados: 0 });
        assert.equal(activaciones.length, 0);
    });
});

// ===== Plan de prueba =====

async function conPlanPrueba(probar) {
    process.env.EFIPAY_PLAN_PRUEBA = ' PLAN-PRUEBA ';
    try { await probar(); } finally { delete process.env.EFIPAY_PLAN_PRUEBA; }
}
const DE_PRUEBA = { plan: { id: 'plan-prueba' } };

test('el plan de prueba solo existe mientras esté la variable, y no pisa a los planes reales', async () => {
    assert.equal(getPlanPorEfipayId('plan-prueba'), null);
    await conPlanPrueba(() => {
        assert.equal(getPlanPorEfipayId('plan-prueba').id, 'emprendedor');
        assert.equal(getPlanPorEfipayId(PLANS.starter.efipayPlanId).id, 'starter');
        assert.equal(getPlanPorEfipayId('otro'), null);
    });
});

test('el plan de prueba activa por correo y nunca adivina a quién pertenece', async () => {
    for (const [correo, activaciones] of [['ana@correo.com', 1], ['otra@correo.com', 0]]) {
        await conPlanPrueba(async () => {
            const { restaurar } = baseFalsa({ negocios: [{ id: 7, email: 'ana@correo.com' }], intentos: [9] });
            const original = billing.activarPlan;
            const hechas = [];
            billing.activarPlan = async (...args) => { hechas.push(args); return {}; };
            const avisar = s.avisos.pagoSinNegocio;
            s.avisos.pagoSinNegocio = async () => {};
            try {
                await s.procesarEvento(EVENTO('new', SUB({ ...DE_PRUEBA, subscriber: { email: correo } }), COBRO_OK));
                assert.equal(hechas.length, activaciones, correo);
                if (activaciones) assert.deepEqual(hechas[0].slice(0, 2), [7, 'emprendedor']);
            } finally { s.avisos.pagoSinNegocio = avisar; billing.activarPlan = original; restaurar(); }
        });
    }
});

test('sin webhook, la revisión automática también activa el plan de prueba', async () => {
    await conPlanPrueba(async () => {
        await conEfipay({ lista: [DE_EFIPAY({ subscription_plan_id: 'plan-prueba' })] }, async ({ activaciones }) => {
            assert.equal((await s.conciliarSuscripciones()).activadas, 1);
            assert.equal(activaciones[0][1], 'emprendedor');
        });
    });
});

// ===== Gmail con puntos: el registro los guarda sin puntos y Efipay no =====

test('un pago de Gmail escrito con puntos se reconoce por webhook, revisión automática y "Revisar ahora"', async () => {
    const negocios = [{ id: 7, email: 'anaruiz@gmail.com' }];
    const lista = [DE_EFIPAY({ subscriber: { email: 'Ana.Ruiz+noma@gmail.com' } })];
    for (const revisar of [() => s.conciliarSuscripciones(), () => s.verificarSuscripciones(7)]) {
        await conEfipay({ lista, negocios }, async ({ activaciones }) => {
            await revisar();
            assert.equal(activaciones.length, 1);
            assert.equal(activaciones[0][0], 7);
        });
    }
    const { restaurar } = baseFalsa({ negocios });
    const original = billing.activarPlan;
    const hechas = [];
    billing.activarPlan = async (...args) => { hechas.push(args); return {}; };
    try {
        await s.procesarEvento(EVENTO('new', SUB({ subscriber: { email: 'ana.ruiz@gmail.com' } }), COBRO_OK));
        assert.equal(hechas[0]?.[0], 7);
    } finally { billing.activarPlan = original; restaurar(); }
});

test('si la lista de Efipay viene incompleta, se completa con el detalle y se activa igual', async () => {
    const lista = [{ id: 'sub-1', status: 'activa', detalle: DE_EFIPAY({ subscription_plan_id: undefined, plan: { id: PLANS.emprendedor.efipayPlanId } }) }];
    await conEfipay({ lista }, async ({ activaciones }) => {
        assert.deepEqual(await s.conciliarSuscripciones(), { revisadas: 1, activadas: 1 });
        assert.equal(activaciones[0][1], 'emprendedor');
    });
});
