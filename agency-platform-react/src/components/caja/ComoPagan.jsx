// Una sola barra con lo que entró por Nequi y lo que entró en efectivo, con su porcentaje.
export default function ComoPagan({ nequi = 0, efectivo = 0, dinero }) {
    const total = nequi + efectivo;
    if (total <= 0) return <p className="text-sm text-muted">Todavía no hay cobros en este periodo.</p>;
    const pNequi = Math.round((nequi / total) * 100);
    const pEfectivo = 100 - pNequi;
    return (
        <div>
            <div className="flex h-3 rounded-full overflow-hidden bg-bg3" role="img"
                aria-label={`Nequi ${pNequi}%, efectivo ${pEfectivo}%`}>
                <div className="bg-accent" style={{ width: `${pNequi}%` }} />
                <div className="bg-accent/30" style={{ width: `${pEfectivo}%` }} />
            </div>
            <dl className="grid grid-cols-2 gap-4 mt-3 text-sm">
                <div>
                    <dt className="flex items-center gap-2 text-muted"><i className="inline-block w-2.5 h-2.5 rounded-sm bg-accent" />Nequi · {pNequi}%</dt>
                    <dd className="font-semibold tabular-nums">{dinero(nequi)}</dd>
                </div>
                <div>
                    <dt className="flex items-center gap-2 text-muted"><i className="inline-block w-2.5 h-2.5 rounded-sm bg-accent/30" />Efectivo · {pEfectivo}%</dt>
                    <dd className="font-semibold tabular-nums">{dinero(efectivo)}</dd>
                </div>
            </dl>
        </div>
    );
}
