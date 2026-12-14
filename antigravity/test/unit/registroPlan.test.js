// Registro con plan escogido, contra el router real y con una base de datos falsa (sin MySQL):
// qué plan queda guardado y cuándo arranca la prueba gratis.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
process.env.JWT_SECRET = 'test-secret-registro';
process.env.NODE_ENV = 'test';

const inserts = [];
const fakePool = {
    async query(sql, params = []) {
        const q = sql.replace(/\s+/g, ' ').trim();
        if (/^SELECT id FROM negocios WHERE email_dueno = \?/.test(q)) return [[]];
        if (/^INSERT INTO negocios/.test(q)) { inserts.push({ q, params }); return [{ insertId: 40 + inserts.length }]; }
        throw new Error('Consulta no soportada por el pool falso: ' + q);
    },
};
fakePool.execute = fakePool.query;
const dbPath = require.resolve(path.join(__dirname, '../../db/config'));
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakePool };
const mailPath = require.resolve(path.join(__dirname, '../../queue/workers/emailWorker'));
require.cache[mailPath] = { id: mailPath, filename: mailPath, loaded: true, exports: { sendEmail: async () => ({}) } };

const express = require('express');
let server, base;

test.before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/auth', require('../../api/routes/auth'));
    await new Promise((r) => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}/api/auth`;
});
test.after(() => server.close());

const registrar = async (extra) => {
    const r = await fetch(base + '/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: 'Ana', email_dueno: 'ana@test.co', password: 'Clave2026x', terminos_aceptados: true, ...extra }),
    });
    return { status: r.status, data: await r.json() };
};
// Orden de los parámetros del INSERT: nombre, email, whatsapp, hash, plan, días x4, términos
const guardado = () => { const p = inserts.at(-1).params; return { plan: p[4], dias: p.slice(5, 9) }; };

test('con la caja (Emprendedor) la prueba de 7 días empieza al registrarse', async () => {
    const r = await registrar({ plan: 'emprendedor' });
    assert.equal(r.status, 201);
    assert.equal(r.data.negocio.plan, 'emprendedor');
    assert.ok(new Date(r.data.negocio.trial_hasta) > new Date());
    assert.deepEqual(guardado(), { plan: 'emprendedor', dias: [7, 7, 7, 7] });
});

test('con el bot la prueba espera a la conexión de WhatsApp', async () => {
    const r = await registrar({ plan: 'starter' });
    assert.equal(r.status, 201);
    assert.equal(r.data.negocio.trial_hasta, null);
    assert.deepEqual(guardado(), { plan: 'starter', dias: [0, 0, 0, 0] });
});

test('sin plan queda como antes: starter', async () => {
    const r = await registrar({});
    assert.equal(r.status, 201);
    assert.equal(guardado().plan, 'starter');
});

test('no se puede nacer con un plan que se paga o se verifica aparte', async () => {
    const antes = inserts.length;
    for (const plan of ['universitario', 'professional', 'enterprise', 'inventado']) {
        const r = await registrar({ plan });
        assert.equal(r.status, 400, plan);
    }
    assert.equal(inserts.length, antes);
});
