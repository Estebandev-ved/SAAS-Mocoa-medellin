import React, { useEffect, useState } from 'react';
import { Check, Lightbulb } from 'lucide-react';
import { leerAnaliticas } from '../../services/cajaDatos';
import { rangoDePeriodo } from '../../utils/analiticasCaja';
import { CONSEJOS_CAJA, NOTA_CONSEJOS } from '../../utils/planesVenta';

// Lo que la caja concluye del mes con los datos del propio negocio. Si no se puede leer, no estorba:
// la portada ya avisa cuando la caja no responde.
export default function ConsejosCaja({ dinero }) {
    const [cierre, setCierre] = useState(null);

    useEffect(() => {
        let vigente = true;
        const { desde, hasta } = rangoDePeriodo('7');
        leerAnaliticas({ desde, hasta, mes: hasta.slice(0, 7) })
            .then((r) => { if (vigente) setCierre(r.cierre || null); })
            .catch(() => {});
        return () => { vigente = false; };
    }, []);

    if (!cierre) return null;
    const conVentas = cierre.unidades > 0 || cierre.ventas > 0;
    const consejos = (cierre.consejos || []).slice(0, 3);

    return (
        <section className="rounded-2xl border border-accent/30 bg-accent-dim p-5 sm:p-6 mb-6">
            <h2 className="font-head font-bold text-lg flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
                {conVentas ? 'Lo que dicen tus números este mes' : 'Lo que te van a decir tus números'}
            </h2>
            {conVentas ? (
                <ul className="mt-3 space-y-2 text-sm list-none p-0 m-0">
                    {cierre.proyeccion != null && (
                        <li>Si sigues a este ritmo, cierras el mes con <b className="tabular-nums">{dinero(cierre.proyeccion)}</b> de ganancia.</li>
                    )}
                    {consejos.map((c) => <li key={c}>{c}</li>)}
                </ul>
            ) : (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-sm list-none p-0 m-0">
                    {CONSEJOS_CAJA.map((c) => (
                        <li key={c} className="flex items-start gap-2"><Check className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />{c}</li>
                    ))}
                </ul>
            )}
            <p className="text-xs text-muted mt-3">{NOTA_CONSEJOS}</p>
        </section>
    );
}
