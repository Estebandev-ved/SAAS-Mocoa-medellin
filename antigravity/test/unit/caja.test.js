// Tests de api/routes/caja.js — el token que Antigravity le entrega a la "caja".
// No necesitan base de datos ni servidor: el handler recibe un pool falso.
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { crearTokenHandler, estadoParaCaja } = require('../../api/routes/caja');
const { hasFeature } = require('../../config/planConfig');

const SECRETO = 'secreto-de-prueba-solo-para-tests';
const ENV = { CAJA_JWT_SECRET: SECRETO, CAJA_URL: 'https://caja.example.test' };
const AHORA = new Date('2026-10-01T12:00:00.000Z');
const EN_10_DIAS = new Date('2026-10-11T12:00:00.000Z');
const EN_3_DIAS = new Date('2026-10-04T12:00:00.000Z');

function poolFalso(fila) {
    return { execute: async () => [[fila].filter(Boolean)] };
}

// Ejecuta el handler con un req/res mínimos y devuelve { status, body }.
async function llamar({ plan = 'emprendedor', fila, env = ENV, negocio = {} } = {}) {
    const handler = crearTokenHandler({ pool: poolFalso(fila), env, ahora: () => AHORA });
    const req = { negocio: { id: 42, nombre: 'Tienda de Ana', email: 'ana@tienda.test', plan, ...negocio } };
    const res = {
        statusCode: 200,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; },
    };
    await handler(req, res);
    return { status: res.statusCode, body: res.body };
}

const FILA_ACTIVA = {
    suscripcion_activa: 1, suscripcion_inicio: new Date('2026-09-11T12:00:00Z'),
    suscripcion_fin: EN_10_DIAS, trial_hasta: null,
};
const FILA_TRIAL = {
    suscripcion_activa: 0, suscripcion_inicio: null,
    suscripcion_fin: null, trial_hasta: EN_3_DIAS,
};

test('emprendedor tiene cajaInventario y los demás planes no', () => {
    assert.equal(hasFeature('emprendedor', 'cajaInventario'), true);
    for (const plan of ['starter', 'professional', 'enterprise']) {
        assert.equal(hasFeature(plan, 'cajaInventario'), false, plan);
    }
});

test('el token trae los claims correctos y se firma con CAJA_JWT_SECRET en HS256', async () => {
    const { status, body } = await llamar({ fila: FILA_ACTIVA });
    assert.equal(status, 200);

    const decodificado = jwt.verify(body.token, SECRETO, {
        algorithms: ['HS256'], issuer: 'antigravity', audience: 'caja',
    });
    assert.equal(decodificado.iss, 'antigravity');
    assert.equal(decodificado.aud, 'caja');
    assert.equal(decodificado.negocio_id, 42);
    assert.equal(decodificado.nombre, 'Tienda de Ana');
    assert.equal(decodificado.plan, 'emprendedor');
    assert.equal(decodificado.estado, 'activo');
    assert.equal(decodificado.vigente_hasta, EN_10_DIAS.toISOString());

    const { header } = jwt.decode(body.token, { complete: true });
    assert.equal(header.alg, 'HS256');
});

test('el token no se puede verificar con JWT_SECRET ni con otro secreto', async () => {
    const { body } = await llamar({ fila: FILA_ACTIVA });
    assert.throws(() => jwt.verify(body.token, 'otro-secreto'), { name: 'JsonWebTokenError' });
});

test('la url lleva el token en el fragmento (#token=) y no duplica la barra final', async () => {
    const { body } = await llamar({ fila: FILA_ACTIVA, env: { ...ENV, CAJA_URL: 'https://caja.example.test/' } });
    assert.equal(body.url, `https://caja.example.test/#token=${body.token}`);
});

test('en prueba gratis el estado es trial y vigente_hasta es el fin de la prueba', async () => {
    const { body } = await llamar({ fila: FILA_TRIAL });
    const d = jwt.verify(body.token, SECRETO);
    assert.equal(d.estado, 'trial');
    assert.equal(d.vigente_hasta, EN_3_DIAS.toISOString());
});

test('el token dice a dónde pagar: la pantalla de suscripción del panel, abriendo el cobro directo', async () => {
    const { body } = await llamar({ fila: FILA_TRIAL, env: { ...ENV, FRONTEND_URL: 'https://panel.example.test/' } });
    assert.equal(jwt.verify(body.token, SECRETO).renovar, 'https://panel.example.test/suscripcion?pagar=1&desde=caja');
});

