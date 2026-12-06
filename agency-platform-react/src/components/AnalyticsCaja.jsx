import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertCircle, RefreshCw, TrendingUp, TrendingDown, Wallet, ShoppingBag, Receipt, PiggyBank } from 'lucide-react';
import { api } from '../services/api';
import usePreferencias from '../hooks/usePreferencias';
import { formatearMoneda } from '../utils/preferencias';
import { rangoDePeriodo, variacion, maximo } from '../utils/analiticasCaja';

const PERIODOS = [
    { id: '7', etiqueta: '7 días' },
    { id: '30', etiqueta: '30 días' },
    { id: 'mes', etiqueta: 'Este mes' },
];

function Tarjeta({ icono: Icono, titulo, valor, pie, tono = 'text-text' }) {
    return (
        <div className="glass rounded-2xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-2 text-muted">
                <Icono className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs">{titulo}</span>
            </div>
            <p className={`text-2xl font-bold ${tono}`}>{valor}</p>
            {pie}
        </div>
    );
}

function Variacion({ actual, anterior }) {
    const v = variacion(actual, anterior);
    if (v === null) return <p className="text-xs text-muted mt-1">Sin periodo anterior para comparar</p>;
    const sube = v >= 0;
    const Flecha = sube ? TrendingUp : TrendingDown;
    return (
        <p className={`text-xs mt-1 flex items-center gap-1 ${sube ? 'text-success' : 'text-danger-text'}`}>
            <Flecha className="w-3 h-3" aria-hidden="true" />
            {sube ? '+' : ''}{v}% frente al periodo anterior
        </p>
    );
}

