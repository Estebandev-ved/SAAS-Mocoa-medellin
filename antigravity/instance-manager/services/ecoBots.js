// Un bot de este servidor puede escribirle al número de otro (p. ej. los avisos de la plataforma a un cliente
// que tiene su propio bot). Sin esto, el bot que lo recibe lo contestaría con su IA, como a un comprador.
// En memoria: emisor y receptor viven en el mismo proceso y el mensaje llega en segundos.
const { normalizarTelefono } = require('../../api/services/avisosPlataforma');

const VENTANA_MS = 2 * 60 * 1000;
const recientes = new Map();

function clave(desde, hacia, texto) {
  const a = normalizarTelefono(desde);
  const b = normalizarTelefono(hacia);
  return a && b ? `${a}>${b}|${texto}` : null;
}

// Se anota ANTES de enviar, para que ya esté cuando el otro bot reciba el mensaje.
function registrar(desde, hacia, texto, ahora = Date.now()) {
  for (const [k, cuando] of recientes) if (ahora - cuando > VENTANA_MS) recientes.delete(k);
  const k = clave(desde, hacia, texto);
  if (k) recientes.set(k, ahora);
}

function esEco(remitente, receptor, texto, ahora = Date.now()) {
  const cuando = recientes.get(clave(remitente, receptor, texto));
  return cuando !== undefined && ahora - cuando <= VENTANA_MS;
}

module.exports = { registrar, esEco, VENTANA_MS };
