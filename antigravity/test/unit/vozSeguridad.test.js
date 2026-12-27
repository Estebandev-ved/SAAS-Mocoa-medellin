// Regresiones de la revisión de seguridad: bot de voz, webhook de Telegram, límites y claves publicadas.
const test = require('node:test');
const assert = require('node:assert');
const childProcess = require('node:child_process');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'secreto-de-prueba';
delete process.env.TWILIO_AUTH_TOKEN;
delete process.env.STT_PROVIDER;

// Ningún comando real: se anota lo que se intentaría ejecutar.
const comandos = [];
childProcess.execFileSync = (programa, args = []) => { comandos.push({ programa, args }); throw new Error('no disponible en la prueba'); };
childProcess.execFile = (programa, args, listo) => { comandos.push({ programa, args }); listo(null, '', ''); };
for (const conShell of ['exec', 'execSync']) childProcess[conShell] = (orden) => { comandos.push({ shell: orden }); throw new Error('nada debe pasar por la shell'); };

const db = {
    async execute(sql) {
        if (/FROM negocios WHERE id/i.test(sql)) return [[{ id: 7, plan: 'enterprise', activo: 1, rol: 'negocio', suscripcion_activa: 1, password: 'x' }]];
        return [[]];
    },
};
db.query = db.execute;
const rutaDb = require.resolve('../../db/config');
require.cache[rutaDb] = { id: rutaDb, filename: rutaDb, loaded: true, exports: db };

const voz = require('../../api/routes/voice');
const sesion = () => ({ Authorization: `Bearer ${jwt.sign({ negocio_id: 7 }, process.env.JWT_SECRET)}` });

async function conServidor(router, probar) {
    const app = express();
    app.use(express.json());
    app.use('/r', router);
    const servidor = app.listen(0);
    await new Promise((r) => servidor.once('listening', r));
    try {
        await probar(`http://127.0.0.1:${servidor.address().port}/r`);
    } finally {
        servidor.close();
    }
}

function audioCon(idioma) {
    const datos = new FormData();
    datos.append('audio', new Blob([Buffer.from('RIFF')], { type: 'audio/wav' }), 'nota.wav');
    datos.append('language', idioma);
    return datos;
}

test('las rutas de voz que gastan dinero o ejecutan programas piden sesión', async () => {
    await conServidor(voz, async (base) => {
        const rutas = [['POST', '/transcribe'], ['POST', '/text-to-speech'], ['GET', '/status'], ['GET', '/voices'], ['POST', '/voices']];
        for (const [method, ruta] of rutas) {
            assert.strictEqual((await fetch(base + ruta, { method })).status, 401, `${method} ${ruta}`);
        }
    });
});

test('el idioma que manda el usuario nunca se ejecuta como comando', async () => {
    comandos.length = 0;
    const trampa = 'es"; echo hackeado > marca.txt; echo "';
    await conServidor(voz, async (base) => {
        await fetch(`${base}/transcribe`, { method: 'POST', headers: sesion(), body: audioCon(trampa) });
    });
    assert.ok(comandos.length > 0, 'la transcripción debía intentarlo');
    assert.ok(comandos.every((c) => !c.shell), 'algo pasó por la shell');
    assert.ok(!JSON.stringify(comandos).includes('hackeado'), 'el texto del usuario llegó al comando');
});

test('en producción una llamada sin firma verificable se rechaza', async () => {
    const antes = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
        await conServidor(voz, async (base) => {
            assert.strictEqual((await fetch(`${base}/incoming`, { method: 'POST' })).status, 403);
        });
    } finally {
        process.env.NODE_ENV = antes;
    }
});

test('Telegram ya no expone un webhook que acepte mensajes de cualquiera', () => {
    const rutas = require('../../api/routes/telegram').stack.filter((c) => c.route).map((c) => c.route.path);
    assert.ok(!rutas.some((r) => r.includes('webhook')));
});

test('una foto de producto nunca hace que el servidor visite su propia red', () => {
    const { productosMencionados } = require('../../instance-manager/handlers/fotos');
    const conFoto = (imagen_url) => productosMencionados([{ nombre: 'Camisa', imagen_url }], ['quiero la camisa']).length;
    assert.strictEqual(conFoto('https://mitienda.co/camisa.jpg'), 1);
    assert.strictEqual(conFoto('http://mitienda.co/camisa.jpg'), 1);
    for (const mala of ['http://localhost:3001/internal/status/all', 'http://169.254.169.254/latest', 'http://mysql.railway.internal/', '/app/.env', 'file:///etc/passwd']) {
        assert.strictEqual(conFoto(mala), 0, mala);
    }
});

test('el código de entrega no se puede adivinar probando', async () => {
    const { codigoEntregaRateLimit } = require('../../api/middleware/security');
    const app = express.Router();
    app.post('/entrega', (req, res, next) => { req.domiciliario = { id: 99 }; next(); }, codigoEntregaRateLimit,
        (req, res) => res.status(400).json({ codigo: 'CODIGO_INVALIDO' }));
    await conServidor(app, async (base) => {
        const probar = (estado) => fetch(`${base}/entrega`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado }) });
        for (let i = 0; i < 8; i++) assert.strictEqual((await probar('entregado')).status, 400);
        assert.strictEqual((await probar('entregado')).status, 429);
        assert.strictEqual((await probar('en_ruta')).status, 400, 'el resto de cambios de estado no se frena');
    });
});

test('avisa si el servidor usa una clave que está publicada en el repositorio', () => {
    const { secretosPublicados } = require('../../api/services/secretosPublicados');
    assert.deepStrictEqual(secretosPublicados({ JWT_SECRET: 'una-clave-propia-larga', SOCKET_SECRET: 'otra-clave-propia' }), []);
    // El valor público del socket es el que el propio código usaba como respaldo.
    const respaldo = require('node:fs').readFileSync(require.resolve('../../instance-manager/index.js'), 'utf8')
        .match(/process\.env\.SOCKET_SECRET \|\| '([^']+)'/)[1];
    assert.deepStrictEqual(secretosPublicados({ SOCKET_SECRET: respaldo }), ['SOCKET_SECRET']);
});
