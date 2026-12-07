import { useEffect, useState } from 'react';

const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Sube de 0 al valor en poco tiempo, una vez al cargar. Con "reducir movimiento" activado, muestra el valor directo. */
export default function useConteo(valor, ms = 700) {
    const [actual, setActual] = useState(() => (sinMovimiento() ? valor : 0));
    useEffect(() => {
        if (sinMovimiento()) { setActual(valor); return undefined; }
        let cuadro;
        const inicio = performance.now();
        const paso = (t) => {
            const p = Math.min((t - inicio) / ms, 1);
            setActual(Math.round(valor * (1 - (1 - p) ** 3)));   // frena al llegar
            if (p < 1) cuadro = requestAnimationFrame(paso);
        };
        cuadro = requestAnimationFrame(paso);
        return () => cancelAnimationFrame(cuadro);
    }, [valor, ms]);
    return actual;
}
