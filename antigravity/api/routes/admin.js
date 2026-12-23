const express = require('express');
const router = express.Router();
const db = require('../../db/config');
const { verificarAuth } = require('../middleware/auth');
const { verificarAdmin } = require('../middleware/admin');
const { asegurarTablaProspectos } = require('../../db/prospectosTabla');
const regaloPlan = require('../services/regaloPlan');
const cuentas = require('../services/adminCuentas');
const { estaSuspendido, esAdmin } = require('../services/suspension');
const { usaCaja, leerVentasDeCaja } = require('./caja');
const { PLAN_ORDER, getPlan, getPlanFeatures } = require('../../config/planConfig');

const { cabeceraInterna } = require('../../db/claveInterna');
const INSTANCE_MANAGER_URL = process.env.INSTANCE_MANAGER_URL || 'http://localhost:3001';

// Precios desde la fuente única (antes estaban copiados aquí y faltaban Emprendedor y Universitario en el MRR).
const PRECIOS_PLAN = Object.fromEntries(Object.values(require('../../config/planConfig').PLANS).map((p) => [p.id, p.price]));

// Planes que incluyen el bot: a los de caja no se les puede marcar como "inactivos" por no recibir mensajes.
const PLANES_CON_BOT = PLAN_ORDER.filter((p) => getPlanFeatures(p).botVentas);
const SQL_PLANES_CON_BOT = PLANES_CON_BOT.map((p) => `'${p}'`).join(', ');

// Errores con `status` (validaciones) se muestran tal cual; el resto se registra y sale un mensaje genérico.
function responderError(res, error, contexto, generico) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(`[Admin] ${contexto}:`, error.message);
    return res.status(500).json({ error: generico });
}

router.use(verificarAuth);
router.use(verificarAdmin);

