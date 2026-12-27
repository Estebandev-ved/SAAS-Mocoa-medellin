const test = require('node:test');
const assert = require('node:assert');
const axios = require('axios');

process.env.EFIPAY_ACCESS_TOKEN = 'token';
process.env.EFIPAY_OFFICE_ID = '1';
process.env.EFIPAY_WEBHOOK_TOKEN = 'token-de-prueba';

const { asegurarAvisoEnPlanes, urlDeAviso } = require('../../api/services/efipayPlanes');

const URL_PROPIA = 'https://api.ejemplo.test/api/webhook/efipay';

// Cambia axios y el entorno solo durante la prueba.
async function conEfipay({ plan, guardado, env = {} }, fn) {
    const { get, put } = axios;
    const antes = { ...process.env };
    const cambios = [];
    axios.get = async () => ({ data: plan });
    axios.put = async (ruta, cuerpo) => {
        cambios.push({ ruta, cuerpo });
        return { data: guardado || { saved: true, plan: { resultUrls: cuerpo.advanced_options.result_urls } } };
    };
    Object.assign(process.env, { NODE_ENV: 'production', API_PUBLIC_URL: 'https://api.ejemplo.test' }, env);
    delete process.env.RAILWAY_PUBLIC_DOMAIN;
    if (env.RAILWAY_PUBLIC_DOMAIN) process.env.RAILWAY_PUBLIC_DOMAIN = env.RAILWAY_PUBLIC_DOMAIN;
    try {
        return await fn(cambios);
    } finally {
        axios.get = get;
        axios.put = put;
        process.env = antes;
    }
}

test('pone la dirección en los 5 planes y no envía nada más', async () => {
    await conEfipay({ plan: { id: 'p' } }, async (cambios) => {
        assert.deepStrictEqual(await asegurarAvisoEnPlanes(), { puesta: 5 });
        assert.strictEqual(cambios.length, 5);
        for (const c of cambios) assert.deepStrictEqual(c.cuerpo, { advanced_options: { result_urls: { webhook: URL_PROPIA } } });
    });
});

test('no vuelve a escribir si ya está, ni pisa otra dirección', async () => {
    await conEfipay({ plan: { resultUrls: { webhook: URL_PROPIA } } }, async (cambios) => {
        assert.deepStrictEqual(await asegurarAvisoEnPlanes(), { ya_estaba: 5 });
        assert.strictEqual(cambios.length, 0);
    });
    await conEfipay({ plan: { advanced_options: { result_urls: { webhook: 'https://otra.test/aviso' } } } }, async (cambios) => {
        assert.deepStrictEqual(await asegurarAvisoEnPlanes(), { tiene_otra: 5 });
        assert.strictEqual(cambios.length, 0);
    });
});

test('avisa si Efipay no muestra la dirección guardada', async () => {
    await conEfipay({ plan: {}, guardado: { saved: true, plan: { resultUrls: null } } }, async () => {
        assert.deepStrictEqual(await asegurarAvisoEnPlanes(), { sin_confirmar: 5 });
    });
});

test('fuera de producción, sin https o sin clave de firma no toca los planes', async () => {
    for (const env of [{ NODE_ENV: 'development' }, { API_PUBLIC_URL: 'http://localhost:3002' }, { EFIPAY_WEBHOOK_TOKEN: '' }]) {
        await conEfipay({ plan: {}, env }, async (cambios) => {
            assert.strictEqual(await asegurarAvisoEnPlanes(), null);
            assert.strictEqual(cambios.length, 0);
        });
    }
});

test('el dominio propio de Railway manda sobre la variable escrita a mano', () => {
    assert.strictEqual(urlDeAviso({ RAILWAY_PUBLIC_DOMAIN: 'mia.up.railway.app', API_PUBLIC_URL: 'https://ajena.test' }), 'https://mia.up.railway.app/api/webhook/efipay');
    assert.strictEqual(urlDeAviso({ API_PUBLIC_URL: 'http://ajena.test' }), null);
    assert.strictEqual(urlDeAviso({}), null);
});
