// El repositorio es público: estos valores estuvieron escritos en él (.env.example y código antiguo).
// Aquí solo va la huella, para avisar al arrancar si el servidor todavía usa alguno.
const crypto = require('crypto');

const HUELLAS = { JWT_SECRET: '5a870ab8', SOCKET_SECRET: '0657dc3a' };

function secretosPublicados(env = process.env) {
    return Object.entries(HUELLAS)
        .filter(([nombre, huella]) => env[nombre] && crypto.createHash('sha256').update(env[nombre]).digest('hex').startsWith(huella))
        .map(([nombre]) => nombre);
}

function avisarSecretosPublicados(env = process.env, log = console.error) {
    for (const nombre of secretosPublicados(env)) {
        log(`[SEGURIDAD] ${nombre} es el valor de ejemplo que está publicado en GitHub. Cualquiera puede usarlo: cámbialo ya.`);
    }
}

module.exports = { secretosPublicados, avisarSecretosPublicados };