router.get('/negocios', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 2000);
        const offset = (page - 1) * limit;
        const buscar = req.query.search || req.query.buscar || '';
        const plan = req.query.plan;
        const estado = req.query.estado;

        // También aparece tu propia cuenta de admin: tu negocio vive en esa misma cuenta y así puedes darle plan.
        let whereClause = "(n.rol = 'negocio' OR n.id = ?)";
        let params = [req.negocioId];

        if (buscar) {
            whereClause += ' AND (n.nombre LIKE ? OR n.email_dueno LIKE ?)';
            params.push(`%${buscar}%`, `%${buscar}%`);
        }

        if (plan) {
            whereClause += ' AND n.plan = ?';
            params.push(plan);
        }

        const porEstado = {
            activos: cuentas.SQL.activa,
            activo: cuentas.SQL.activa,
            trial: cuentas.SQL.trial,
            vencidos: cuentas.SQL.vencida,
        }[estado];
        if (porEstado) {
            whereClause += ` AND n.suspendido = 0 AND ${porEstado}`;
        } else if (estado === 'suspendidos') {
            whereClause += ' AND n.suspendido = 1';
        }

        const [negocios] = await db.execute(
            `SELECT n.id, n.nombre, n.email_dueno, n.plan, n.whatsapp_conectado,
                    n.suscripcion_activa, n.suspendido, n.ciudad, n.created_at,
                    n.trial_hasta, n.suscripcion_inicio, n.suscripcion_fin, n.rol,
                    (SELECT COUNT(*) FROM clientes WHERE negocio_id = n.id) as total_clientes,
                    (SELECT COUNT(*) FROM pedidos WHERE negocio_id = n.id) as total_pedidos,
                    (SELECT COALESCE(SUM(total), 0) FROM pedidos WHERE negocio_id = n.id) as total_ventas
             FROM negocios n
             WHERE ${whereClause}
             ORDER BY n.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        const [countResult] = await db.execute(
            `SELECT COUNT(*) as total FROM negocios n WHERE ${whereClause}`,
            params
        );

        const total = countResult[0]?.total || 0;

        res.json({
            negocios: negocios.map(({ rol, ...n }) => ({
                ...n,
                ...cuentas.estadoDe(n),
                es_mi_cuenta: n.id === req.negocioId,
                es_admin: esAdmin(rol),
            })),
            total,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error('[Admin] Error negocios:', error);
        res.status(500).json({ error: 'Error al obtener negocios' });
    }
});

const COLS_CAJA = 'id, nombre, email_dueno, plan';

// Ventas de caja de todos los negocios que la usan (de a pocos, para no saturar la caja).
router.get('/ventas-caja', async (req, res) => {
    try {
        const [filas] = await db.execute(`SELECT ${COLS_CAJA} FROM negocios ORDER BY created_at DESC`);
        const conCaja = filas.filter((n) => usaCaja(n));
        const negocios = [];
        for (let i = 0; i < conCaja.length; i += 5) {
            negocios.push(...await Promise.all(conCaja.slice(i, i + 5).map(async (n) => {
                const base = { id: n.id, nombre: n.nombre, email: n.email_dueno, plan: n.plan };
                try {
                    const v = await leerVentasDeCaja(n, req.query);
                    return { ...base, ...v.totales, ultimaVenta: v.ultimaVenta };
                } catch (error) {
                    console.error(`[Admin] Caja del negocio ${n.id}:`, error.message);
                    return { ...base, ventas: 0, unidades: 0, error: 'No se pudo leer su caja' };
                }
            })));
        }
        negocios.sort((a, b) => b.ventas - a.ventas);
        const total = negocios.reduce((s, n) => ({
            ventas: s.ventas + n.ventas,
            unidades: s.unidades + n.unidades,
            ganancia: s.ganancia + (n.ganancia || 0),
        }), { ventas: 0, unidades: 0, ganancia: 0 });
        res.json({ negocios, total });
    } catch (error) {
        console.error('[Admin] Error ventas de caja:', error);
        res.status(500).json({ error: 'Error al obtener las ventas de la caja' });
    }
});

router.get('/negocios/:id/ventas-caja', async (req, res) => {
    try {
        const [filas] = await db.execute(`SELECT ${COLS_CAJA} FROM negocios WHERE id = ?`, [req.params.id]);
        if (!filas[0]) return res.status(404).json({ error: 'Negocio no encontrado' });
        if (!usaCaja(filas[0])) return res.json({ usaCaja: false });
        res.json({ usaCaja: true, ...await leerVentasDeCaja(filas[0], req.query) });
    } catch (error) {
        console.error('[Admin] Error ventas de caja:', error.message);
        res.status(502).json({ error: 'No pudimos leer la caja de este negocio' });
    }
});

router.get('/negocios/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const [negocio] = await db.execute(
            `SELECT n.*,
                    (SELECT COUNT(*) FROM clientes WHERE negocio_id = n.id) as total_clientes,
                    (SELECT COUNT(*) FROM pedidos WHERE negocio_id = n.id) as total_pedidos,
                    (SELECT COALESCE(SUM(total), 0) FROM pedidos WHERE negocio_id = n.id) as total_ventas,
                    (SELECT COUNT(*) FROM agente_logs WHERE negocio_id = n.id) as total_interacciones_ia
             FROM negocios n
             WHERE n.id = ? AND (n.rol = 'negocio' OR n.id = ?)`,
            [id, req.negocioId]
        );

        if (negocio.length === 0) {
            return res.status(404).json({ error: 'Negocio no encontrado' });
        }

        // El detalle sale de `SELECT n.*`: nada de contraseñas, llaves ni tokens al navegador.
        for (const columna of Object.keys(negocio[0])) {
            if (/password|token|secret|totp|backup_code|api_key/i.test(columna) && columna !== 'total_interacciones_ia') delete negocio[0][columna];
        }

        const [pedidos] = await db.execute(
            `SELECT id, numero_pedido, total, estado, created_at FROM pedidos WHERE negocio_id = ? ORDER BY created_at DESC LIMIT 10`,
            [negocio[0].id]
        );

        res.json({
            ...negocio[0],
            ...cuentas.estadoDe(negocio[0]),
            es_mi_cuenta: negocio[0].id === req.negocioId,
            es_admin: esAdmin(negocio[0].rol),
            conversaciones_recientes: [],
            pedidos_recientes: pedidos
        });
    } catch (error) {
        console.error('[Admin] Error negocio:', error);
        res.status(500).json({ error: 'Error al obtener negocio' });
    }
});

router.put('/negocios/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { plan, suspended, suspendido_razon } = req.body || {};
        if (plan === undefined && suspended === undefined) {
            return res.status(400).json({ error: 'No se proporcionaron campos para actualizar' });
        }

        let resultado = {};
        if (suspended !== undefined) await cuentas.cambiarSuspension(id, !!suspended, suspendido_razon);
        if (plan !== undefined) resultado = await cuentas.cambiarPlan(id, plan, req.negocioId);

        res.json({ success: true, mensaje: 'Negocio actualizado', avisos: [], ...resultado });
    } catch (error) {
        responderError(res, error, 'Error actualizando negocio', 'Error al actualizar negocio');
    }
});

router.get('/estadisticas', async (req, res) => {
    try {
        const [totalNegocios] = await db.execute(
            `SELECT COUNT(*) as total FROM negocios WHERE rol = 'negocio'`
        );

        // Activos = hoy pueden usar la plataforma (prueba, plan vigente o cancelado que aún no vence).
        const [negociosActivos] = await db.execute(
            `SELECT COUNT(*) as total FROM negocios n
             WHERE n.rol = 'negocio' AND n.suspendido = 0 AND ${cuentas.SQL.conAcceso}`
        );

        // MRR: solo quienes pagan. Antes sumaba el precio de todas las cuentas, hasta las vencidas.
        const [pagandoPorPlan] = await db.execute(
            `SELECT n.plan, COUNT(*) as total FROM negocios n
             WHERE n.rol = 'negocio' AND n.suspendido = 0 AND ${cuentas.SQL.pagando} GROUP BY n.plan`
        );

        const [negociosNuevosMes] = await db.execute(
            `SELECT COUNT(*) as total FROM negocios
             WHERE rol = 'negocio' AND MONTH(created_at) = MONTH(CURRENT_DATE())
             AND YEAR(created_at) = YEAR(CURRENT_DATE())`
        );

        const [ventasMes] = await db.execute(
            `SELECT COALESCE(SUM(total), 0) as total FROM pedidos
             WHERE MONTH(created_at) = MONTH(CURRENT_DATE())
             AND YEAR(created_at) = YEAR(CURRENT_DATE())`
        );

        const [pedidosMes] = await db.execute(
            `SELECT COUNT(*) as total FROM pedidos
             WHERE MONTH(created_at) = MONTH(CURRENT_DATE())
             AND YEAR(created_at) = YEAR(CURRENT_DATE())`
        );

        const [negociosPorPlan] = await db.execute(
            `SELECT plan, COUNT(*) as total FROM negocios WHERE rol = 'negocio' GROUP BY plan`
        );

        const [whatsappConectados] = await db.execute(
            `SELECT COUNT(*) as total FROM negocios WHERE whatsapp_conectado = 1 AND rol = 'negocio'`
        );

        // Personas que dejaron sus datos (formulario /info y las que agrega el admin). Si la tabla
        // aún no existe se crea vacía; un fallo aquí no debe tumbar el resto del Resumen.
        let prospectos = { total: 0, nuevos: 0, esta_semana: 0, seguimientos: 0 };
        try {
            await asegurarTablaProspectos(db);
            const [[p]] = await db.execute(
                `SELECT COUNT(*) AS total,
                        COALESCE(SUM(estado = 'nuevo'), 0) AS nuevos,
                        COALESCE(SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)), 0) AS esta_semana,
                        COALESCE(SUM(proximo_seguimiento IS NOT NULL AND proximo_seguimiento <= CURDATE()
                                     AND estado NOT IN ('cliente','descartado')), 0) AS seguimientos
                 FROM prospectos`
            );
            prospectos = { total: Number(p.total), nuevos: Number(p.nuevos), esta_semana: Number(p.esta_semana), seguimientos: Number(p.seguimientos) };
        } catch (e) {
            console.error('[Admin] Prospectos en estadisticas:', e.code || e.message);
        }

        const mrr = pagandoPorPlan.reduce((acc, row) => acc + (PRECIOS_PLAN[row.plan] || 0) * row.total, 0);

        res.json({
            total_negocios: totalNegocios[0]?.total || 0,
            negocios_activos: negociosActivos[0]?.total || 0,
            negocios_nuevos_mes: negociosNuevosMes[0]?.total || 0,
            ventas_mes: parseFloat(ventasMes[0]?.total || 0),
            pedidos_mes: pedidosMes[0]?.total || 0,
            mrr,
            negocios_por_plan: negociosPorPlan.reduce((acc, row) => {
                acc[row.plan] = row.total;
                return acc;
            }, {}),
            whatsapp_conectados: whatsappConectados[0]?.total || 0,
            prospectos
        });
    } catch (error) {
        console.error('[Admin] Error estadisticas:', error);
        res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
});

router.get('/inteligencia', async (req, res) => {
    try {
        const [mensajesDiarios] = await db.execute(
            `SELECT DATE(created_at) as fecha, COUNT(*) as mensajes
             FROM mensajes
             WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
             GROUP BY DATE(created_at)`
        );
        const [pedidosDiarios] = await db.execute(
            `SELECT DATE(created_at) as fecha, COUNT(*) as pedidos
             FROM pedidos
             WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
             GROUP BY DATE(created_at)`
        );

        const fechaMap = {};
        const toKey = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
        mensajesDiarios.forEach(r => {
            const key = toKey(r.fecha);
            fechaMap[key] = { fecha: key, mensajes: r.mensajes, pedidos: 0 };
        });
        pedidosDiarios.forEach(r => {
            const key = toKey(r.fecha);
            if (!fechaMap[key]) fechaMap[key] = { fecha: key, mensajes: 0, pedidos: 0 };
            fechaMap[key].pedidos = r.pedidos;
        });
        const actividad_diaria = Object.values(fechaMap).sort((a, b) => a.fecha.localeCompare(b.fecha));

        const [ranking] = await db.execute(
            `SELECT n.id, n.nombre, n.plan,
                    (SELECT COUNT(*) FROM mensajes WHERE negocio_id = n.id AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)) as mensajes_7d
             FROM negocios n
             WHERE n.rol = 'negocio' AND n.suspendido = 0 AND n.plan IN (${SQL_PLANES_CON_BOT})
             ORDER BY mensajes_7d DESC`
        );

        const [negocios_inactivos] = await db.execute(
            `SELECT * FROM (
                SELECT n.id, n.nombre, n.plan, n.email_dueno,
                       (SELECT MAX(created_at) FROM mensajes WHERE negocio_id = n.id) as ultima_actividad
                FROM negocios n
                WHERE n.rol = 'negocio' AND n.suspendido = 0 AND n.plan IN (${SQL_PLANES_CON_BOT}) AND ${cuentas.SQL.conAcceso}
             ) t
             WHERE t.ultima_actividad IS NULL OR t.ultima_actividad < DATE_SUB(NOW(), INTERVAL 7 DAY)
             ORDER BY t.ultima_actividad IS NOT NULL, t.ultima_actividad ASC`
        );

        const [trials_por_vencer] = await db.execute(
            `SELECT n.id, n.nombre, n.email_dueno, n.plan, n.trial_hasta
             FROM negocios n
             WHERE n.rol = 'negocio' AND n.suspendido = 0 AND ${cuentas.SQL.trial}
               AND n.trial_hasta <= DATE_ADD(NOW(), INTERVAL 7 DAY)
             ORDER BY n.trial_hasta ASC`
        );

        const [altasPorMes] = await db.execute(
            `SELECT DATE_FORMAT(created_at, '%Y-%m') as mes, COUNT(*) as altas
             FROM negocios
             WHERE rol = 'negocio' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
             GROUP BY mes ORDER BY mes`
        );

        // "Cortesía": tiene acceso vigente sin estar pagando ni en prueba (activada a mano).
        const [conversion] = await db.execute(
            `SELECT
                SUM(n.suspendido = 0 AND ${cuentas.SQL.pagando}) as pagando,
                SUM(n.suspendido = 0 AND ${cuentas.SQL.trial}) as en_trial,
                SUM(n.suspendido = 0 AND ${cuentas.SQL.conAcceso} AND NOT ${cuentas.SQL.pagando} AND NOT ${cuentas.SQL.trial}) as cortesia,
                SUM(n.suspendido = 0 AND ${cuentas.SQL.vencida}) as trial_vencido_sin_convertir,
                SUM(n.suspendido = 1) as suspendidos
             FROM negocios n WHERE n.rol = 'negocio'`
        );

        const [botStats] = await db.execute(
            `SELECT COUNT(*) as total_interacciones,
                    AVG(tiempo_respuesta_ms) as tiempo_respuesta_promedio,
                    COALESCE(SUM(tokens_usados), 0) as tokens_totales
             FROM agente_logs
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`
        );

        const [top_intenciones] = await db.execute(
            `SELECT intencion_detectada, COUNT(*) as total
             FROM agente_logs
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND intencion_detectada IS NOT NULL
             GROUP BY intencion_detectada ORDER BY total DESC LIMIT 8`
        );

        const [tokens_diarios] = await db.execute(
            `SELECT DATE(created_at) as fecha, COALESCE(SUM(tokens_usados), 0) as tokens, COUNT(*) as interacciones
             FROM agente_logs
             WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
             GROUP BY fecha ORDER BY fecha`
        );

        const [resolucion] = await db.execute(
            `SELECT COUNT(*) as total, SUM(CASE WHEN pedido_id IS NOT NULL THEN 1 ELSE 0 END) as con_pedido
             FROM conversaciones WHERE updated_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`
        );

        const [alertas] = await db.execute(
            `SELECT tipo, COUNT(*) as total FROM notificaciones
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) GROUP BY tipo`
        );

        const totalResolucion = resolucion[0]?.total || 0;
        const conPedido = resolucion[0]?.con_pedido || 0;

        res.json({
            actividad_diaria,
            ranking_actividad: ranking,
            negocios_inactivos,
            trials_por_vencer,
            altas_por_mes: altasPorMes.map(r => ({ mes: r.mes, altas: r.altas })),
            conversion: {
                pagando: Number(conversion[0]?.pagando || 0),
                en_trial: Number(conversion[0]?.en_trial || 0),
                cortesia: Number(conversion[0]?.cortesia || 0),
                trial_vencido_sin_convertir: Number(conversion[0]?.trial_vencido_sin_convertir || 0),
                suspendidos: Number(conversion[0]?.suspendidos || 0)
            },
            bot: {
                total_interacciones: Number(botStats[0]?.total_interacciones || 0),
                tiempo_respuesta_promedio_ms: Math.round(botStats[0]?.tiempo_respuesta_promedio || 0),
                tokens_totales: Number(botStats[0]?.tokens_totales || 0)
            },
            top_intenciones: top_intenciones.map(r => ({ ...r, total: Number(r.total) })),
            tokens_diarios: tokens_diarios.map(r => ({ ...r, fecha: toKey(r.fecha) })),
            resolucion: {
                total: totalResolucion,
                con_pedido: conPedido,
                tasa: totalResolucion > 0 ? Math.round((conPedido / totalResolucion) * 100) : 0
            },
            alertas
        });
    } catch (error) {
        console.error('[Admin] Error inteligencia:', error);
        res.status(500).json({ error: 'Error al obtener inteligencia de negocio' });
    }
});

router.get('/whatsapps', async (req, res) => {
    try {
        const [negocios] = await db.execute(
            `SELECT n.id, n.nombre, n.plan, n.suspendido, n.whatsapp_conectado, n.numero_whatsapp, n.whatsapp_ultima_conexion,
                    (SELECT COUNT(*) FROM mensajes WHERE negocio_id = n.id AND DATE(created_at) = CURDATE()) as mensajes_hoy
             FROM negocios n WHERE n.rol = 'negocio' OR n.id = ?`,
            [req.negocioId]
        );

        let liveStatus = new Map();
        try {
            const response = await fetch(`${INSTANCE_MANAGER_URL}/internal/status/all`, { headers: await cabeceraInterna() });
            if (response.ok) {
                const status = await response.json();
                for (const inst of status.instances || []) {
                    liveStatus.set(inst.negocioId, inst);
                }
            }
        } catch {
            console.log('[Admin] Instance Manager no disponible');
        }

        res.json({
            // Los planes de caja no tienen bot: solo salen si alguna vez conectaron un número.
            whatsapps: negocios.filter(n => PLANES_CON_BOT.includes(n.plan) || n.numero_whatsapp || n.whatsapp_ultima_conexion).map(n => {
                const live = liveStatus.get(n.id);
                return {
                    id: n.id,
                    negocio_id: n.id,
                    nombre_negocio: n.nombre,
                    plan: n.plan,
                    conectado: live ? !!live.connected : !!n.whatsapp_conectado,
                    numero: (live && live.phone) || n.numero_whatsapp,
                    ultimo_ping: n.whatsapp_ultima_conexion,
                    alguna_vez_conectado: !!(n.numero_whatsapp || n.whatsapp_ultima_conexion),
                    suspendido: !!n.suspendido,
                    mensajes_hoy: n.mensajes_hoy
                };
            })
        });
    } catch (error) {
        console.error('[Admin] Error whatsapps:', error);
        res.status(500).json({ error: 'Error al obtener estado de WhatsApps' });
    }
});

router.post('/demo', async (req, res) => {
    try {
        const { nombre, email, telefono } = req.body || {};

        const bcrypt = require('bcryptjs');
        // Clave distinta en cada demo (el repositorio es público: una fija la conocería cualquiera).
        const password = `Demo-${require('crypto').randomBytes(6).toString('base64url')}`;
        const passwordHash = await bcrypt.hash(password, 10);
        const emailFinal = email || `demo_${Date.now()}@demo.com`;

        // suscripcion_fin = fin de la prueba: sin eso la demo quedaba activa para siempre.
        const [result] = await db.execute(
            `INSERT INTO negocios (nombre, email_dueno, password, whatsapp, plan,
                                   activo, suscripcion_activa, bot_nombre, bot_tono,
                                   terminos_aceptados, trial_hasta, suscripcion_fin)
             VALUES (?, ?, ?, ?, 'starter', 1, 1, 'Asistente', 'amigable', 1,
                     DATE_ADD(NOW(), INTERVAL 7 DAY), DATE_ADD(NOW(), INTERVAL 7 DAY))`,
            [nombre || 'Demo Temporal', emailFinal, passwordHash, telefono || '+573000000000']
        );

        res.json({
            success: true,
            negocio_id: result.insertId,
            mensaje: 'Negocio demo creado exitosamente',
            credenciales: { email: emailFinal, password }
        });
    } catch (error) {
        console.error('[Admin] Error demo:', error);
        res.status(500).json({ error: 'Error al crear negocio demo' });
    }
});

// ===== Cobro mensual con Efipay (suscripciones_efipay / eventos_efipay) =====

// Resumen para el fundador: cuántas suscripciones vivas hay, cuánto entra al mes, y los avisos que no encontraron
// negocio (para asignarlos a mano). Si las tablas aún no existen (falta migrar), responde vacío con `sinMigrar`.
router.get('/cobros-efipay', async (req, res) => {
    try {
        let suscripciones;
        let sinNegocio;
        let recientes;
        try {
            [suscripciones] = await db.execute(
                `SELECT s.efipay_sub_id, s.negocio_id, s.plan, s.subscriber_email, s.estado, s.created_at,
                        n.nombre AS negocio_nombre, n.email_dueno, n.suscripcion_fin
                 FROM suscripciones_efipay s LEFT JOIN negocios n ON n.id = s.negocio_id
                 ORDER BY s.created_at DESC LIMIT 200`
            );
            // El cuerpo es texto (puede venir cortado): se lee aquí y no con JSON_EXTRACT, que fallaría con un JSON roto.
            [sinNegocio] = await db.execute(
                `SELECT efipay_sub_id, tipo, created_at, cuerpo FROM eventos_efipay
                 WHERE resultado = 'sin_negocio' AND efipay_sub_id IS NOT NULL ORDER BY id DESC LIMIT 200`
            );
            [recientes] = await db.execute(
                `SELECT tipo, resultado, efipay_sub_id, negocio_id, created_at FROM eventos_efipay ORDER BY id DESC LIMIT 30`
            );
        } catch (error) {
            if (error.code === 'ER_NO_SUCH_TABLE') {
                return res.json({ sinMigrar: true, resumen: { activas: 0, mrr: 0, canceladas: 0, finalizadas: 0, sinNegocio: 0 }, suscripciones: [], sinNegocio: [], recientes: [] });
            }
            throw error;
        }

        const porSuscripcion = new Map();
        for (const ev of sinNegocio) {
            let cuerpo = {};
            try { cuerpo = JSON.parse(ev.cuerpo || '{}'); } catch { /* cuerpo cortado: se muestra sin correo */ }
            const g = porSuscripcion.get(ev.efipay_sub_id) || {
                efipay_sub_id: ev.efipay_sub_id, avisos: 0, tipos: new Set(), desde: ev.created_at,
                email: cuerpo.subscription?.subscriber?.email || null,
                plan: Object.values(require('../../config/planConfig').PLANS).find((p) => p.efipayPlanId === cuerpo.subscription?.plan?.id)?.id || null,
            };
            g.avisos += 1;
            g.tipos.add(ev.tipo);
            g.email = g.email || cuerpo.subscription?.subscriber?.email || null;
            if (new Date(ev.created_at) < new Date(g.desde)) g.desde = ev.created_at;
            porSuscripcion.set(ev.efipay_sub_id, g);
        }
        sinNegocio = [...porSuscripcion.values()].map((g) => ({ ...g, tipos: [...g.tipos] }));

        const activas = suscripciones.filter((s) => s.estado === 'activa');
        const resumen = {
            activas: activas.length,
            mrr: activas.reduce((t, s) => t + (PRECIOS_PLAN[s.plan] || 0), 0),
            canceladas: suscripciones.filter((s) => s.estado === 'cancelada').length,
            finalizadas: suscripciones.filter((s) => s.estado === 'finalizada').length,
            sinNegocio: sinNegocio.length,
        };
        res.json({ sinMigrar: false, resumen, suscripciones, sinNegocio, recientes });
    } catch (error) {
        console.error('[Admin] Error en cobros-efipay:', error.message);
        res.status(500).json({ error: 'Error al leer los cobros de Efipay' });
    }
});

// Enlaza a mano una suscripción sin negocio y reprocesa sus avisos.
router.post('/cobros-efipay/asignar', async (req, res) => {
    try {
        const { asignarSuscripcion } = require('../services/efipaySuscripcion');
        const r = await asignarSuscripcion(req.body?.efipay_sub_id, req.body?.negocio_id);
        res.json({ success: true, ...r });
    } catch (error) {
        if (error.status) return res.status(error.status).json({ error: error.message });
        console.error('[Admin] Error asignando suscripción de Efipay:', error.message);
        res.status(500).json({ error: 'No se pudo asignar la suscripción' });
    }
});

router.get('/suscripciones', async (req, res) => {
    try {
        const plan = req.query.plan;
        const estado = req.query.estado;

        // También la cuenta propia del admin, igual que en Negocios.
        let whereClause = "(n.rol = 'negocio' OR n.id = ?)";
        const params = [req.negocioId];

        if (plan) {
            whereClause += ' AND n.plan = ?';
            params.push(plan);
        }

        const [filas] = await db.execute(
            `SELECT n.id, n.nombre, n.email_dueno, n.rol, n.plan, n.suscripcion_activa, n.suspendido, n.trial_hasta,
                    n.suscripcion_inicio, n.suscripcion_fin, n.created_at
             FROM negocios n
             WHERE ${whereClause}
             ORDER BY n.created_at DESC
             LIMIT 500`,
            params
        );

        let mapeadas = filas.map((n) => {
            const e = cuentas.estadoDe(n);
            return {
                id: n.id,
                negocio_id: n.id,
                nombre_negocio: n.nombre,
                email: n.email_dueno,
                plan: n.plan,
                monto: PRECIOS_PLAN[n.plan] || 0,
                estado: e.estado,
                pagando: e.pagando && !esAdmin(n.rol),
                es_mi_cuenta: n.id === req.negocioId,
                inicio: n.suscripcion_inicio || n.created_at,
                fin: n.suscripcion_fin || n.trial_hasta,
                link_pago: cuentas.linkDePago(n)
            };
        });

        // Las cifras de arriba son de toda la base, no solo del filtro de estado elegido.
        const stats = {
            mrr: mapeadas.filter((s) => s.pagando).reduce((acc, s) => acc + s.monto, 0),
            canceladas: mapeadas.filter((s) => s.estado === 'cancelada').length,
            trials_activos: mapeadas.filter((s) => s.estado === 'trial').length
        };

        if (estado) {
            mapeadas = mapeadas.filter(s => s.estado === estado);
        }

        res.json({ suscripciones: mapeadas, stats });
    } catch (error) {
        console.error('[Admin] Error suscripciones:', error);
        res.status(500).json({ error: 'Error al obtener suscripciones' });
    }
});

router.put('/suscripciones/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { plan, estado } = req.body || {};
        if (plan) return res.json({ success: true, ...await cuentas.cambiarPlan(id, plan, req.negocioId) });
        if (estado === 'cancelada') return res.json({ success: true, ...await cuentas.cancelarSuscripcion(id, req.negocioId) });
        res.status(400).json({ error: 'No se proporcionaron campos para actualizar' });
    } catch (error) {
        responderError(res, error, 'Error update suscripcion', 'Error al actualizar suscripción');
    }
});

// Regalo de un mes (o N días) de un plan, sin cobro. Una cuenta: { plan, dias }. Varias: { plan, dias, correos: [...] }.
router.post('/negocios/:id/regalo', async (req, res) => {
    try {
        const v = regaloPlan.validarRegalo(req.body || {});
        if (v.error) return res.status(400).json({ error: v.error });
        const r = await regaloPlan.regalarPlan(Number(req.params.id), v, req.negocioId);
        if (!r.ok) {
            return res.status(r.motivo === 'no_existe' ? 404 : 409).json({
                error: r.motivo === 'no_existe' ? 'Negocio no encontrado' : 'Esta cuenta tiene un plan pagado vigente: no se le cambia el plan con un regalo',
            });
        }
        console.log(`[Admin] Regalo de ${v.dias} días del plan ${v.plan} al negocio ${r.id} (por ${req.negocioId})`);
        res.json({ success: true, plan: v.plan, dias: v.dias, hasta: r.hasta });
    } catch (error) {
        console.error('[Admin] Error regalo:', error);
        res.status(500).json({ error: 'Error al regalar el plan' });
    }
});

router.post('/regalo', async (req, res) => {
    try {
        const v = regaloPlan.validarRegalo(req.body || {});
        if (v.error) return res.status(400).json({ error: v.error });
        if (!Array.isArray(req.body.correos) || req.body.correos.length === 0) return res.status(400).json({ error: 'Envía la lista de correos' });
        const resultados = await regaloPlan.regalarPorCorreos(req.body.correos, v);
        console.log(`[Admin] Regalo de ${v.dias} días del plan ${v.plan}: ${resultados.filter((x) => x.ok).length}/${resultados.length} cuentas (por ${req.negocioId})`);
        res.json({ success: true, plan: v.plan, dias: v.dias, resultados });
    } catch (error) {
        console.error('[Admin] Error regalo en lote:', error);
        res.status(500).json({ error: 'Error al regalar el plan' });
    }
});

router.get('/logs', async (req, res) => {
    try {
        const { negocio_id, desde, hasta, tipo, nivel } = req.query;

        let whereClause = '1 = 1';
        const params = [];

        if (negocio_id) {
            whereClause += ' AND l.negocio_id = ?';
            params.push(negocio_id);
        }
        if (tipo) {
            whereClause += ' AND l.agente_utilizado = ?';
            params.push(tipo);
        }
        if (nivel === 'error') {
            whereClause += " AND l.intencion_detectada = 'error'";
        }
        if (desde) {
            whereClause += ' AND l.created_at >= ?';
            params.push(`${desde} 00:00:00`);
        }
        if (hasta) {
            whereClause += ' AND l.created_at <= ?';
            params.push(`${hasta} 23:59:59`);
        }

        const [logs] = await db.execute(
            `SELECT l.id, l.created_at as timestamp, l.negocio_id, n.nombre as nombre_negocio,
                    l.agente_utilizado, l.intencion_detectada, l.mensaje_entrada,
                    l.respuesta_texto, l.tokens_usados, l.tiempo_respuesta_ms
             FROM agente_logs l
             LEFT JOIN negocios n ON n.id = l.negocio_id
             WHERE ${whereClause}
             ORDER BY l.created_at DESC
             LIMIT 300`,
            params
        );
        const [tipos] = await db.execute(
            "SELECT DISTINCT agente_utilizado as tipo FROM agente_logs WHERE agente_utilizado IS NOT NULL AND agente_utilizado <> '' ORDER BY tipo LIMIT 40"
        );

        res.json({
            tipos: tipos.map(t => t.tipo),
            logs: logs.map(l => ({
                id: l.id,
                timestamp: l.timestamp,
                nivel: l.intencion_detectada === 'error' ? 'error' : 'info',
                nombre_negocio: l.nombre_negocio,
                tipo: l.agente_utilizado || 'bot',
                mensaje: l.mensaje_entrada,
                detalles: {
                    respuesta: l.respuesta_texto,
                    intencion: l.intencion_detectada,
                    tokens_usados: l.tokens_usados,
                    tiempo_respuesta_ms: l.tiempo_respuesta_ms
                }
            }))
        });
    } catch (error) {
        console.error('[Admin] Error logs:', error);
        res.status(500).json({ error: 'Error al obtener logs' });
    }
});

// Los planes reales (config/planConfig.js). Solo lectura: los precios también viven en Efipay, así que
// cambiarlos desde una pantalla dejaría el cobro distinto de lo que se muestra.
router.get('/config', (req, res) => {
    res.json({
        planes: PLAN_ORDER.map((id) => {
            const p = getPlan(id);
            const f = p.features;
            return {
                id,
                nombre: p.nameEs,
                precio: p.price,
                mensajes: f.maxMessages,
                productos: f.maxProducts,
                clientes: f.maxClients,
                agentes: f.maxAgents,
                caja: !!f.cajaInventario,
                bot: !!f.botVentas
            };
        })
    });
});

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

router.post('/whatsapps/:id/reconectar', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Negocio no válido' });
    try {
        if (await estaSuspendido(id)) return res.status(409).json({ error: 'La cuenta está suspendida: reactívala primero' });

        let respuesta;
        try {
            respuesta = await fetch(`${INSTANCE_MANAGER_URL}/internal/start/${id}`, { method: 'POST', headers: await cabeceraInterna(), signal: AbortSignal.timeout(20000) });
        } catch {
            return res.status(502).json({ error: 'El servicio de WhatsApp no responde. Revisa que esté encendido.' });
        }
        if (!respuesta.ok) {
            const cuerpo = await respuesta.json().catch(() => ({}));
            return res.status(502).json({ error: `El servicio de WhatsApp no pudo reconectar: ${cuerpo.error || `error ${respuesta.status}`}` });
        }

        // Arrancar no es conectar: se espera un momento y se cuenta cómo quedó de verdad.
        await esperar(Number(process.env.ESPERA_RECONEXION_MS ?? 4000));
        const estado = await fetch(`${INSTANCE_MANAGER_URL}/internal/status/${id}`, { headers: await cabeceraInterna(), signal: AbortSignal.timeout(5000) })
            .then((r) => r.json()).catch(() => ({}));

        let mensaje = 'Reconexión iniciada. Puede tardar unos segundos.';
        if (estado.connected) mensaje = 'WhatsApp reconectado';
        else if (estado.qr) mensaje = 'La sesión se cerró: el dueño debe escanear el código QR desde su panel.';
        res.json({ success: true, conectado: !!estado.connected, requiere_qr: !!estado.qr, mensaje });
    } catch (error) {
        console.error('[Admin] Error reconectar:', error);
        res.status(500).json({ error: 'Error al reconectar' });
    }
});

module.exports = router;
