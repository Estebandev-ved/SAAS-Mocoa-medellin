import { useEffect } from 'react';
import { leerHoy } from '../services/cajaDatos';
import { leerPerfilCaja, variablesDeColor } from '../utils/colorNegocio';

const VARIABLES = ['--accent', '--accent2', '--accent-dim'];
// El último color usado se recuerda para pintar al instante al volver a entrar (sin un destello rojo mientras carga)
const CLAVE = 'antigravity_color_negocio';
const recordado = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const recordar = (c) => { try { if (c) localStorage.setItem(CLAVE, c); else localStorage.removeItem(CLAVE); } catch { /* sin storage */ } };

// No dibuja nada: pinta el panel con el color que el negocio escogió en su caja. Solo se monta con plan de caja.
export default function ColorNegocio() {
    useEffect(() => {
        const raiz = document.documentElement;
        let color = recordado();
        let vivo = true;

        const aplicar = () => {
            const vars = variablesDeColor(color, raiz.dataset.theme === 'dark' ? 'dark' : 'light');
            VARIABLES.forEach((v) => raiz.style.removeProperty(v));
            if (vars) Object.entries(vars).forEach(([k, v]) => raiz.style.setProperty(k, v));
        };

        aplicar();
        leerHoy().then((d) => {
            if (!vivo) return;
            color = leerPerfilCaja(d?.perfil).color;
            recordar(color);
            aplicar();
        }).catch(() => {});

        // Si cambian de tema claro a oscuro, el mismo color necesita otra mezcla
        const observador = new MutationObserver(aplicar);
        observador.observe(raiz, { attributes: true, attributeFilter: ['data-theme'] });

        return () => {
            vivo = false;
            observador.disconnect();
            VARIABLES.forEach((v) => raiz.style.removeProperty(v));
        };
    }, []);
    return null;
}