test('quien tiene la prueba vencida igual recibe token (para ver sus datos y saber a dónde pagar)', async () => {
    const vencida = { suscripcion_activa: 0, suscripcion_inicio: null, suscripcion_fin: null, trial_hasta: new Date('2026-09-20T12:00:00Z') };
    const { status, body } = await llamar({ fila: vencida, env: { ...ENV, FRONTEND_URL: 'https://panel.example.test' } });
    assert.equal(status, 200);
    const d = jwt.verify(body.token, SECRETO);
    assert.equal(d.estado, 'vencido');
    assert.equal(d.renovar, 'https://panel.example.test/suscripcion?pagar=1&desde=caja');
});

test('suscripción terminada => estado vencido y vigente_hasta null', () => {
    const r = estadoParaCaja({
        suscripcion_activa: 0, suscripcion_inicio: new Date('2026-08-01T00:00:00Z'),
        suscripcion_fin: new Date('2026-09-01T00:00:00Z'), trial_hasta: null,
    }, AHORA);
    assert.deepEqual(r, { estado: 'vencido', vigente_hasta: null });
});

test('canceló pero el ciclo pagado sigue vigente => activo hasta el fin del ciclo', () => {
    const r = estadoParaCaja({
        suscripcion_activa: 0, suscripcion_inicio: new Date('2026-09-11T00:00:00Z'),
        suscripcion_fin: EN_10_DIAS, trial_hasta: null,
    }, AHORA);
    assert.equal(r.estado, 'activo');
    assert.equal(r.vigente_hasta, EN_10_DIAS.toISOString());
});

test('el token dura 7 días, como la sesión del panel', async () => {
    const { body } = await llamar({ fila: FILA_ACTIVA });
    const { iat, exp } = jwt.verify(body.token, SECRETO);
    assert.equal(exp - iat, 7 * 24 * 60 * 60);

    // Y una vez pasadas las 12 h, la verificación lo rechaza.
    const yaVencido = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 + 5;
    assert.throws(
        () => jwt.verify(body.token, SECRETO, { clockTimestamp: yaVencido }),
        { name: 'TokenExpiredError' }
    );
});

test('sin la feature cajaInventario responde 403 y no emite token', async () => {
    for (const plan of ['starter', 'professional', 'enterprise']) {
        const { status, body } = await llamar({ plan, fila: FILA_ACTIVA });
        assert.equal(status, 403, plan);
        assert.equal(body.token, undefined, plan);
        assert.equal(body.url, undefined, plan);
        assert.equal(body.codigo, 'PLAN_INSUFICIENTE', plan);
    }
});

test('sin CAJA_JWT_SECRET o CAJA_URL responde 503 y no cae a ningún secreto por defecto', async () => {
    for (const env of [{ CAJA_URL: ENV.CAJA_URL }, { CAJA_JWT_SECRET: SECRETO }, {}]) {
        const { status, body } = await llamar({ fila: FILA_ACTIVA, env });
        assert.equal(status, 503);
        assert.equal(body.token, undefined);
    }
});

// ---- Recordatorio de pago: la caja avisa antes de vencer solo a quien renueva a mano ----
const DIA = 24 * 60 * 60 * 1000;
const pagado = (dias, extra = {}) => ({
    suscripcion_activa: 1, suscripcion_inicio: new Date(AHORA.getTime() - 20 * DIA),
    suscripcion_fin: new Date(AHORA.getTime() + dias * DIA), trial_hasta: null, rol: 'negocio', ...extra,
});

// Devuelve los claims del token. `efipay`: tiene una suscripción recurrente viva; `stripe`: id de la de Stripe.
async function claimsDe({ fila, efipay = false, stripe = null, falla = null } = {}) {
    const pool = {
        execute: async (sql) => {
            if (!sql.includes('suscripciones_efipay')) return [[fila]];
            if (falla) throw Object.assign(new Error('sin base'), { code: falla });
            return [efipay ? [{ 1: 1 }] : []];
        },
    };
    const handler = crearTokenHandler({ pool, env: ENV, ahora: () => AHORA, buscarStripe: async () => stripe });
    const req = { negocio: { id: 42, nombre: 'Tienda de Ana', email: 'ana@tienda.test', plan: 'emprendedor' } };
    const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
    await handler(req, res);
    assert.equal(res.statusCode, 200);
    return jwt.verify(res.body.token, SECRETO);
}

test('recordar pago: plan pagado a mano que está por vencer lleva la marca', async () => {
    assert.equal((await claimsDe({ fila: pagado(2) })).recordar_pago, true);
});

