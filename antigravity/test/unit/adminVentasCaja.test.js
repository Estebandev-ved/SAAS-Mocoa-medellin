// Lo que el administrador puede ver de la caja de un negocio.
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { usaCaja, leerVentasDeCaja } = require('../../api/routes/caja');

const ENV = { CAJA_JWT_SECRET: 'secreto-de-pruebas-de-la-caja-123456', CAJA_URL: 'https://caja.example.test/' };
const NEGOCIO = { id: 9, nombre: 'Postres', email_dueno: 'ana@correo.co', plan: 'emprendedor' };

const caja = (llamadas) => async (url, opciones) => {
    llamadas.push({ url, opciones });
    return { ok: true, json: async () => ({
        totales: { ventas: 30000, unidades: 3, gastos: 1000, ganancia: 12000 },
        porDia: [{ dia: '2026-12-01', unidades: 0, total: 0 }, { dia: '2026-12-02', unidades: 3, total: 30000 }],
        porSabor: [{ sabor: 'Flan', unidades: 3, ingresos: 30000 }],
        pedidos: [{ cliente: 'Dato privado' }],
    }) };
};

test('lee con un token que solo permite mirar, del negocio correcto, y sin datos de clientes', async () => {
    const llamadas = [];
    const r = await leerVentasDeCaja(NEGOCIO, { desde: '2026-12-01', hasta: '2026-12-02' }, { env: ENV, pedir: caja(llamadas) });

    const token = llamadas[0].opciones.headers.Authorization.replace('Bearer ', '');
    const datos = jwt.verify(token, ENV.CAJA_JWT_SECRET, { issuer: 'antigravity', audience: 'caja' });
    assert.equal(datos.negocio_id, 9);
    assert.equal(datos.estado, 'vencido');
    assert.equal(llamadas[0].url, 'https://caja.example.test/api/reportes?desde=2026-12-01&hasta=2026-12-02');
    assert.equal(r.totales.ventas, 30000);
    assert.equal(r.ultimaVenta, '2026-12-02');
    assert.equal(r.porDia.length, 1);
    assert.ok(!JSON.stringify(r).includes('Dato privado'));
});

test('el negocio reservado solo se lee si la cuenta está enlazada', async () => {
    const cuentaUno = { ...NEGOCIO, id: 1 };
    await assert.rejects(() => leerVentasDeCaja(cuentaUno, {}, { env: ENV, pedir: caja([]) }));
    const enlazada = { ...ENV, CAJA_ENLACES: 'ana@correo.co:1' };
    await leerVentasDeCaja(cuentaUno, {}, { env: enlazada, pedir: caja([]) });
});

test('usan la caja los planes de caja y las cuentas enlazadas', () => {
    assert.equal(usaCaja(NEGOCIO, ENV), true);
    assert.equal(usaCaja({ ...NEGOCIO, plan: 'starter' }, ENV), false);
    assert.equal(usaCaja({ ...NEGOCIO, plan: 'starter' }, { ...ENV, CAJA_ENLACES: '9:1' }), true);
});
