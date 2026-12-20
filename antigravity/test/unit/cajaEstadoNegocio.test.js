// Tests de GET /api/caja/estado-negocio: la caja pregunta si un negocio sigue al día cuando entra un trabajador con PIN.
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { crearEstadoNegocioHandler, cuentaDeNegocioCaja } = require('../../api/routes/caja');

const SECRETO = 'secreto-de-prueba-solo-para-tests';
const AHORA = new Date('2026-10-01T12:00:00.000Z');
const EN_10_DIAS = new Date('2026-10-11T12:00:00.000Z');
const HACE_5_DIAS = new Date('2026-09-26T12:00:00.000Z');

const ACTIVA = { suscripcion_activa: 1, suscripcion_inicio: new Date('2026-09-11T12:00:00Z'), suscripcion_fin: EN_10_DIAS, trial_hasta: null };
const VENCIDA = { suscripcion_activa: 1, suscripcion_inicio: new Date('2026-08-26T12:00:00Z'), suscripcion_fin: HACE_5_DIAS, trial_hasta: null };

function firmar(claims, { secreto = SECRETO, iss = 'caja', aud = 'antigravity' } = {}) {
    return jwt.sign(claims, secreto, { algorithm: 'HS256', issuer: iss, audience: aud, expiresIn: '5m' });
}

async function llamar({ token, fila, env = { CAJA_JWT_SECRET: SECRETO }, cabecera } = {}) {
    const consultas = [];
    const pool = { execute: async (sql, params) => { consultas.push({ sql, params }); return [[fila].filter(Boolean)]; } };
    const handler = crearEstadoNegocioHandler({ pool, env, ahora: () => AHORA });
    const req = { headers: { authorization: cabecera ?? (token ? `Bearer ${token}` : '') } };
    const res = { statusCode: 200, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
    await handler(req, res);
    return { status: res.statusCode, body: res.body, consultas };
}

test('un negocio al día responde activo con su fecha de vigencia', async () => {
    const { status, body, consultas } = await llamar({ token: firmar({ negocio_id: 42 }), fila: ACTIVA });
    assert.equal(status, 200);
    assert.equal(body.estado, 'activo');
    assert.equal(body.vigente_hasta, EN_10_DIAS.toISOString());
    assert.deepEqual(consultas[0].params, [42]);
});

test('un negocio con el plan vencido responde vencido', async () => {
    const { status, body } = await llamar({ token: firmar({ negocio_id: 42 }), fila: VENCIDA });
    assert.equal(status, 200);
    assert.equal(body.estado, 'vencido');
});

test('la respuesta no trae nada más que estado y vigencia', async () => {
    const { body } = await llamar({ token: firmar({ negocio_id: 42 }), fila: ACTIVA });
    assert.deepEqual(Object.keys(body).sort(), ['estado', 'vigente_hasta']);
});

test('sin token, con otra clave, otro emisor u otra audiencia: 401 y no toca la base', async () => {
    const casos = [
        { cabecera: '' },
        { cabecera: 'Bearer basura' },
        { token: firmar({ negocio_id: 42 }, { secreto: 'otra-clave' }) },
        { token: firmar({ negocio_id: 42 }, { iss: 'antigravity' }) },
        { token: firmar({ negocio_id: 42 }, { aud: 'caja' }) },
    ];
    for (const caso of casos) {
        const { status, consultas } = await llamar({ ...caso, fila: ACTIVA });
        assert.equal(status, 401, JSON.stringify(caso).slice(0, 60));
        assert.equal(consultas.length, 0);
    }
});

test('un token sin algoritmo HS256 (none) se rechaza', async () => {
    const sinFirma = jwt.sign({ negocio_id: 42 }, '', { algorithm: 'none', issuer: 'caja', audience: 'antigravity' });
    const { status } = await llamar({ token: sinFirma, fila: ACTIVA });
    assert.equal(status, 401);
});

test('sin CAJA_JWT_SECRET responde 503', async () => {
    const { status, body } = await llamar({ token: firmar({ negocio_id: 42 }), fila: ACTIVA, env: {} });
    assert.equal(status, 503);
    assert.equal(body.codigo, 'CAJA_NO_CONFIGURADA');
});

test('negocio_id que no es un entero positivo: 400', async () => {
    for (const negocio_id of [undefined, 0, -3, 1.5, 'abc']) {
        const { status } = await llamar({ token: firmar({ negocio_id }), fila: ACTIVA });
        assert.equal(status, 400, String(negocio_id));
    }
});

test('negocio que no existe: 404', async () => {
    const { status } = await llamar({ token: firmar({ negocio_id: 42 }), fila: null });
    assert.equal(status, 404);
});

test('el negocio reservado de la caja no corresponde a ninguna cuenta (sin enlace)', async () => {
    const { status, consultas } = await llamar({ token: firmar({ negocio_id: 1 }), fila: ACTIVA });
    assert.equal(status, 404);
    assert.equal(consultas.length, 0);
});

test('cuentaDeNegocioCaja: enlaces por id, por correo y el caso normal', () => {
    const env = { CAJA_ENLACES: 'dueno@correo.co:1,42:5' };
    assert.deepEqual(cuentaDeNegocioCaja(5, env), { columna: 'id', valor: 42 });
    assert.deepEqual(cuentaDeNegocioCaja(1, env), { columna: 'email_dueno', valor: 'dueno@correo.co' });
    assert.deepEqual(cuentaDeNegocioCaja(7, env), { columna: 'id', valor: 7 });
});

test('cuentaDeNegocioCaja: una cuenta enlazada a otro negocio no responde por su propio número', () => {
    const env = { CAJA_ENLACES: '42:5' };
    // La cuenta 42 usa el negocio 5 de la caja: el negocio 42 de la caja no es la cuenta 42.
    assert.equal(cuentaDeNegocioCaja(42, env), null);
    assert.deepEqual(cuentaDeNegocioCaja(5, env), { columna: 'id', valor: 42 });
    // Y el reservado sigue sin corresponder a nadie.
    assert.equal(cuentaDeNegocioCaja(1, env), null);
});

test('CAJA_NEGOCIO_RESERVADO=0 apaga la reserva', () => {
    assert.deepEqual(cuentaDeNegocioCaja(1, { CAJA_NEGOCIO_RESERVADO: '0' }), { columna: 'id', valor: 1 });
});
