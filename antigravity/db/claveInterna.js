// Clave que la API y la cola le presentan al gestor de bots en las rutas /internal/*.
// La genera el primero que la necesite y queda en la base, que los tres servicios comparten: no hay que
// configurar nada en Railway ni queda escrita en el repositorio. Para cambiarla: borrar la fila
// «clave_interna» de platform_config y reiniciar los tres servicios.
// Vive en db/ porque es la única carpeta que copian las imágenes de los tres.
const crypto = require('crypto');
const basePorDefecto = require('./config');

const CABECERA = 'x-clave-interna';
const SECCION = 'clave_interna';
// La misma definición de migrate_admin_panel.js.
const CREAR_TABLA = `CREATE TABLE IF NOT EXISTS platform_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    seccion VARCHAR(50) NOT NULL UNIQUE,
    datos JSON,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB`;
let guardada = null;

async function leer(base) {
    const consultar = () => base.execute('SELECT datos FROM platform_config WHERE seccion = ?', [SECCION]);
    let filas;
    try {
        [filas] = await consultar();
    } catch (e) {
        if (e.code !== 'ER_NO_SUCH_TABLE') throw e;
        // En una base sin esa migración los bots se quedarían sin poder arrancar.
        await base.execute(CREAR_TABLA);
        [filas] = await consultar();
    }
    const datos = filas?.[0]?.datos;
    return (typeof datos === 'string' ? JSON.parse(datos) : datos)?.clave || null;
}

async function claveInterna(base = basePorDefecto) {
    if (guardada) return guardada;
    let clave = await leer(base);
    if (!clave) {
        // IGNORE: si dos servicios llegan a la vez gana uno, y los dos vuelven a leer la misma.
        await base.execute(
            'INSERT IGNORE INTO platform_config (seccion, datos) VALUES (?, ?)',
            [SECCION, JSON.stringify({ clave: crypto.randomBytes(32).toString('hex') })]
        );
        clave = await leer(base);
    }
    if (!clave) throw new Error('No se pudo crear la clave interna');
    guardada = clave;
    return clave;
}

const cabeceraInterna = async () => ({ [CABECERA]: await claveInterna() });

// Middleware de Express: sin la clave no se atiende, y si no se puede comprobar, tampoco.
function exigirClaveInterna(obtener = claveInterna) {
    return async (req, res, next) => {
        let esperada;
        try {
            esperada = Buffer.from(await obtener());
        } catch (e) {
            console.error('[ClaveInterna] No se pudo comprobar:', e.code || e.message);
            return res.status(503).json({ success: false, error: 'No se pudo comprobar la clave interna' });
        }
        const recibida = Buffer.from(String(req.get(CABECERA) || ''));
        if (recibida.length !== esperada.length || !crypto.timingSafeEqual(recibida, esperada)) {
            return res.status(401).json({ success: false, error: 'No autorizado' });
        }
        next();
    };
}

module.exports = { claveInterna, cabeceraInterna, exigirClaveInterna, CABECERA };
