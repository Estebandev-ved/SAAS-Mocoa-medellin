// Acciones del panel de admin: cambiar de plan (incluida la cuenta propia), cancelar y suspender.
const test = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'solo-para-esta-prueba';

const cuentas = new Map();
const db = {
    async execute(sql, p = []) {
        const q = sql.replace(/\s+/g, ' ').trim();
        const uno = (c) => [c ? [{ ...c }] : []];
        if (q.startsWith('SELECT id, plan, rol, suspendido')) {
            const c = cuentas.get(Number(p[0]));
            return uno(c && (!c.rol || c.rol === 'negocio' || c.id === p[1]) ? c : null);
        }
        if (q.startsWith('SELECT id, nombre, email_dueno as email')) return uno(cuentas.get(p[0]));
        if (q.startsWith('SELECT n.id, n.nombre, n.email_dueno, n.rol')) return [[...cuentas.values()].map((c) => ({ ...c }))];
        if (q.startsWith('SELECT suspendido FROM negocios')) return uno(cuentas.get(p[0]));
        if (q.startsWith('UPDATE negocios SET plan = ?, plan_pendiente = NULL')) { cuentas.get(p[1]).plan = p[0]; return [{ affectedRows: 1 }]; }
        if (q.startsWith('UPDATE negocios SET suscripcion_activa = 1')) {
            Object.assign(cuentas.get(p[0]), { suscripcion_activa: 1, suscripcion_inicio: null, suscripcion_fin: null, trial_hasta: null });
            return [{ affectedRows: 1 }];
        }
        if (q.startsWith('UPDATE negocios SET suscripcion_activa = 0')) {
            const c = cuentas.get(p[0]);
            Object.assign(c, { suscripcion_activa: 0, suscripcion_fin: c.suscripcion_fin || new Date() });
            return [{ affectedRows: 1 }];
        }
        if (q.startsWith('UPDATE negocios SET suspendido = ?')) {
            const c = cuentas.get(Number(p[3]));
            if (!c || (c.rol && c.rol !== 'negocio')) return [{ affectedRows: 0 }];
            c.suspendido = p[0];
            return [{ affectedRows: 1 }];
        }
        return [[]];
    },
};

const simular = (ruta, exportado) => {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports: exportado };
};
simular('../../db/config', db);

const pasarela = { sub: null, falla: false, canceladas: [] };
simular('../../api/services/efipaySuscripcion', {
    subActiva: async () => pasarela.sub,
    urlCheckout: (plan) => `https://pagos.example/${plan.efipayPlanId}`,
    cancelarAlFinal: async (id) => {
        if (pasarela.falla) throw new Error('Efipay caído');
        pasarela.canceladas.push(id);
    },
});

const express = require('express');
const jwt = require('jsonwebtoken');
const adminRouter = require('../../api/routes/admin');
const cuentasAdmin = require('../../api/services/adminCuentas');

const ayer = () => new Date(Date.now() - 86400000);
const enUnMes = () => new Date(Date.now() + 30 * 86400000);

function sembrar() {
    cuentas.clear();
    pasarela.sub = null;
    pasarela.falla = false;
    pasarela.canceladas = [];
    const base = { activo: 1, suspendido: 0, suscripcion_activa: 1, suscripcion_inicio: null, suscripcion_fin: null, trial_hasta: null };
    // 1: el dueño de la plataforma, con su prueba vencida (el caso del reporte)
    cuentas.set(1, { ...base, id: 1, rol: 'admin', plan: 'starter', trial_hasta: ayer(), suscripcion_fin: ayer() });
    cuentas.set(2, { ...base, id: 2, rol: 'negocio', plan: 'starter', trial_hasta: ayer(), suscripcion_fin: ayer() });
    cuentas.set(3, { ...base, id: 3, rol: 'negocio', plan: 'starter', suscripcion_inicio: ayer(), suscripcion_fin: enUnMes() });
    cuentas.set(4, { ...base, id: 4, rol: 'admin', plan: 'starter' });
}

