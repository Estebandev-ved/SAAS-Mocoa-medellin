// Qué tokens valen como sesión del dueño de un negocio.
// Con la misma JWT_SECRET se firman también los de domiciliario (teléfono + PIN): sin este filtro,
// cualquiera de ellos entraba al panel completo del negocio.
const esTokenDomiciliario = (decoded) => decoded?.tipo === 'domiciliario';

function esTokenDeSesion(decoded) {
    return !!decoded?.negocio_id && !decoded.tipo && !decoded.proposito && !decoded.iss && !decoded.aud;
}

// Sala de tiempo real que le corresponde a un token. El domiciliario va a una sala aparte, donde solo
// llega el aviso de pedido nuevo (no los mensajes, pedidos ni el QR de WhatsApp del negocio).
function salaDeSocket(decoded) {
    if (esTokenDomiciliario(decoded)) return { sala: `repartidores_${decoded.negocio_id}`, negocioId: null };
    if (esTokenDeSesion(decoded)) return { sala: `negocio_${decoded.negocio_id}`, negocioId: decoded.negocio_id };
    return null;
}

module.exports = { esTokenDeSesion, esTokenDomiciliario, salaDeSocket };
