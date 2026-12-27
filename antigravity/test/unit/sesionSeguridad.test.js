// Un token de domiciliario (teléfono + PIN) nunca puede servir como sesión del dueño del negocio.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'secreto-de-prueba';

const estado = { rolNegocio: 'negocio', driverActivo: 1 };
const db = {
    async execute(sql) {
        if (/FROM negocios WHERE id/i.test(sql)) return [[{ id: 7, nombre: 'Tienda', activo: 1, rol: estado.rolNegocio, password: 'hash', suspendido: 0 }]];
        if (/SELECT activo, negocio_id FROM domiciliarios/i.test(sql)) return [[{ activo: estado.driverActivo, negocio_id: 7 }]];
        if (/SELECT suspendido_hasta FROM domiciliarios/i.test(sql)) return [[{ suspendido_hasta: null }]];
        if (/estado_incidente = 'en_disputa'/i.test(sql)) return [[]];
        if (/dom\.\*/i.test(sql)) {
            return [[{ id: 1, estado: 'aceptado', domiciliario_id: 3, codigo_confirmacion: '4821', tracking_token: 'abc', numero_pedido: 'P-1' }]];
        }
        if (/SELECT id, estado FROM domicilios/i.test(sql)) return [[{ id: 1, estado: 'pendiente' }]];
        if (/^\s*UPDATE/i.test(sql)) return [{ affectedRows: 1 }];
        return [[]];
    },
};
db.query = db.execute;

const rutaDb = require.resolve('../../db/config');
require.cache[rutaDb] = { id: rutaDb, filename: rutaDb, loaded: true, exports: db };
// Las rutas de domicilios piden `io` a api/index.js: sin este doble arrancaría el servidor entero.
const rutaApi = require.resolve('../../api/index');
require.cache[rutaApi] = { id: rutaApi, filename: rutaApi, loaded: true, exports: { io: null } };

const { verificarAuth } = require('../../api/middleware/auth');
const { salaDeSocket } = require('../../api/services/tokenSesion');

const tokenDomiciliario = () => jwt.sign({ id: 3, negocio_id: 7, nombre: 'Repartidor', tipo: 'domiciliario' }, process.env.JWT_SECRET);
const tokenDueno = () => jwt.sign({ negocio_id: 7 }, process.env.JWT_SECRET);

async function conServidor(montar, probar) {
    const app = express();
    app.use(express.json());
    montar(app);
    const servidor = app.listen(0);
    await new Promise((r) => servidor.once('listening', r));
    const base = `http://127.0.0.1:${servidor.address().port}`;
    try {
        await probar((ruta, token, cuerpo) => fetch(base + ruta, {
            method: cuerpo ? 'POST' : 'GET',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        }));
    } finally {
        servidor.close();
    }
}

const panel = (app) => app.get('/panel', verificarAuth, (req, res) => res.json({ rol: req.negocio.rol }));

test('el dueño sigue entrando con su sesión normal', async () => {
    await conServidor(panel, async (pedir) => {
        assert.strictEqual((await pedir('/panel', tokenDueno())).status, 200);
    });
});

test('el token de un domiciliario no entra al panel, ni siquiera si el negocio es el del administrador', async () => {
    estado.rolNegocio = 'admin';
    await conServidor(panel, async (pedir) => {
        assert.strictEqual((await pedir('/panel', tokenDomiciliario())).status, 401);
    });
    estado.rolNegocio = 'negocio';
});

test('los tokens firmados para otra cosa (2FA, caja) no sirven de sesión', async () => {
    const otros = [
        jwt.sign({ negocio_id: 7, proposito: '2fa' }, process.env.JWT_SECRET),
        jwt.sign({ negocio_id: 7 }, process.env.JWT_SECRET, { issuer: 'caja', audience: 'antigravity' }),
    ];
    await conServidor(panel, async (pedir) => {
        for (const token of otros) assert.strictEqual((await pedir('/panel', token)).status, 401);
    });
});

test('el domiciliario solo entra a la sala de repartidores en tiempo real', () => {
    assert.deepStrictEqual(salaDeSocket(jwt.decode(tokenDomiciliario())), { sala: 'repartidores_7', negocioId: null });
    assert.deepStrictEqual(salaDeSocket(jwt.decode(tokenDueno())), { sala: 'negocio_7', negocioId: 7 });
    assert.strictEqual(salaDeSocket({ negocio_id: 7, proposito: '2fa' }), null);
});

test('un domiciliario dado de baja pierde el acceso aunque su token no haya vencido', async () => {
    estado.driverActivo = 0;
    await conServidor((app) => app.use('/d', require('../../api/routes/domicilios')), async (pedir) => {
        assert.strictEqual((await pedir('/d/driver/orders', tokenDomiciliario())).status, 401);
    });
    estado.driverActivo = 1;
});

test('el domiciliario nunca recibe el código de entrega ni el enlace de seguimiento', async () => {
    await conServidor((app) => app.use('/d', require('../../api/routes/domicilios')), async (pedir) => {
        const respuestas = [
            await pedir('/d/driver/orders', tokenDomiciliario()),
            await pedir('/d/driver/accept', tokenDomiciliario(), { domicilio_id: 1 }),
        ];
        for (const r of respuestas) {
            assert.strictEqual(r.status, 200);
            const texto = await r.text();
            assert.ok(!texto.includes('4821'), 'se filtró el código de entrega');
            assert.ok(!texto.includes('codigo_confirmacion'));
            assert.ok(!texto.includes('tracking_token'));
        }
    });
});
