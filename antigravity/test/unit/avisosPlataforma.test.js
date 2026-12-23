// Avisos de la plataforma: número, textos, envío, respuestas de clientes, aviso de pagos y rutas del admin.
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'solo-para-esta-prueba';

// ===== Base de datos en memoria (se pone antes de cargar nada que la use) =====

const estado = { config: null, negocios: [], notificaciones: [] };

const db = {
    async execute(sql, p = []) {
        const q = sql.replace(/\s+/g, ' ').trim();
        const copia = (lista) => [lista.map((x) => ({ ...x }))];
        const porId = (id) => estado.negocios.filter((n) => n.id === Number(id));
        if (q.startsWith('SELECT datos FROM platform_config')) {
            const datos = p[0] === 'clave_interna' ? { clave: 'clave-de-prueba' } : estado.config;
            return [datos ? [{ datos }] : []];
        }
        if (q.startsWith('INSERT INTO platform_config')) { estado.config = p[1]; return [{ affectedRows: 1 }]; }
        if (q.startsWith('SELECT id, nombre, email_dueno as email')) return copia(porId(p[0]));
        if (q.startsWith('SELECT email_dueno, whatsapp') || q.startsWith('SELECT nombre, email_dueno')) return copia(porId(p[0]));
        if (q.startsWith("SELECT id, email_dueno, whatsapp, numero_whatsapp FROM negocios WHERE rol IN")) {
            return copia(estado.negocios.filter((n) => n.rol === 'admin'));
        }
        if (q.startsWith('SELECT n.id, n.nombre, n.email_dueno')) return copia(estado.negocios.filter((n) => n.rol === 'negocio' && n.id !== p[0]));
        if (q.startsWith('SELECT n.id, n.nombre, n.whatsapp')) {
            return [estado.notificaciones
                .filter((x) => ['renovacion_plan', 'cobro_fallido', 'aviso_admin'].includes(x.tipo) && x.negocio_id !== p[0])
                .map((x) => ({ ...porId(x.negocio_id)[0], datos: x.datos }))];
        }
        if (q.startsWith('INSERT INTO notificaciones')) {
            estado.notificaciones.push({ negocio_id: p[0], tipo: p[1], titulo: p[2], mensaje: p[3], datos: p[4] });
            return [{ affectedRows: 1 }];
        }
        return [[]];
    },
};

const idDb = require.resolve('../../db/config');
require.cache[idDb] = { id: idDb, filename: idDb, loaded: true, exports: db };

const express = require('express');
const jwt = require('jsonwebtoken');
const avisos = require('../../api/services/avisosPlataforma');
const eco = require('../../instance-manager/services/ecoBots');
const renovacion = require('../../api/services/renovacion');
const rutas = require('../../api/routes/adminAvisos');

function sembrar(config = null) {
    estado.config = config ? JSON.stringify(config) : null;
    estado.notificaciones = [];
    const base = { activo: 1, suspendido: 0, plan: 'starter', suscripcion_activa: 1, suscripcion_inicio: null, suscripcion_fin: null, trial_hasta: null, numero_whatsapp: null };
    estado.negocios = [
        { ...base, id: 1, rol: 'admin', nombre: 'Dueño', email_dueno: 'dueno@x.co', whatsapp: '+573001112233' },
        { ...base, id: 2, rol: 'negocio', nombre: 'Ana', email_dueno: 'ana@x.co', whatsapp: '3102223344', suscripcion_fin: new Date(Date.now() + 2 * 86400000) },
        { ...base, id: 3, rol: 'negocio', nombre: 'Beto', email_dueno: 'beto@x.co', whatsapp: null },
    ];
}

// Cómo quedan las notificaciones que escribe automationsService.
const registrar = async (negocioId, tipo, titulo, mensaje, referencia, datos) => {
    estado.notificaciones.push({ negocio_id: negocioId, tipo, titulo, mensaje, datos: JSON.stringify({ referencia_id: referencia, ...datos }) });
};

// ===== Utilidades =====

test('normalizarTelefono acepta celulares colombianos y descarta el de las cuentas demo', () => {
    assert.equal(avisos.normalizarTelefono('300 111-2233'), '573001112233');
    assert.equal(avisos.normalizarTelefono('+57 300 1112233'), '573001112233');
    assert.equal(avisos.normalizarTelefono('0057 3001112233'), '573001112233');
    assert.equal(avisos.normalizarTelefono('+573000000000'), null);
    assert.equal(avisos.normalizarTelefono('12345'), null);
    assert.equal(avisos.normalizarTelefono(null), null);
});

