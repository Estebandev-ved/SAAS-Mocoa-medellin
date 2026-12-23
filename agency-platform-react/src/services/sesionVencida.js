// La sesión del panel dura 7 días. Antes, al vencer, la app seguía "dentro" y cada petición respondía 401 en
// silencio (nada cargaba y "Abrir la caja" fallaba). Aquí se detecta ese caso y se avisa para cerrar la sesión.

// Solo estos códigos significan "esta sesión ya no sirve". Otros 401 no deben sacar a nadie: un código 2FA o una
// contraseña mal escritos, o AUTH_ERROR (que la API también devuelve si la base de datos falla un momento).
const CODIGOS_DE_SESION = ['TOKEN_EXPIRADO', 'TOKEN_INVALIDO', 'TOKEN_REVOCADO', 'SESION_REVOCADA', 'NEGOCIO_NO_EXISTE', 'CUENTA_SUSPENDIDA'];

export const EVENTO_SESION_VENCIDA = 'antigravity:sesion-vencida';
export const AVISO_SESION_VENCIDA = 'antigravity_sesion_vencida';

/**
 * ¿Este error significa que la sesión guardada ya no sirve?
 * `tokenEnviado` es el que llevaba la petición y `tokenActual` el guardado ahora: si el usuario ya volvió a
 * entrar, una respuesta atrasada de la sesión vieja no debe sacarlo.
 */
export function sesionYaNoSirve(error, tokenEnviado, tokenActual) {
    if (error?.response?.status !== 401) return false;
    if (!tokenActual || tokenEnviado !== tokenActual) return false;
    return CODIGOS_DE_SESION.includes(error.response.data?.codigo);
}
