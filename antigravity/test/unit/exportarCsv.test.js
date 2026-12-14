const test = require('node:test');
const assert = require('node:assert');
const db = require('../../db/config');
const { exportCSV } = require('../../db/backup');

test('exportar siempre filtra por el negocio, también los productos', async (t) => {
    const consultas = [];
    t.mock.method(db, 'execute', async (sql, params) => { consultas.push({ sql, params }); return [[]]; });

    for (const tabla of ['clientes', 'productos', 'pedidos', 'conversaciones', 'mensajes']) await exportCSV(tabla, 7);

    assert.strictEqual(consultas.length, 5);
    for (const c of consultas) {
        assert.match(c.sql, /WHERE negocio_id = \?/);
        assert.deepStrictEqual(c.params, [7]);
    }
});

test('sin negocio no se exporta nada', async (t) => {
    const execute = t.mock.method(db, 'execute', async () => [[]]);
    await assert.rejects(() => exportCSV('productos'));
    assert.strictEqual(execute.mock.callCount(), 0);
});