test('rellenar cambia las variables conocidas y no deja «Hola ,»', () => {
    assert.equal(avisos.rellenar('Hola {nombre}, {que} vence en {dias} días {otra}', { nombre: '', que: 'tu plan', dias: 3 }),
        'Hola, tu plan vence en 3 días {otra}');
});

test('la configuración se guarda por partes, ignora basura y no se pisa si no se puede leer', async () => {
    sembrar();
    assert.equal((await avisos.leerConfig()).solo_avisos, true);
    await avisos.guardarConfig({ etapas: { ultimo: false }, remitente_id: 1, canal_correo: 'no', inventado: 1 });
    const c = await avisos.leerConfig();
    assert.equal(c.etapas.ultimo, false);
    assert.equal(c.etapas.vencio, true);
    assert.equal(c.remitente_id, 1);
    assert.equal(c.canal_correo, true);
    assert.equal(c.inventado, undefined);

    const rota = { execute: async () => { throw new Error('sin base'); } };
    const avisar = console.warn; console.warn = () => {};
    try {
        assert.equal((await avisos.leerConfig(rota)).remitente_id, null);
        await assert.rejects(avisos.guardarConfig({ canal_correo: false }, rota));
    } finally { console.warn = avisar; }
});

// ===== Envío =====

test('el aviso sale del número de la plataforma; solo cae al bot del negocio si el número está desconectado', async () => {
    const negocio = { id: 2, whatsapp: '3102223344' };
    const usados = [];
    const con = (respuestas) => ({ config: { remitente_id: 1 }, enviar: async (id) => { usados.push(id); return respuestas[id]; } });

    assert.deepEqual(await avisos.enviarWhatsAppACliente(negocio, 'hola', con({ 1: { ok: true } })), { ok: true, via: 'plataforma' });
    assert.equal((await avisos.enviarWhatsAppACliente(negocio, 'hola', con({ 1: { ok: false, motivo: 'no_conectado' }, 2: { ok: true } }))).via, 'negocio');
    usados.length = 0;
    assert.equal((await avisos.enviarWhatsAppACliente(negocio, 'hola', con({ 1: { ok: false, motivo: 'timeout' } }))).ok, false);
    assert.deepEqual(usados, [1], 'con timeout el mensaje pudo salir: no se repite por otro lado');
    assert.equal((await avisos.enviarWhatsAppACliente({ id: 3 }, 'hola', con({}))).motivo, 'sin_numero');
    assert.equal((await avisos.enviarWhatsAppACliente(negocio, 'hola', { config: { remitente_id: null }, soloPlataforma: true })).motivo, 'sin_remitente');
});

test('el envío a mano rellena cada mensaje, hace pausa entre WhatsApps y deja el resultado de cada uno', async () => {
    sembrar();
    const correos = [];
    const esperas = [];
    const r = await avisos.enviarAVarios(
        { negocios: estado.negocios.slice(1).map((n) => ({ ...n, valores: {} })), canales: ['whatsapp', 'correo'], asunto: 'Hola {nombre}', mensaje: 'Renueva {nombre}: {enlace}', config: { remitente_id: 1 } },
        {
            enviarCorreo: async (m) => { correos.push(m); return { ok: true }; },
            registrarNotificacion: registrar,
            enviar: async () => ({ ok: true }),
            esperar: async (ms) => { esperas.push(ms); },
            url: 'https://x.co/suscripcion',
        });
    assert.deepEqual([r.total, r.hechos, r.correo, r.whatsapp, r.fallidos, r.en_curso], [2, 2, 2, 1, 0, false]);
    assert.equal(correos[0].asunto, 'Hola Ana');
    assert.equal(correos[0].texto, 'Renueva Ana: https://x.co/suscripcion');
    assert.equal(esperas.length, 1);
    assert.ok(esperas[0] >= 5000);
    assert.equal(JSON.parse(estado.notificaciones[1].datos).motivo_whatsapp, 'sin_numero');
});

test('a un cliente vencido el envío a mano le agrega su enlace de Efipay, aunque el texto no lo pida', async () => {
    sembrar();
    const correos = [];
    const whatsapps = [];
    const vencida = { ...estado.negocios[1], valores: {}, link_pago: 'https://pagos.example/plan' };
    await avisos.enviarAVarios(
        { negocios: [vencida], canales: ['whatsapp', 'correo'], asunto: 'Tu plan', mensaje: 'Hola {nombre}', config: { remitente_id: 1 } },
        {
            enviarCorreo: async (m) => { correos.push(m); return { ok: true }; },
            registrarNotificacion: registrar,
            enviar: async (...a) => { whatsapps.push(a); return { ok: true }; },
            esperar: async () => {},
            url: 'https://x.co/suscripcion',
        });
    const esperado = `Hola Ana\n\nPaga aquí: https://pagos.example/plan\n\nPaga con el correo ${vencida.email_dueno} para que tu cuenta se active sola.`;
    assert.equal(correos[0].texto, esperado);
    assert.equal(whatsapps[0][2], esperado);
    assert.match(correos[0].html, /href="https:\/\/pagos\.example\/plan"[^>]*>Pagar con Efipay</);
});

