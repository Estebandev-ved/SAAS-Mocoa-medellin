// Las rutas /internal/* del gestor de bots solo atienden a quien trae la clave compartida.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '../..');
const GESTOR = path.join(RAIZ, 'instance-manager');

// Base en memoria con lo único que usa la clave (y lo que mira el envío de WhatsApp).
const filas = new Map();
let inserciones = 0;
const db = {
    async execute(sql, p = []) {
        const q = sql.replace(/\s+/g, ' ').trim();
        if (q.startsWith('SELECT datos FROM platform_config')) return [filas.has(p[0]) ? [{ datos: filas.get(p[0]) }] : []];
        if (q.startsWith('INSERT IGNORE INTO platform_config')) {
            if (!filas.has(p[0])) { filas.set(p[0], p[1]); inserciones += 1; }
            return [{ affectedRows: 1 }];
        }
        if (q.startsWith('SELECT suspendido')) return [[{ suspendido: 0 }]];
        return [[]];
    },
};

const poner = (id, exportado) => { require.cache[id] = { id, filename: id, loaded: true, exports: exportado }; };
poner(require.resolve('../../db/config'), db);

const { claveInterna, exigirClaveInterna, CABECERA } = require('../../db/claveInterna');

// El gestor de verdad (sus rutas), con los bots y el socket de mentira.
const llamadas = [];
const anotar = (nombre) => async (...args) => { llamadas.push([nombre, ...args]); };
const stub = (ruta, exportado) => poner(require.resolve(path.join(GESTOR, ruta)), exportado);
stub('InstanceManager', {
    startInstance: anotar('start'), stopInstance: anotar('stop'),
    sendMessage: anotar('message'), sendButtons: anotar('buttons'), sendImage: anotar('image'),
    getAllInstances: () => [], getStatus: () => ({ connected: false }), getInstanceCount: () => 0,
});
stub('handlers/messageHandler', { handleMessage: async () => {} });
stub('monitor', { getStats: () => ({}), start() {}, stop() {} });
stub('socketEmitter', { setSocketIO() {} });
stub('subscriptionNotifier', class {});
stub('providers/CloudApiProvider', { firmaValida: () => false, despachar: async () => {} });
poner(require.resolve('socket.io-client', { paths: [GESTOR] }), { io: () => ({ on() {} }) });

const RUTAS = [
    ['POST', '/internal/start/1'],
    ['POST', '/internal/stop/1'],
    ['GET', '/internal/status/all'],
    ['GET', '/internal/status/1'],
    ['POST', '/internal/message'],
    ['POST', '/internal/buttons'],
    ['POST', '/internal/image'],
    ['POST', '/Internal/message'], // Express no distingue mayúsculas: la puerta tampoco
];

test('la clave se crea una sola vez, queda en la base y no es adivinable', async () => {
    const [a, b] = await Promise.all([claveInterna(), claveInterna()]);
    assert.equal(a, b);
    assert.match(a, /^[0-9a-f]{64}$/);
    assert.equal(inserciones, 1);
    assert.equal(JSON.parse(filas.get('clave_interna')).clave, a);
});

test('el gestor rechaza todo /internal sin la clave correcta y atiende con ella; /health sigue público', async (t) => {
    const { app } = require('../../instance-manager/index');
    const servidor = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    t.after(() => servidor.close());
    const base = `http://127.0.0.1:${servidor.address().port}`;
    const pedir = (metodo, ruta, clave) => fetch(base + ruta, {
        method: metodo,
        headers: { 'Content-Type': 'application/json', ...(clave === undefined ? {} : { [CABECERA]: clave }) },
        body: metodo === 'POST' ? '{}' : undefined,
    });

    const buena = await claveInterna();
    for (const [metodo, ruta] of RUTAS) {
        assert.equal((await pedir(metodo, ruta)).status, 401, `${ruta} sin clave`);
        assert.equal((await pedir(metodo, ruta, 'secreto_interno_antigravity')).status, 401, `${ruta} con otra clave`);
        assert.equal((await pedir(metodo, ruta, `${buena.slice(0, -1)}x`)).status, 401, `${ruta} casi igual`);
    }
    assert.equal(llamadas.length, 0, 'nada llegó a los bots');

    for (const [metodo, ruta] of RUTAS) assert.equal((await pedir(metodo, ruta, buena)).status, 200, `${ruta} con la clave`);
    assert.ok(llamadas.some(([n]) => n === 'message'));
    assert.equal((await pedir('GET', '/health')).status, 200);

    // Quien envía de verdad desde la API manda la clave y pasa.
    process.env.INSTANCE_MANAGER_URL = base;
    const { enviarWhatsAppDetalle } = require('../../api/services/automationsService');
    llamadas.length = 0;
    assert.deepEqual(await enviarWhatsAppDetalle(1, '573001112233', 'hola'), { ok: true });
    assert.deepEqual(await enviarWhatsAppDetalle(1, '573001112233', 'hola', 'https://x.co/a.png'), { ok: true });
    assert.deepEqual(llamadas.map(([n]) => n), ['message', 'image']);
});

test('si no se puede comprobar la clave, no se atiende', async () => {
    let codigo = null;
    const res = { status(c) { codigo = c; return this; }, json() { return this; } };
    const error = console.error; console.error = () => {};
    try {
        await exigirClaveInterna(async () => { throw new Error('sin base'); })({ get: () => 'x' }, res, () => assert.fail('pasó'));
    } finally { console.error = error; }
    assert.equal(codigo, 503);
});

test('toda llamada de la API y de la cola a /internal lleva la clave', () => {
    const archivos = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const ruta = path.join(dir, e.name);
        if (e.isDirectory()) return e.name === 'node_modules' ? [] : archivos(ruta);
        return ruta.endsWith('.js') ? [ruta] : [];
    });
    let revisadas = 0;
    for (const archivo of [...archivos(path.join(RAIZ, 'api')), ...archivos(path.join(RAIZ, 'queue'))]) {
        const lineas = fs.readFileSync(archivo, 'utf8').split(/\r?\n/);
        lineas.forEach((linea, i) => {
            if (!linea.includes('}/internal/')) return;
            const fin = lineas.findIndex((l, j) => j >= i && l.trimEnd().endsWith(';'));
            const bloque = lineas.slice(i, (fin === -1 ? i : fin) + 1).join('\n');
            assert.ok(bloque.includes('cabeceraInterna'), `${path.relative(RAIZ, archivo)}:${i + 1} llama al gestor sin la clave`);
            revisadas += 1;
        });
    }
    assert.ok(revisadas >= 15, `solo se revisaron ${revisadas} llamadas`);
});

test('en una base sin la tabla, la crea y sigue', async () => {
    const ruta = require.resolve('../../db/claveInterna');
    delete require.cache[ruta]; // sin la clave que ya quedó en memoria
    let hayTabla = false;
    let clave = null;
    const nueva = {
        async execute(sql, p) {
            if (sql.startsWith('CREATE TABLE IF NOT EXISTS platform_config')) { hayTabla = true; return [{}]; }
            if (!hayTabla) throw Object.assign(new Error('no existe'), { code: 'ER_NO_SUCH_TABLE' });
            if (sql.startsWith('INSERT IGNORE')) { clave = p[1]; return [{}]; }
            return [clave ? [{ datos: clave }] : []];
        },
    };
    assert.match(await require(ruta).claveInterna(nueva), /^[0-9a-f]{64}$/);
    assert.ok(hayTabla);
});
