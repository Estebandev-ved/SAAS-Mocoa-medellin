// Entrar con Google contra el router real: base de datos en memoria y llaves propias en lugar de las de Google.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const crypto = require('crypto');
process.env.JWT_SECRET = 'test-secret-google';
process.env.GOOGLE_CLIENT_ID = 'app-de-prueba.apps.googleusercontent.com';
process.env.NODE_ENV = 'test';

const bcrypt = require('bcryptjs');
const negocio = {
    id: 1, nombre: 'Tienda', email_dueno: 'dueno@test.co', plan: 'starter', rol: 'negocio', activo: 1,
    password: bcrypt.hashSync('Clave2026x', 4), cuenta_bloqueada: 0, intentos_login_fallidos: 0,
    totp_secret: null, totp_activo: 0, totp_backup_codes: null, totp_ultimo_paso: null,
    google_sub: null, google_email: null,
};

const fakePool = {
    async query(sql, params = []) {
        const q = sql.replace(/\s+/g, ' ').trim();
        if (/^SELECT .* FROM negocios WHERE google_sub = \?/.test(q)) return [negocio.google_sub === params[0] ? [{ ...negocio }] : []];
        if (/^SELECT .* FROM negocios WHERE id = \?/.test(q)) return [[{ ...negocio }]];
        if (/FROM negocio_modulos/.test(q)) return [[]];
        if (/^UPDATE negocios SET intentos_login_fallidos = 0, ultimo_login/.test(q)) return [{ affectedRows: 1 }];
        if (/^UPDATE negocios SET google_sub = \?, google_email = \?/.test(q)) { negocio.google_sub = params[0]; negocio.google_email = params[1]; return [{ affectedRows: 1 }]; }
        if (/^UPDATE negocios SET google_sub = NULL/.test(q)) { negocio.google_sub = null; negocio.google_email = null; return [{ affectedRows: 1 }]; }
        throw new Error('Consulta no soportada por el pool falso: ' + q);
    },
};
fakePool.execute = async (sql, params) => fakePool.query(sql, params);
const dbPath = require.resolve(path.join(__dirname, '../../db/config'));
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakePool };
const mailPath = require.resolve(path.join(__dirname, '../../queue/workers/emailWorker'));
require.cache[mailPath] = { id: mailPath, filename: mailPath, loaded: true, exports: { sendEmail: async () => ({}) } };

// Las «llaves de Google» de la prueba; y unas falsas para firmar como un impostor.
const par = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const deGoogle = par();
const impostor = par();
const fetchReal = global.fetch;
global.fetch = async (url, opciones) => String(url).includes('googleapis.com/oauth2/v3/certs')
    ? new Response(JSON.stringify({ keys: [{ ...deGoogle.publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig', alg: 'RS256' }] }))
    : fetchReal(url, opciones);

const jwt = require('jsonwebtoken');
const credencial = (cambios = {}, llave = deGoogle.privateKey) => jwt.sign(
    { sub: '12345', email: 'Dueno@gmail.com', email_verified: true, iss: 'https://accounts.google.com', aud: process.env.GOOGLE_CLIENT_ID, ...cambios },
    llave, { algorithm: 'RS256', keyid: 'k1', ...(!('exp' in cambios) && { expiresIn: '5m' }) });

const express = require('express');
let server, base;

test.before(async () => {
    const app = express();
    app.set('trust proxy', 'loopback');
    app.use(express.json());
    app.use('/api/auth', require('../../api/routes/auth'));
    await new Promise(r => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}/api/auth`;
});
test.after(() => { server.close(); global.fetch = fetchReal; });

let ipN = 0; // una IP distinta por petición para no agotar los límites de intentos
const pedir = async (ruta, body, token) => {
    const r = await fetchReal(base + ruta, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `10.1.0.${++ipN}`, ...(token && { Authorization: `Bearer ${token}` }) },
        ...(body && { body: JSON.stringify(body) }),
    });
    return { status: r.status, data: await r.json() };
};
const sesion = () => jwt.sign({ negocio_id: 1 }, process.env.JWT_SECRET);

test('sin enlazar, Google no abre ninguna cuenta aunque el correo coincida', async () => {
    const r = await pedir('/google', { credential: credencial({ email: negocio.email_dueno }) });
    assert.equal(r.status, 404);
    assert.equal(r.data.codigo, 'GOOGLE_SIN_ENLAZAR');
    assert.equal(r.data.token, undefined);
});

test('enlazar pide la contraseña, y después Google entra', async () => {
    const sinClave = await pedir('/google/enlazar', { credential: credencial(), password: 'otra' }, sesion());
    assert.equal(sinClave.status, 401);
    assert.equal(negocio.google_sub, null);

    const bien = await pedir('/google/enlazar', { credential: credencial(), password: 'Clave2026x' }, sesion());
    assert.equal(bien.status, 200);
    assert.equal(negocio.google_email, 'dueno@gmail.com');

    const entra = await pedir('/google', { credential: credencial() });
    assert.equal(entra.status, 200);
    assert.equal(jwt.verify(entra.data.token, process.env.JWT_SECRET).negocio_id, 1);
});

test('no sirven credenciales de otro firmante, de otra app, vencidas o sin correo verificado', async () => {
    const malas = [
        credencial({}, impostor.privateKey),
        credencial({ aud: 'otra-app.apps.googleusercontent.com' }),
        credencial({ iss: 'https://otro.sitio' }),
        credencial({ exp: Math.floor(Date.now() / 1000) - 60, iat: Math.floor(Date.now() / 1000) - 600 }),
        credencial({ email_verified: false }),
    ];
    for (const mala of malas.map((m) => ({ credential: m }))) {
        const r = await pedir('/google', mala);
        assert.equal(r.status, 401);
        assert.equal(r.data.token, undefined);
    }
});

test('con verificación en dos pasos, Google también pide el código', async () => {
    negocio.totp_activo = 1;
    const r = await pedir('/google', { credential: credencial() });
    assert.equal(r.data.requiere_2fa, true);
    assert.equal(r.data.token, undefined);
    negocio.totp_activo = 0;
});

test('cuenta bloqueada no entra, y al quitarla Google deja de servir', async () => {
    negocio.cuenta_bloqueada = 1;
    assert.equal((await pedir('/google', { credential: credencial() })).status, 403);
    negocio.cuenta_bloqueada = 0;

    assert.equal((await pedir('/google/quitar', { password: 'Clave2026x' }, sesion())).status, 200);
    assert.equal((await pedir('/google', { credential: credencial() })).status, 404);
});