// ===== Respuestas de clientes =====

async function conAvisoEnviado(config) {
    sembrar(config);
    await registrar(2, 'renovacion_plan', 't', 'm', 'r', { enviado_whatsapp: true });
}

test('en el número de la plataforma, con «solo avisos», el bot no le contesta a nadie y anota las respuestas', async () => {
    await conAvisoEnviado({ remitente_id: 1, solo_avisos: true });
    assert.equal(await avisos.atenderEntrante(1, '573119998877', 'hola'), true);
    assert.equal(estado.notificaciones.length, 1, 'de un desconocido no se guarda nada');
    assert.equal(await avisos.atenderEntrante(1, '573102223344', 'ya pago'), true);
    assert.equal(estado.notificaciones.at(-1).tipo, 'respuesta_aviso');
    assert.equal(estado.notificaciones.at(-1).negocio_id, 1);
    assert.equal(await avisos.atenderEntrante(2, '573119998877', 'hola'), false, 'los demás bots siguen igual');
});

test('si además es bot de ventas, solo se calla con los clientes que responden un aviso (salvo que se pida IA)', async () => {
    await conAvisoEnviado({ remitente_id: 1, solo_avisos: false });
    assert.equal(await avisos.atenderEntrante(1, '573119998877', 'precio?'), false);
    assert.equal(await avisos.atenderEntrante(1, '573102223344', 'ok'), true);
    await conAvisoEnviado({ remitente_id: 1, solo_avisos: false, bot_responde: true });
    assert.equal(await avisos.atenderEntrante(1, '573102223344', 'ok'), false);
});

test('un aviso que manda un bot a otro bot se reconoce como eco, pero no para siempre', () => {
    eco.registrar('573001112233', '+573102223344', 'vence tu plan', 1000);
    assert.equal(eco.esEco('573001112233', '573102223344', 'vence tu plan', 2000), true);
    assert.equal(eco.esEco('573001112233', '573102223344', 'otro texto', 2000), false);
    assert.equal(eco.esEco('573102223344', '573001112233', 'vence tu plan', 2000), false);
    assert.equal(eco.esEco('573001112233', '573102223344', 'vence tu plan', 1000 + eco.VENTANA_MS + 1), false);
});

// ===== Avisos de pagos al dueño =====

function depsPago() {
    const salidas = { correos: [], whatsapps: [], push: [] };
    return {
        salidas,
        deps: {
            db,
            automatizaciones: {
                yaSeNotifico: async (id, tipo, ref) => estado.notificaciones.some((x) => x.tipo === tipo && x.negocio_id === id && JSON.parse(x.datos).referencia_id === ref),
                registrarNotificacion: registrar,
            },
            enviarCorreo: async (m) => { salidas.correos.push(m); return { ok: true }; },
            enviar: async (id, numero, texto) => { salidas.whatsapps.push([id, numero, texto]); return { ok: true }; },
            push: async (...a) => { salidas.push.push(a); },
        },
    };
}

test('cuando entra un pago le llega al dueño una sola vez, por correo, WhatsApp y panel', async () => {
    sembrar({ remitente_id: 1, pagos_telefono: '320 555 6677' });
    const { salidas, deps } = depsPago();
    const pago = { negocioId: 2, plan: 'starter', monto: 150000, factura: 'F-1' };
    assert.equal((await avisos.avisarPago(pago, deps)).ok, true);
    assert.equal((await avisos.avisarPago(pago, deps)).motivo, 'repetido');
    assert.equal(salidas.correos.length, 1);
    assert.equal(salidas.correos[0].para, 'dueno@x.co');
    assert.deepEqual(salidas.whatsapps[0].slice(0, 2), [1, '+573205556677']);
    assert.match(salidas.whatsapps[0][2], /Ana \(ana@x\.co\) pagó \$150\.000/);
    assert.equal(salidas.push.length, 1);
});

