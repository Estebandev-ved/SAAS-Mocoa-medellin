// Lo que comparten las dos pantallas del admin que muestran ventas de la caja.
export const PERIODOS = [
  { dias: 1, texto: 'Hoy' },
  { dias: 7, texto: '7 días' },
  { dias: 30, texto: '30 días' },
  { dias: 90, texto: '90 días' },
  { dias: 365, texto: '1 año' },   // la caja no deja pedir más
];

export const pesos = (v) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v || 0);

export const diaCorto = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '—');

export function rango(dias) {
  const hoy = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(d);
  const hasta = new Date();
  const desde = new Date(hasta.getTime() - (dias - 1) * 86400000);
  return `desde=${hoy(desde)}&hasta=${hoy(hasta)}`;
}
