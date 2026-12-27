// El pago se hace en la página de Efipay y el plan se activa unos minutos después (confirmación del banco +
// revisión de nuestro servidor, cada 2 minutos). Se anota en el navegador que hay un pago en camino para pedirle
// al cliente que espere (y no pague dos veces) y celebrar cuando el plan quede activo, aunque recargue la página.

export const TIEMPO_ACTIVACION = 'entre 2 y 5 minutos';
export const MINUTOS_DEMORADO = 10;

export const CAMBIO = 'noma:pago-en-curso'; // se anotó o se olvidó un pago
export const REVISAR = 'noma:revisar-pago'; // "revisa ya, no esperes al próximo turno"
export const ACTIVADO = 'noma:plan-activado';

const CLAVE = 'noma_pago_en_curso';
const VIGENCIA_MS = 2 * 60 * 60 * 1000;

const avisar = () => window.dispatchEvent(new Event(CAMBIO));

// `antes` es la suscripción tal como estaba al ir a pagar: así se distingue el pago nuevo de lo que ya tenía
// (subir de plan o renovar parten de una cuenta que ya está activa).
export function anotarPago({ usuarioId, plan = null, planNombre = null, antes = null }) {
  const foto = antes ? { plan: antes.plan, estado: antes.estado, hasta: antes.acceso_hasta || null } : null;
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ usuarioId, plan, planNombre, antes: foto, desde: Date.now() }));
  } catch { /* sin almacenamiento (modo privado): solo se pierde el aviso de espera */ }
  avisar();
}

export function leerPago(usuarioId) {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE));
    if (!p || !usuarioId || p.usuarioId !== usuarioId || Date.now() - p.desde > VIGENCIA_MS) return null;
    return p;
  } catch {
    return null;
  }
}

export function olvidarPago() {
  try {
    localStorage.removeItem(CLAVE);
  } catch { /* nada que borrar */ }
  avisar();
}

// ¿Lo que dice el servidor ya es el resultado de ese pago? Sin foto previa basta con que esté activo.
export function seActivo(pago, sub) {
  if (sub?.estado !== 'activa') return false;
  if (pago.plan && sub.plan !== pago.plan) return false;
  const { antes } = pago;
  if (!antes || antes.estado !== 'activa' || antes.plan !== sub.plan) return true;
  return (sub.acceso_hasta || null) !== antes.hasta;
}
