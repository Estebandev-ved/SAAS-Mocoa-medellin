// Entrar con Google: el navegador entrega una «credencial» (un JWT que firma Google) y aquí se comprueba que sea de
// verdad, que sea para esta app y que no haya vencido. Solo se necesita GOOGLE_CLIENT_ID (no hay secreto que guardar).
// Sin esa variable la función queda apagada y no aparece ningún botón.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const CERTIFICADOS = 'https://www.googleapis.com/oauth2/v3/certs';
const EMISORES = ['https://accounts.google.com', 'accounts.google.com'];

let guardadas = { llaves: [], hasta: 0 };

const clientId = () => (process.env.GOOGLE_CLIENT_ID || '').trim() || null;

// Las llaves públicas de Google cambian cada tanto: se guardan una hora y se vuelven a pedir si llega una desconocida.
async function llave(kid) {
    let jwk = Date.now() < guardadas.hasta && guardadas.llaves.find((k) => k.kid === kid);
    if (!jwk) {
        const r = await fetch(CERTIFICADOS, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error('Google no entregó sus llaves');
        guardadas = { llaves: (await r.json()).keys || [], hasta: Date.now() + 3600000 };
        jwk = guardadas.llaves.find((k) => k.kid === kid);
    }
    return jwk ? crypto.createPublicKey({ key: jwk, format: 'jwk' }) : null;
}

/** Devuelve { sub, email } de una credencial válida, o null si no lo es. */
async function verificarCredencial(credencial) {
    const audiencia = clientId();
    if (!audiencia || typeof credencial !== 'string') return null;
    try {
        const kid = jwt.decode(credencial, { complete: true })?.header?.kid;
        const publica = kid && await llave(kid);
        if (!publica) return null;
        const datos = jwt.verify(credencial, publica, { algorithms: ['RS256'], audience: audiencia, issuer: EMISORES });
        if (!datos.sub || datos.email_verified !== true) return null;
        return { sub: String(datos.sub), email: String(datos.email || '').toLowerCase() };
    } catch (e) {
        console.error('[Google] Credencial rechazada:', e.message);
        return null;
    }
}

module.exports = { clientId, verificarCredencial };
