// Utilidades del negocio para el panel. El color del panel es siempre el de Antigravity: el color que cada negocio
// escoge vive solo dentro de su caja.

/** "Café Luna" → "CL"; sin nombre, un punto. */
export function iniciales(nombre) {
    const letras = String(nombre || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase());
    return letras.join('') || '·';
}