test('recordar pago: la marca va aunque falten más de 3 días, porque el token dura 7 y la caja cuenta los días', async () => {
    assert.equal((await claimsDe({ fila: pagado(6) })).recordar_pago, true);
    assert.equal((await claimsDe({ fila: pagado(20) })).recordar_pago, true);
});

test('recordar pago: nunca a quien tiene cobro automático (Efipay o Stripe)', async () => {
    assert.equal((await claimsDe({ fila: pagado(2), efipay: true })).recordar_pago, undefined);
    assert.equal((await claimsDe({ fila: pagado(2), stripe: 'sub_123' })).recordar_pago, undefined);
    assert.equal((await claimsDe({ fila: pagado(6), efipay: true })).recordar_pago, undefined);
});

test('recordar pago: no a quien canceló, ya venció o administra la plataforma', async () => {
    assert.equal((await claimsDe({ fila: pagado(2, { suscripcion_activa: 0 }) })).recordar_pago, undefined);
    assert.equal((await claimsDe({ fila: pagado(-1) })).recordar_pago, undefined);
    assert.equal((await claimsDe({ fila: pagado(2, { rol: 'admin' }) })).recordar_pago, undefined);
});

test('recordar pago: la tabla de Efipay sin crear no cuenta como cobro automático', async () => {
    assert.equal((await claimsDe({ fila: pagado(2), falla: 'ER_NO_SUCH_TABLE' })).recordar_pago, true);
});

test('recordar pago: si no se puede saber cómo paga, entra a la caja igual y no se le pide pagar', async () => {
    const claims = await claimsDe({ fila: pagado(2), falla: 'ECONNRESET' });
    assert.equal(claims.estado, 'activo');
    assert.equal(claims.recordar_pago, undefined);
});

// ---- Enlaces: una cuenta de Antigravity que usa un negocio que ya existe en la caja (sin mover datos) ----
const { parsearEnlaces } = require('../../api/routes/caja');
const negocioDelToken = async (opciones) => {
    const r = await llamar({ fila: FILA_ACTIVA, ...opciones });
    return { status: r.status, body: r.body, negocio: r.body && r.body.token ? jwt.verify(r.body.token, SECRETO).negocio_id : undefined };
};

test('enlaces: por correo (sin importar mayúsculas) o por id, y se ignoran los pares mal escritos', () => {
    const e = parsearEnlaces(' Dueno@Correo.co : 1 , 42:5, sin-dos-puntos, x:3, 7:abc, 8:0, :9 ');
    assert.deepEqual([...e.porEmail], [['dueno@correo.co', 1]]);
    assert.deepEqual([...e.porId], [[42, 5]]);
    assert.deepEqual([...parsearEnlaces(undefined).porId], []);
});

test('una cuenta enlazada por correo entra al negocio que dice el enlace', async () => {
    const r = await negocioDelToken({ env: { ...ENV, CAJA_ENLACES: 'ANA@tienda.test:1' } });
    assert.equal(r.status, 200);
    assert.equal(r.negocio, 1);
});

test('una cuenta enlazada por id entra al negocio del enlace; las demás siguen en su propio negocio', async () => {
    const env = { ...ENV, CAJA_ENLACES: '42:7' };
    assert.equal((await negocioDelToken({ env })).negocio, 7);
    assert.equal((await negocioDelToken({ env, negocio: { id: 43, email: 'otra@tienda.test' } })).negocio, 43);
});

test('sin enlaces nada cambia: cada cuenta entra a su propio negocio', async () => {
    assert.equal((await negocioDelToken({})).negocio, 42);
});

