// El color que cada negocio escoge en su caja (Ajustes → Perfil) también tiñe el panel de Antigravity.
// Son los mismos seis de la caja; el rojo es el de la plataforma y no cambia nada.

export const COLORES_NEGOCIO = {
    naranja: '#d84315',
    verde: '#2e7d32',
    azul: '#1565c0',
    morado: '#6a3ab2',
    rosado: '#c2185b',
};

/** El perfil de la caja es un JSON dentro de un texto; si viene roto o sin color, no hay color. */
export function leerPerfilCaja(texto) {
    if (!texto) return { nombre: '', color: null };
    try {
        const j = JSON.parse(texto);
        return {
            nombre: typeof j.nombre === 'string' ? j.nombre.slice(0, 40) : '',
            rubro: typeof j.rubro === 'string' ? j.rubro : null,
            color: j.color in COLORES_NEGOCIO ? j.color : null,
        };
    } catch {
        return { nombre: '', color: null };
    }
}

/** Variables CSS del acento para un color y un tema ('light' | 'dark'). null = dejar las de la plataforma. */
export function variablesDeColor(color, tema = 'light') {
    const base = COLORES_NEGOCIO[color];
    if (!base) return null;
    if (tema === 'dark') {
        return {
            '--accent': `color-mix(in srgb, ${base} 68%, white)`,
            '--accent2': base,
            '--accent-dim': `color-mix(in srgb, ${base} 22%, transparent)`,
        };
    }
    return {
        '--accent': base,
        '--accent2': `color-mix(in srgb, ${base} 78%, black)`,
        '--accent-dim': `color-mix(in srgb, ${base} 12%, white)`,
    };
}

/** "Café Luna" → "CL"; sin nombre, un punto. */
export function iniciales(nombre) {
    const letras = String(nombre || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase());
    return letras.join('') || '·';
}
