// Cuentas suspendidas por el administrador (negocios.suspendido). Suspender corta el inicio de sesión, la API,
// el bot, los envíos automáticos y la caja; reactivar lo devuelve todo sin volver a conectar WhatsApp.
const db = require('../../db/config');

const RESPUESTA_SUSPENDIDA = { error: 'Tu cuenta está suspendida. Escríbenos para reactivarla.', codigo: 'CUENTA_SUSPENDIDA' };

const esAdmin = (rol) => rol === 'admin' || rol === 'superadmin';

// Para los caminos sin sesión (bot, envíos). Si la consulta falla no se bloquea a nadie por un error nuestro.
async function estaSuspendido(negocioId) {
    try {
        const [filas] = await db.execute('SELECT suspendido FROM negocios WHERE id = ?', [negocioId]);
        return !!filas?.[0]?.suspendido;
    } catch (e) {
        console.error('[Suspension] No se pudo consultar:', e.message);
        return false;
    }
}

module.exports = { estaSuspendido, esAdmin, RESPUESTA_SUSPENDIDA };