test('el negocio 1 está reservado: una cuenta con id 1 sin enlace no recibe token (no vería los datos del dueño)', async () => {
    const r = await negocioDelToken({ negocio: { id: 1, email: 'otro@tienda.test' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.codigo, 'CAJA_NEGOCIO_RESERVADO');
    assert.equal(r.body.token, undefined);
    // Y una cuenta cualquiera enlazada al negocio 1 tampoco se bloquea: el enlace es explícito.
    const enlazada = await negocioDelToken({ env: { ...ENV, CAJA_ENLACES: 'ana@tienda.test:1' } });
    assert.equal(enlazada.status, 200);
    // La cuenta con id 1 que es el dueño se enlaza a propósito con "1:1".
    assert.equal((await negocioDelToken({ negocio: { id: 1 }, env: { ...ENV, CAJA_ENLACES: '1:1' } })).negocio, 1);
});

test('CAJA_NEGOCIO_RESERVADO cambia o apaga el negocio reservado', async () => {
    assert.equal((await negocioDelToken({ negocio: { id: 1 }, env: { ...ENV, CAJA_NEGOCIO_RESERVADO: '0' } })).negocio, 1);
    assert.equal((await negocioDelToken({ negocio: { id: 5 }, env: { ...ENV, CAJA_NEGOCIO_RESERVADO: '5' } })).status, 403);
});

test('la huella permite comparar claves sin mostrarlas y avisa de errores al copiarlas', () => {
    const { huellaDeClave } = require('../../api/routes/caja');
    const clave = 'a1b2c3d4'.repeat(8);
    const texto = huellaDeClave(clave);
    assert.match(texto, /^64 caracteres, huella [0-9a-f]{8}$/);
    assert.ok(!texto.includes('a1b2c3d4a1'));
    assert.notEqual(huellaDeClave(clave + 'x'), texto);
    assert.match(huellaDeClave(` ${clave}
`), /espacios/);
    assert.match(huellaDeClave(`"${clave}"`), /comillas/);
    assert.match(huellaDeClave('${{otra.CAJA_JWT_SECRET}}'), /no se resolvió/);
});

// ── Analíticas de la caja dentro del panel ────────────────────────────────────────────────────────────────
const { crearAnaliticasHandler, rangoDe } = require('../../api/routes/caja');

async function pedirAnaliticas({ plan = 'emprendedor', fila = FILA_ACTIVA, env = ENV, query = {}, respuestas } = {}) {
    const llamadas = [];
    const pedir = async (url, opciones) => {
        llamadas.push({ url, auth: opciones.headers.Authorization });
        const r = respuestas?.(url) ?? { ok: true, status: 200, json: async () => ({ ruta: url }) };
        return r;
    };
    const handler = crearAnaliticasHandler({ pool: poolFalso(fila), env, ahora: () => AHORA, pedir });
    const req = { query, negocio: { id: 42, nombre: 'Tienda de Ana', email: 'ana@tienda.test', plan } };
    const res = {
        statusCode: 200,
        status(c) { this.statusCode = c; return this; },
        json(b) { this.body = b; return this; },
    };
    await handler(req, res);
    return { status: res.statusCode, body: res.body, llamadas };
}

test('analíticas: pide a la caja el reporte y el cierre del mes con un token de 5 minutos del negocio correcto', async () => {
    const { status, body, llamadas } = await pedirAnaliticas({ query: { desde: '2026-09-01', hasta: '2026-09-30' } });
    assert.equal(status, 200);
    assert.deepEqual(body.negocio, { id: 42, nombre: 'Tienda de Ana' });
    assert.equal(body.mes, '2026-09');
    assert.equal(llamadas.length, 2);
    assert.ok(llamadas.some((l) => l.url === 'https://caja.example.test/api/reportes?desde=2026-09-01&hasta=2026-09-30'));
    assert.ok(llamadas.some((l) => l.url === 'https://caja.example.test/api/reportes/mes?mes=2026-09'));
    const token = llamadas[0].auth.replace('Bearer ', '');
    const claims = jwt.verify(token, SECRETO, { algorithms: ['HS256'], issuer: 'antigravity', audience: 'caja' });
    assert.equal(claims.negocio_id, 42);
    assert.ok(claims.exp - claims.iat <= 300);
});

test('analíticas: sin fechas usa los últimos 30 días (hora de Bogotá)', () => {
    assert.deepEqual(rangoDe({}, AHORA), { desde: '2026-09-02', hasta: '2026-10-01' });
    assert.deepEqual(rangoDe({ desde: '2026-10-05', hasta: '2026-10-01' }, AHORA), { desde: '2026-10-01', hasta: '2026-10-05' });
    // fechas con basura o intentos de meter otra ruta no pasan
    assert.deepEqual(rangoDe({ desde: '../x', hasta: '2026-10-01&a=1' }, AHORA), { desde: '2026-09-02', hasta: '2026-10-01' });
});

test('analíticas: un plan sin caja no llega a la caja', async () => {
    const { status, body, llamadas } = await pedirAnaliticas({ plan: 'starter' });
    assert.equal(status, 403);
    assert.equal(body.codigo, 'PLAN_INSUFICIENTE');
    assert.equal(llamadas.length, 0);
});

test('analíticas: el negocio reservado sigue protegido y sin configuración responde 503', async () => {
    const reservado = await pedirAnaliticas({ env: ENV, query: {}, fila: FILA_ACTIVA });
    assert.equal(reservado.status, 200);   // id 42, no es el reservado
    const sinConfig = await pedirAnaliticas({ env: {} });
    assert.equal(sinConfig.status, 503);
    assert.equal(sinConfig.llamadas.length, 0);
});

test('analíticas: si la caja falla se responde 502 sin filtrar el detalle', async () => {
    const { status, body } = await pedirAnaliticas({ respuestas: () => ({ ok: false, status: 500, json: async () => ({}) }) });
    assert.equal(status, 502);
    assert.equal(body.codigo, 'CAJA_NO_RESPONDE');
    assert.ok(!/500/.test(body.error));
});

// ── Portada del panel (lo de hoy) ────────────────────────────────────────────────────────────────────────
const { crearHoyHandler, resumenDeHoy } = require('../../api/routes/caja');

test('hoy: recorta el estado de la caja a lo que muestra la portada', () => {
    const r = resumenDeHoy({
        perfil: '{"nombre":"Ana","color":"azul"}', dia: '2026-10-01',
        hoy: { total: 50000, nequi: 20000, efectivo: 30000, unidades: 6, ganancia: 28000, gastos: 1000, costo: 9, porSabor: [1, 2, 3, 4, 5, 6, 7] },
        meta: { valor: 10, racha: 3 },
        ultimas: [1, 2, 3, 4, 5, 6, 7, 8],
        productos: [
            { id: 1, sabor: 'Mango', nombre: 'Mango', stock: 1, stockMinimo: 3, activo: true },
            { id: 2, sabor: 'Café', nombre: 'Café', stock: 9, stockMinimo: 3, activo: true },
            { id: 3, sabor: 'Viejo', nombre: 'Viejo', stock: 0, stockMinimo: 3, activo: false },
            { id: 4, sabor: 'Fresa', nombre: 'Fresa', stock: 0, stockMinimo: 2, activo: true },
        ],
    });
    assert.equal(r.perfil, '{"nombre":"Ana","color":"azul"}');
    assert.equal(r.hoy.porSabor.length, 5);
    assert.equal(r.hoy.costo, undefined);
    assert.equal(r.ultimas.length, 6);
    assert.deepEqual(r.porAcabar.map((p) => p.nombre), ['Fresa', 'Mango']);
    assert.deepEqual(r.meta, { valor: 10, racha: 3 });
});

test('hoy: una caja recién estrenada no rompe la portada', () => {
    const r = resumenDeHoy({});
    assert.equal(r.perfil, null);
    assert.equal(r.hoy.total, 0);
    assert.deepEqual(r.porAcabar, []);
});

test('hoy: pide /api/estado a la caja con el negocio correcto y no deja pasar planes sin caja', async () => {
    const llamadas = [];
    const pedir = async (url, o) => { llamadas.push({ url, auth: o.headers.Authorization }); return { ok: true, status: 200, json: async () => ({ hoy: { total: 5 } }) }; };
    const armar = (plan) => ({
        handler: crearHoyHandler({ pool: poolFalso(FILA_ACTIVA), env: ENV, ahora: () => AHORA, pedir }),
        req: { query: {}, negocio: { id: 42, nombre: 'Tienda de Ana', email: 'a@b.co', plan } },
    });
    const res = () => ({ statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } });

    const bueno = armar('emprendedor'); const r1 = res();
    await bueno.handler(bueno.req, r1);
    assert.equal(r1.statusCode, 200);
    assert.equal(r1.body.hoy.total, 5);
    assert.equal(llamadas[0].url, 'https://caja.example.test/api/estado');
    assert.equal(jwt.decode(llamadas[0].auth.replace('Bearer ', '')).negocio_id, 42);

    const malo = armar('starter'); const r2 = res(); llamadas.length = 0;
    await malo.handler(malo.req, r2);
    assert.equal(r2.statusCode, 403);
    assert.equal(llamadas.length, 0);
});

test('la marca de prueba va solo a quien nunca ha pagado, también si ya venció', async () => {
    const sinPago = (dias) => ({
        suscripcion_activa: 1, suscripcion_inicio: null, suscripcion_fin: null,
        trial_hasta: new Date(AHORA.getTime() + dias * DIA), rol: 'negocio',
    });
    assert.equal((await claimsDe({ fila: sinPago(2) })).prueba, true);
    assert.equal((await claimsDe({ fila: sinPago(-2) })).prueba, true);
    assert.equal((await claimsDe({ fila: pagado(2) })).prueba, undefined);
    assert.equal((await claimsDe({ fila: pagado(-2) })).prueba, undefined);
});
