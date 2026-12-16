import { useEffect, useRef, useState } from 'react';

const GUION = 'https://accounts.google.com/gsi/client';
let cargando = null;

// El guion de Google se pide una sola vez, y solo en las pantallas que muestran el botón.
function cargarGoogle() {
    if (window.google?.accounts?.id) return Promise.resolve();
    cargando ??= new Promise((listo, fallo) => {
        const guion = document.createElement('script');
        guion.src = GUION;
        guion.async = true;
        guion.onload = () => listo();
        guion.onerror = () => { cargando = null; guion.remove(); fallo(new Error('sin Google')); };
        document.head.appendChild(guion);
    });
    return cargando;
}

/** El botón oficial de Google. Al escoger la cuenta entrega la «credencial», que se comprueba en el servidor. */
const BotonGoogle = ({ clientId, alEntrar, texto = 'continue_with' }) => {
    const caja = useRef(null);
    const accion = useRef(alEntrar);
    const [fallo, setFallo] = useState(false);
    useEffect(() => { accion.current = alEntrar; });

    useEffect(() => {
        let vivo = true;
        cargarGoogle().then(() => {
            if (!vivo || !caja.current) return;
            window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => accion.current(r.credential) });
            window.google.accounts.id.renderButton(caja.current, {
                theme: 'outline', size: 'large', shape: 'pill', text: texto, locale: 'es',
                width: Math.min(360, caja.current.offsetWidth || 320),
            });
        }).catch(() => vivo && setFallo(true));
        return () => { vivo = false; };
    }, [clientId, texto]);

    if (fallo) return <p className="text-muted text-xs text-center">No se pudo cargar Google. Revisa tu conexión o entra con tu correo.</p>;
    return <div ref={caja} className="w-full flex justify-center min-h-[44px]" />;
};

export default BotonGoogle;
