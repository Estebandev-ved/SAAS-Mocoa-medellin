// Lectura de los datos de la caja del cliente (a través de la API de Antigravity, que habla con la caja).
// La portada y el color del negocio piden lo mismo al abrir el panel: se comparte la respuesta unos segundos.
import { api } from './api';

const VIGENCIA_MS = 45_000;
let hoyEnCurso = null;
let hoyDesde = 0;

export function leerHoy({ forzar = false } = {}) {
    if (!forzar && hoyEnCurso && Date.now() - hoyDesde < VIGENCIA_MS) return hoyEnCurso;
    hoyDesde = Date.now();
    hoyEnCurso = api.get('/caja/hoy').then((r) => r.data).catch((e) => {
        hoyEnCurso = null;   // un fallo no se queda guardado
        throw e;
    });
    return hoyEnCurso;
}

export function olvidarHoy() {
    hoyEnCurso = null;
}

export async function leerAnaliticas(params) {
    const r = await api.get('/caja/analiticas', { params });
    return r.data;
}

/** Texto para mostrar cuando la API no pudo leer la caja. */
export function textoDeError(e) {
    const codigo = e?.response?.data?.codigo;
    return codigo === 'CAJA_NEGOCIO_RESERVADO' || codigo === 'PLAN_INSUFICIENTE'
        ? e.response.data.error
        : 'No pudimos leer los datos de tu caja. Intenta de nuevo en un momento.';
}