function Barras({ datos, etiqueta, titulo, formato }) {
    const tope = maximo(datos.map((d) => d.valor));
    return (
        <div className="glass rounded-2xl p-5 border border-border">
            <h3 className="font-head font-bold mb-4">{titulo}</h3>
            {tope === 0 ? (
                <p className="text-sm text-muted">Todavía no hay datos en este periodo.</p>
            ) : (
                <div className="flex items-end gap-1 h-36" role="img" aria-label={titulo}>
                    {datos.map((d, i) => (
                        <div key={i} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-1">
                            <div
                                className="w-full bg-accent/30 hover:bg-accent/60 rounded-t transition-colors"
                                style={{ height: `${Math.max((d.valor / tope) * 100, d.valor > 0 ? 3 : 0)}%` }}
                                title={`${etiqueta(d)}: ${formato(d.valor)}`}
                            />
                            {d.mostrar && <span className="text-[10px] text-muted truncate max-w-full">{d.corta}</span>}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function AnalyticsCaja() {
    const prefs = usePreferencias();
    const [periodo, setPeriodo] = useState('30');
    const [data, setData] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        let vigente = true;
        (async () => {
            setCargando(true);
            setError('');
            try {
                const { desde, hasta } = rangoDePeriodo(periodo);
                const r = await api.get('/caja/analiticas', { params: { desde, hasta, mes: hasta.slice(0, 7) } });
                if (vigente) setData(r.data);
            } catch (e) {
                if (!vigente) return;
                const codigo = e.response?.data?.codigo;
                setData(null);
                setError(codigo === 'CAJA_NEGOCIO_RESERVADO' || codigo === 'PLAN_INSUFICIENTE'
                    ? e.response.data.error
                    : 'No pudimos leer los datos de tu caja. Intenta de nuevo en un momento.');
            } finally {
                if (vigente) setCargando(false);
            }
        })();
        return () => { vigente = false; };
    }, [periodo, intento]);

    const dinero = (n) => formatearMoneda(n || 0, prefs);
    const r = data?.reporte;
    const t = r?.totales;
    const mes = data?.cierre;

    const porDia = useMemo(() => (r?.porDia || []).map((d, i, a) => ({
        valor: d.total,
        dia: d.dia,
        corta: d.dia.slice(8),
        mostrar: a.length <= 10 || i % Math.ceil(a.length / 8) === 0,
    })), [r]);
    const porHora = useMemo(() => (r?.porHora || []).map((h) => ({
        valor: h.unidades, corta: `${h.clave}h`, nombre: h.nombre, mostrar: h.clave % 3 === 0,
    })), [r]);
    const porSemana = useMemo(() => (r?.porDiaSemana || []).map((d) => ({
        valor: d.unidades, corta: d.nombre.slice(0, 3), nombre: d.nombre, mostrar: true,
    })), [r]);

    return (
        <div className="min-h-screen bg-bg p-6 lg:p-10">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                    <div>
                        <h1 className="font-head text-3xl font-bold mb-2">Estadísticas de {data?.negocio?.nombre || 'tu negocio'}</h1>
                        <p className="text-muted">Lo que vendes y ganas en tu caja, con los mismos datos que ves allá.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div role="group" aria-label="Periodo" className="flex rounded-xl border border-border overflow-hidden">
                            {PERIODOS.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setPeriodo(p.id)}
                                    aria-pressed={periodo === p.id}
                                    className={`px-4 py-2 text-sm transition-colors ${periodo === p.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:text-text'}`}
                                >
                                    {p.etiqueta}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={() => setIntento((n) => n + 1)}
                            aria-label="Actualizar"
                            className="p-2.5 rounded-xl border border-border text-muted hover:text-accent transition-colors"
                        >
                            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </div>

                {error && (
                    <div role="alert" className="bg-danger/10 border border-danger/20 p-4 rounded-xl flex items-center gap-3 text-danger-text text-sm mb-6">
                        <AlertCircle size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {cargando && !data && (
                    <div className="flex justify-center py-24"><Loader2 className="animate-spin text-accent" size={32} /></div>
                )}

                {t && (
                    <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                            <Tarjeta icono={Wallet} titulo="Ventas" valor={dinero(t.ventas)} tono="text-success"
                                pie={<Variacion actual={t.ventas} anterior={r.anterior?.ventas} />} />
                            <Tarjeta icono={PiggyBank} titulo="Ganancia" valor={dinero(t.ganancia)}
                                pie={<Variacion actual={t.ganancia} anterior={r.anterior?.ganancia} />} />
                            <Tarjeta icono={Receipt} titulo="Gastos" valor={dinero(t.gastos)}
                                pie={<p className="text-xs text-muted mt-1">Mermas: {dinero(t.mermas)}</p>} />
                            <Tarjeta icono={ShoppingBag} titulo="Ticket promedio" valor={dinero(r.analisis?.ticketPromedio)}
                                pie={<p className="text-xs text-muted mt-1">{r.analisis?.compras || 0} compras · {t.unidades} unidades</p>} />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                            <Barras titulo="Ventas por día" datos={porDia} etiqueta={(d) => d.dia} formato={dinero} />
                            <Barras titulo="Horas en que más vendes" datos={porHora} etiqueta={(d) => d.nombre} formato={(n) => `${n} unidades`} />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                            <div className="glass rounded-2xl p-5 border border-border lg:col-span-2">
                                <h3 className="font-head font-bold mb-4">Lo que más te deja</h3>
                                {(r.porSabor || []).length === 0 ? (
                                    <p className="text-sm text-muted">Todavía no hay ventas en este periodo.</p>
                                ) : (
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="text-left text-muted text-xs">
                                                <th className="pb-2 font-normal">Producto</th>
                                                <th className="pb-2 font-normal text-right">Unidades</th>
                                                <th className="pb-2 font-normal text-right">Ventas</th>
                                                <th className="pb-2 font-normal text-right">Ganancia</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {r.porSabor.slice(0, 8).map((p) => (
                                                <tr key={p.sabor} className="border-t border-border">
                                                    <td className="py-2 pr-2">{p.sabor}</td>
                                                    <td className="py-2 text-right">{p.unidades}</td>
                                                    <td className="py-2 text-right">{dinero(p.ingresos)}</td>
                                                    <td className="py-2 text-right text-success">{dinero(p.ganancia)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            <div className="glass rounded-2xl p-5 border border-border">
                                <h3 className="font-head font-bold mb-4">Cómo te pagan</h3>
                                <dl className="space-y-2 text-sm">
                                    <div className="flex justify-between"><dt className="text-muted">Nequi / transferencia</dt><dd>{dinero(t.nequi)}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted">Efectivo</dt><dd>{dinero(t.efectivo)}</dd></div>
                                    <div className="flex justify-between border-t border-border pt-2"><dt className="text-muted">Fiado por cobrar</dt><dd className="text-warn-text">{dinero(r.fiados?.pendiente)}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted">Fiado ya cobrado</dt><dd>{dinero(r.fiados?.cobrado)}</dd></div>
                                </dl>
                                <p className="text-xs text-muted mt-4">Vendiste en {r.analisis?.diasConVenta || 0} de {r.analisis?.diasDelPeriodo || 0} días.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                            <Barras titulo="Días de la semana" datos={porSemana} etiqueta={(d) => d.nombre} formato={(n) => `${n} unidades`} />

                            {mes && (
                                <div className="glass rounded-2xl p-5 border border-border">
                                    <h3 className="font-head font-bold mb-1">{mes.nombre || 'Este mes'}</h3>
                                    <p className="text-xs text-muted mb-4">{mes.enCurso ? `Va ${mes.diasTranscurridos} de ${mes.diasDelMes} días` : 'Mes cerrado'}</p>
                                    <dl className="space-y-2 text-sm">
                                        <div className="flex justify-between"><dt className="text-muted">Ventas del mes</dt><dd>{dinero(mes.ventas)}</dd></div>
                                        <div className="flex justify-between"><dt className="text-muted">Gastos y equipo</dt><dd>{dinero((mes.gastos || 0) + (mes.equipo || 0))}</dd></div>
                                        <div className="flex justify-between border-t border-border pt-2"><dt className="font-semibold">Ganancia real</dt><dd className="font-semibold text-success">{dinero(mes.gananciaReal)}</dd></div>
                                        {mes.proyeccion != null && (
                                            <div className="flex justify-between"><dt className="text-muted">A este ritmo cerrarías en</dt><dd>{dinero(mes.proyeccion)}</dd></div>
                                        )}
                                        {mes.equilibrio?.granizadosAlDia != null && (
                                            <div className="flex justify-between"><dt className="text-muted">Para cubrir gastos necesitas</dt><dd>{mes.equilibrio.granizadosAlDia} ventas al día</dd></div>
                                        )}
                                    </dl>
                                    {(mes.consejos || []).length > 0 && (
                                        <ul className="mt-4 space-y-1 text-xs text-muted list-disc pl-4">
                                            {mes.consejos.slice(0, 3).map((c, i) => <li key={i}>{c}</li>)}
                                        </ul>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
