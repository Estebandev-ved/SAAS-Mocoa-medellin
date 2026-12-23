// Utilidades compartidas del panel admin: nombres de planes, estados, errores y CSV.

export const NOMBRE_PLAN = {
  universitario: 'Universitario (caja)',
  emprendedor: 'Emprendedor (caja)',
  starter: 'Starter',
  professional: 'Pro',
  enterprise: 'Enterprise'
};

export const PLANES = Object.keys(NOMBRE_PLAN);

// `estado` llega calculado del servidor (ver api/services/adminCuentas.js).
const ESTADOS = {
  activa: { texto: 'Activo', clase: 'active' },
  trial: { texto: 'Prueba', clase: 'trial' },
  cancelada: { texto: 'Cancelado', clase: 'cancelled' },
  vencida: { texto: 'Vencido', clase: 'expired' },
  inactiva: { texto: 'Sin plan', clase: 'inactive' },
  suspendida: { texto: 'Suspendido', clase: 'suspended' }
};

export const etiquetaEstado = (estado) => ESTADOS[estado] || ESTADOS.inactiva;

export const mensajeError = (error, porDefecto) => error?.response?.data?.error || porDefecto;

export const formatoFecha = (fecha) => {
  if (!fecha) return 'N/A';
  return new Date(fecha).toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' });
};

const celdaCsv = (valor) => {
  let texto = valor === null || valor === undefined ? '' : String(valor);
  // Excel ejecuta como fórmula lo que empieza por = + - @, y el nombre del negocio lo escribe el cliente.
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return `"${texto.replace(/"/g, '""')}"`;
};

export const armarCsv = (filas) => filas.map((fila) => fila.map(celdaCsv).join(',')).join('\r\n');

export function descargarCsv(nombre, filas) {
  // El BOM hace que Excel lea bien las tildes.
  const blob = new Blob(['﻿' + armarCsv(filas)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}