let servidor;
let base;
test.before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminRouter);
    await new Promise((r) => { servidor = app.listen(0, r); });
    base = `http://127.0.0.1:${servidor.address().port}/api/admin`;
});
test.after(() => servidor.close());

const pedir = async (metodo, ruta, cuerpo, quien = 1) => {
    const r = await fetch(base + ruta, {
        method: metodo,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt.sign({ negocio_id: quien }, process.env.JWT_SECRET)}` },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    return { status: r.status, cuerpo: await r.json() };
};

test('el admin cambia el plan de su propia cuenta: se guarda y recupera el acceso', async () => {
    sembrar();
    const r = await pedir('PUT', '/negocios/1', { plan: 'enterprise' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.cuerpo.propia, true);
    assert.strictEqual(r.cuerpo.estado, 'activa');
    assert.deepStrictEqual(r.cuerpo.avisos, []);
    assert.strictEqual(cuentas.get(1).plan, 'enterprise');
    assert.strictEqual(cuentas.get(1).suscripcion_fin, null);
});

test('no toca la cuenta de otro administrador y lo dice (antes respondía "actualizado")', async () => {
    sembrar();
    const r = await pedir('PUT', '/negocios/4', { plan: 'enterprise' });
    assert.strictEqual(r.status, 404);
    assert.strictEqual(cuentas.get(4).plan, 'starter');
});

test('en una cuenta vencida cambia el plan y avisa que sigue sin acceso', async () => {
    sembrar();
    const r = await pedir('PUT', '/negocios/2', { plan: 'professional' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(cuentas.get(2).plan, 'professional');
    assert.strictEqual(cuentas.get(2).suscripcion_inicio, null);
    assert.match(r.cuerpo.avisos.join(' '), /vencida/);
});

test('avisa cuando Efipay va a seguir cobrando el plan anterior', async () => {
    sembrar();
    pasarela.sub = { plan: 'starter' };
    const r = await pedir('PUT', '/suscripciones/3', { plan: 'enterprise' });
    assert.strictEqual(r.status, 200);
    assert.match(r.cuerpo.avisos.join(' '), /Efipay/);
});

test('rechaza un plan que no existe', async () => {
    sembrar();
    assert.strictEqual((await pedir('PUT', '/negocios/2', { plan: 'gratis' })).status, 400);
});

test('cancelar avisa a la pasarela; si falla, no se marca como cancelada', async () => {
    sembrar();
    pasarela.falla = true;
    assert.strictEqual((await pedir('PUT', '/suscripciones/3', { estado: 'cancelada' })).status, 502);
    assert.strictEqual(cuentas.get(3).suscripcion_activa, 1);

    pasarela.falla = false;
    const r = await pedir('PUT', '/suscripciones/3', { estado: 'cancelada' });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(pasarela.canceladas, [3]);
    assert.strictEqual(cuentasAdmin.estadoDe(cuentas.get(3)).estado, 'cancelada');
    assert.strictEqual((await pedir('PUT', '/suscripciones/2', { estado: 'cancelada' })).status, 409);
});

test('suspender saca al negocio de la API; a un administrador no se le puede suspender', async () => {
    sembrar();
    assert.strictEqual((await pedir('PUT', '/negocios/2', { suspended: true })).status, 200);
    const r = await pedir('GET', '/config', null, 2);
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.cuerpo.codigo, 'CUENTA_SUSPENDIDA');
    assert.strictEqual((await pedir('PUT', '/negocios/1', { suspended: true })).status, 409);
});

test('cada cuenta vencida trae su enlace de Efipay; las que tienen acceso y las de administrador no', async () => {
    sembrar();
    const r = await pedir('GET', '/suscripciones?estado=vencida');
    assert.strictEqual(r.status, 200);
    const link = Object.fromEntries(r.cuerpo.suscripciones.map((s) => [s.id, s.link_pago]));
    assert.match(link[2], /^https:\/\/pagos\.example\/.+/);
    assert.strictEqual(link[1], null); // la cuenta del administrador, aunque esté vencida
    assert.strictEqual(link[3], undefined); // con acceso: no sale en el filtro de vencidas
});