test('con el aviso de pagos apagado no sale nada, y un fallo al avisar no rompe el cobro', async () => {
    sembrar({ remitente_id: 1, avisar_pagos: false });
    const { salidas, deps } = depsPago();
    assert.equal((await avisos.avisarPago({ negocioId: 2, plan: 'starter', monto: 1, factura: 'F-2' }, deps)).motivo, 'apagado');
    assert.equal(salidas.correos.length, 0);

    const error = console.error; console.error = () => {};
    try {
        const rota = { execute: async () => { throw new Error('sin base'); } };
        assert.equal((await avisos.avisarPago({ negocioId: 2 }, { db: rota })).ok, false);
    } finally { console.error = error; }
});

// ===== Avisos automáticos con la configuración del admin =====

test('las renovaciones respetan las etapas apagadas, los canales y el texto propio', async () => {
    const ahora = new Date();
    const negocios = [{ id: 2, nombre: 'Ana', email_dueno: 'ana@x.co', whatsapp: '3102223344', plan: 'starter', suscripcion_activa: 1, suscripcion_inicio: null, suscripcion_fin: new Date(ahora.getTime() + 2.5 * 86400000) }];
    const correr = async (config) => {
        const salidas = { correos: [], whatsapps: [] };
        await renovacion.revisarRenovaciones({
            db: { execute: async (sql) => [sql.includes('FROM negocios') ? negocios : []] },
            yaSeNotifico: async () => false,
            registrarNotificacion: async () => {},
            enviarCorreo: async (m) => { salidas.correos.push(m); return { ok: true }; },
            enviarWhatsApp: async (...a) => { salidas.whatsapps.push(a); return true; },
            urlApp: 'https://x.co/suscripcion', ahora: () => ahora, config,
        });
        return salidas;
    };
    const apagada = await correr({ etapas: { faltan_3: false } });
    assert.equal(apagada.correos.length + apagada.whatsapps.length, 0);

    const propia = await correr({ canal_correo: false, plantillas: { faltan_3: '{nombre}, quedan {dias} días de {plan}' } });
    assert.equal(propia.correos.length, 0);
    assert.match(propia.whatsapps[0][2], /⏰ Ana, quedan 3 días de /);
});

// ===== Rutas del admin =====

test('las rutas solo dejan pasar al admin, validan y no envían sin WhatsApp conectado', async (t) => {
    sembrar();
    const app = express();
    app.use(express.json());
    app.use('/api/admin/avisos', rutas);
    const servidor = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
    const base = `http://127.0.0.1:${servidor.address().port}/api/admin/avisos`;

    const gestor = { llamadas: [], conectado: false };
    const real = global.fetch;
    global.fetch = async (url, opciones) => {
        if (!String(url).includes('/internal/')) return real(url, opciones);
        gestor.llamadas.push(String(url).replace(/^.*\/internal\//, ''));
        return { ok: true, json: async () => ({ connected: gestor.conectado }) };
    };
    t.after(() => { global.fetch = real; servidor.close(); });

    const pedir = async (ruta, { como = 1, metodo = 'GET', cuerpo } = {}) => {
        const r = await real(base + ruta, {
            method: metodo,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt.sign({ negocio_id: como }, process.env.JWT_SECRET)}` },
            body: cuerpo && JSON.stringify(cuerpo),
        });
        return { status: r.status, json: await r.json() };
    };

    assert.equal((await pedir('/', { como: 2 })).status, 403);
    assert.equal((await pedir('/config', { metodo: 'PUT', cuerpo: { pagos_correo: 'no-es-correo' } })).status, 400);
    assert.equal((await pedir('/config', { metodo: 'PUT', cuerpo: { pagos_telefono: '123' } })).status, 400);

    const envio = { canales: ['whatsapp'], negocio_ids: [2], mensaje: 'hola' };
    assert.equal((await pedir('/enviar', { metodo: 'POST', cuerpo: envio })).status, 409);
    assert.equal((await pedir('/conectar', { metodo: 'POST', cuerpo: { solo_avisos: true } })).status, 200);
    assert.ok(gestor.llamadas.includes('start/1'));
    assert.equal((await pedir('/enviar', { metodo: 'POST', cuerpo: envio })).status, 409, 'configurado pero sin conectar');
    assert.equal((await pedir('/enviar', { metodo: 'POST', cuerpo: { ...envio, mensaje: '' } })).status, 400);

    const lista = (await pedir('/clientes')).json.clientes;
    assert.deepEqual(lista.map((c) => [c.id, c.telefono]), [[2, '573102223344'], [3, null]]);
    assert.equal(lista[0].whatsapp, undefined);

    assert.equal((await pedir('/desactivar', { metodo: 'POST' })).status, 200);
    assert.ok(gestor.llamadas.includes('stop/1'), 'un número de solo avisos se apaga al dejar de usarlo');
    assert.equal((await avisos.leerConfig()).remitente_id, null);
});
