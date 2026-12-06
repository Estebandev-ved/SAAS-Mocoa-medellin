// Cálculos pequeños de la pantalla de estadísticas de la caja (sin React, para poder probarlos).

/** Hoy en Bogotá como YYYY-MM-DD, sin importar la zona del navegador. */
export function hoyBogota(ahora = new Date()) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora);
}

/** '7' y '30' son los últimos N días contando hoy; 'mes' va del día 1 a hoy. */
export function rangoDePeriodo(periodo, ahora = new Date()) {
    const hasta = hoyBogota(ahora);
    if (periodo === 'mes') return { desde: `${hasta.slice(0, 8)}01`, hasta };
    const dias = periodo === '7' ? 7 : 30;
    const d = new Date(`${hasta}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (dias - 1));
    return { desde: d.toISOString().slice(0, 10), hasta };
}

/** Cambio porcentual frente al periodo anterior; null si no hay con qué comparar. */
export function variacion(actual, anterior) {
    if (!Number.isFinite(actual) || !Number.isFinite(anterior) || anterior <= 0) return null;
    return Math.round(((actual - anterior) / anterior) * 100);
}

export const maximo = (valores) => valores.reduce((m, v) => (Number.isFinite(v) && v > m ? v : m), 0);
