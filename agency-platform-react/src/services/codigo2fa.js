// Formato de los dos códigos de la verificación en dos pasos.

// El de la app autenticadora: 6 dígitos. Al pegarlo suele venir como "123 456".
export const limpiarCodigoApp = (v) => String(v || '').replace(/\D/g, '').slice(0, 6);

// El de respaldo: 8 letras o números (A-Z, 2-7) que se muestran como XXXX-XXXX.
export const formatearCodigoRespaldo = (v) => {
    const c = String(v || '').toUpperCase().replace(/[^A-Z2-7]/g, '').slice(0, 8);
    return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
};
