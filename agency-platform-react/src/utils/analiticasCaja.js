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

/** Posición del valor más alto (el primero si hay empate); -1 si todo es 0 o no hay datos. */
export function indiceDelMejor(valores) {
    let mejor = -1;
    let tope = 0;
    valores.forEach((v, i) => { if (Number.isFinite(v) && v > tope) { tope = v; mejor = i; } });
    return mejor;
}

/** 16 → "4 p. m.", 0 → "12 a. m.". */
export function horaCorta(h) {
    const hora = ((Number(h) % 24) + 24) % 24;
    const base = hora % 12 === 0 ? 12 : hora % 12;
    return `${base} ${hora < 12 ? 'a. m.' : 'p. m.'}`;
}

/** "2026-12-06" → "domingo 6 de diciembre" (sin que la zona horaria del navegador corra el día). */
export function diaLargo(iso) {
    const d = new Date(`${iso}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);
}
