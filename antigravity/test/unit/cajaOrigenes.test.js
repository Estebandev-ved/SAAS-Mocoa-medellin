// La pantalla de la caja inicia sesión contra esta API: su dominio tiene que estar permitido, y solo ese.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedOrigin, origenesDeLaCaja } = require('../../api/middleware/security');

test('salen de CAJA_URL y CAJA_ORIGENES, sin rutas ni valores raros', () => {
    const env = { CAJA_URL: 'https://caja.ejemplo.co/', CAJA_ORIGENES: ' https://ejemplo.co/app , no-es-url, ,ftp://x.co' };
    assert.deepEqual(origenesDeLaCaja(env), ['https://caja.ejemplo.co', 'https://ejemplo.co']);
    assert.deepEqual(origenesDeLaCaja({}), []);
});

test('en producción se acepta la caja y no un dominio parecido', () => {
    const antes = { ...process.env };
    try {
        process.env.NODE_ENV = 'production';
        process.env.CAJA_URL = 'https://caja.ejemplo.co';
        process.env.CAJA_ORIGENES = '';
        assert.equal(isAllowedOrigin('https://caja.ejemplo.co'), true);
        assert.equal(isAllowedOrigin('https://caja.ejemplo.co.malo.com'), false);
        assert.equal(isAllowedOrigin('http://caja.ejemplo.co'), false);
    } finally {
        process.env = antes;
    }
});
