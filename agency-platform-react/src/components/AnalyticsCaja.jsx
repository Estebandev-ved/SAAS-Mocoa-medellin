import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { leerAnaliticas, textoDeError } from '../services/cajaDatos';
import usePreferencias from '../hooks/usePreferencias';
import { formatearMoneda } from '../utils/preferencias';
import { rangoDePeriodo, variacion, maximo, indiceDelMejor, horaCorta, diaLargo } from '../utils/analiticasCaja';
import { useAuth } from '../context/AuthContext';
import Monograma from './caja/Monograma';
import ComoPagan from './caja/ComoPagan';
import EmptyState from './EmptyState';
import { EsqueletoEstadisticas } from './caja/Esqueletos';

const PERIODOS = [
    { id: '7', etiqueta: '7 días' },
    { id: '30', etiqueta: '30 días' },
    { id: 'mes', etiqueta: 'Este mes' },
];

function Variacion({ actual, anterior }) {
    const v = variacion(actual, anterior);
    if (v === null) return <p className="text-xs text-muted mt-2">Sin periodo anterior para comparar</p>;
    const sube = v >= 0;
    const Flecha = sube ? TrendingUp : TrendingDown;
    return (
        <p className={`text-xs mt-2 inline-flex items-center gap-1 font-medium ${sube ? 'text-success' : 'text-danger-text'}`}>
            <Flecha className="w-3.5 h-3.5" aria-hidden="true" />
            {sube ? '+' : ''}{v}% frente al periodo anterior
        </p>
    );
}

function Dato({ titulo, valor, pie }) {
    return (
        <div className="glass rounded-2xl p-5 border border-border">
            <p className="text-sm text-muted">{titulo}</p>
            <p className="font-head text-xl sm:text-2xl font-bold tabular-nums mt-1 whitespace-nowrap">{valor}</p>
            {pie}
        </div>
    );
}

// Barras con la mejor resaltada y una frase que dice lo que hay que ver.
function Barras({ titulo, frase, datos, formato, alto = 144 }) {
    const tope = maximo(datos.map((d) => d.valor));
    const mejor = indiceDelMejor(datos.map((d) => d.valor));
    return (
        <section className="glass rounded-2xl p-5 border border-border">
            <h3 className="font-head font-bold">{titulo}</h3>
            <p className="text-sm text-muted mt-1 mb-4 min-h-[1.25rem]">{tope === 0 ? 'Todavía no hay datos en este periodo.' : frase}</p>
            {tope > 0 && (
                <div className="flex items-end gap-[3px] border-b border-border" style={{ height: alto }} role="img" aria-label={`${titulo}: ${frase}`}>
                    {datos.map((d, i) => (
                        <div key={i} className="flex-1 min-w-0 h-full flex items-end" title={`${d.titulo}: ${formato(d.valor)}`}>
                            <div
                                className={`w-full rounded-t-[3px] transition-colors ${i === mejor ? 'bg-accent' : 'bg-accent/30 hover:bg-accent/55'}`}
                                style={{ height: `${d.valor > 0 ? Math.max((d.valor / tope) * 100, 3) : 0}%` }}
                            />
                        </div>
                    ))}
                </div>
            )}
            {tope > 0 && (
                <div className="flex gap-[3px] mt-1.5">
                    {datos.map((d, i) => (
                        <span key={i} className="flex-1 min-w-0 flex justify-center text-[10px] text-muted tabular-nums whitespace-nowrap">{d.mostrar ? d.corta : ''}</span>
                    ))}
                </div>
            )}
        </section>
    );
}

export default function AnalyticsCaja() {
    const prefs = usePreferencias();
    const { user } = useAuth();
    const navigate = useNavigate();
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
                const r = await leerAnaliticas({ desde, hasta, mes: hasta.slice(0, 7) });
                if (vigente) setData(r);
            } catch (e) {
                if (!vigente) return;
                setData(null);
                setError(textoDeError(e));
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
    const nombre = data?.negocio?.nombre || user?.nombre || 'tu negocio';

    const porDia = useMemo(() => (r?.porDia || []).map((d, i, a) => ({
        valor: d.total, titulo: diaLargo(d.dia), corta: d.dia.slice(8),
        mostrar: a.length <= 10 || i % Math.ceil(a.length / 8) === 0,
    })), [r]);
    const porHora = useMemo(() => (r?.porHora || []).filter((h) => h.clave >= 5 || h.unidades > 0).map((h) => ({
        valor: h.unidades, titulo: horaCorta(h.clave), clave: h.clave, corta: horaCorta(h.clave).replace(' a. m.', 'a').replace(' p. m.', 'p'), mostrar: h.clave % 3 === 0,
    })), [r]);
    const porSemana = useMemo(() => (r?.porDiaSemana || []).map((d) => ({
        valor: d.unidades, titulo: d.nombre, corta: d.nombre.slice(0, 3), mostrar: true,
    })), [r]);

    const mejorDia = porDia[indiceDelMejor(porDia.map((d) => d.valor))];
    const horaPico = porHora[indiceDelMejor(porHora.map((d) => d.valor))];
    const mejorSemana = porSemana[indiceDelMejor(porSemana.map((d) => d.valor))];
    const maxProducto = Math.max(1, ...(r?.porSabor || []).map((p) => p.ingresos));

    return (
        <div className="min-h-screen bg-bg2">
            <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
                <header className="flex flex-wrap items-center gap-4 mb-8">
                    <div className="flex items-center gap-4 flex-1 min-w-[16rem]">
                        <Monograma nombre={nombre} tamano={52} />
                        <div className="min-w-0">
                            <h1 className="font-head text-2xl sm:text-3xl font-bold break-words">Estadísticas</h1>
                            <p className="text-muted">{nombre} · lo que vendes y ganas en tu caja</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <div role="group" aria-label="Periodo" className="flex flex-1 sm:flex-none rounded-xl border border-border overflow-hidden bg-bg">
                            {PERIODOS.map((p) => (
                                <button key={p.id} type="button" onClick={() => setPeriodo(p.id)} aria-pressed={periodo === p.id}
                                    className={`flex-1 whitespace-nowrap px-3 sm:px-4 py-2 text-sm transition-colors ${periodo === p.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:text-text'}`}>
                                    {p.etiqueta}
                                </button>
                            ))}
                        </div>
                        <button type="button" onClick={() => setIntento((n) => n + 1)} aria-label="Actualizar"
                            className="p-2.5 rounded-xl border border-border text-muted hover:text-accent transition-colors">
                            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </header>

                {error && (
                    <div role="alert" className="bg-danger/10 border border-danger/20 p-4 rounded-xl flex items-center gap-3 text-danger-text text-sm mb-6">
                        <AlertCircle size={18} className="shrink-0" /><span>{error}</span>
                    </div>
                )}
                {cargando && !data && !error && <EsqueletoEstadisticas />}

                {t && t.unidades === 0 && (
                    <EmptyState character="nova" title="Todavía no hay ventas en este periodo"
                        description="Cuando vendas desde tu caja, aquí verás cuánto ganas, tus mejores días y lo que más se vende."
                        action={<button type="button" onClick={() => navigate('/caja')} className="px-5 py-2.5 rounded-xl bg-accent text-bg font-semibold hover:opacity-90 transition-opacity">Abrir mi caja</button>} />
                )}

                {t && t.unidades > 0 && (
                    <div className={`transition-opacity ${cargando ? 'opacity-60' : ''}`}>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                            <div className="col-span-2 rounded-2xl p-6 bg-accent-dim border border-accent/20">
                                <p className="text-sm text-muted">Lo que te queda (ganancia)</p>
                                <p className="font-head text-4xl sm:text-5xl font-bold tabular-nums mt-1 leading-tight break-words">{dinero(t.ganancia)}</p>
                                <Variacion actual={t.ganancia} anterior={r.anterior?.ganancia} />
                            </div>
                            <Dato titulo="Ventas" valor={dinero(t.ventas)} pie={<Variacion actual={t.ventas} anterior={r.anterior?.ventas} />} />
                            <Dato titulo="Ticket promedio" valor={dinero(r.analisis?.ticketPromedio)}
                                pie={<p className="text-xs text-muted mt-2">{r.analisis?.compras || 0} compras · {t.unidades} unidades</p>} />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                            <Barras titulo="Ventas por día" datos={porDia} formato={dinero}
                                frase={mejorDia && `Tu mejor día fue el ${mejorDia.titulo}: ${dinero(mejorDia.valor)}.`} />
                            <Barras titulo="Horas en que más vendes" datos={porHora} formato={(n) => `${n} unidades`}
                                frase={horaPico && `Tu hora pico es a las ${horaPico.titulo}: ten todo listo antes.`} />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                            <section className="glass rounded-2xl p-5 border border-border lg:col-span-2">
                                <h3 className="font-head font-bold mb-4">Lo que más te deja</h3>
                                {(r.porSabor || []).length === 0 ? (
                                    <p className="text-sm text-muted">Todavía no hay ventas en este periodo.</p>
                                ) : (
                                    <ul className="divide-y divide-border">
                                        {r.porSabor.slice(0, 8).map((p) => (
                                            <li key={p.sabor} className="py-3">
                                                <div className="flex items-baseline justify-between gap-3">
                                                    <span className="font-medium truncate">{p.sabor}</span>
                                                    <span className="text-sm text-success font-semibold tabular-nums shrink-0">{dinero(p.ganancia)}</span>
                                                </div>
                                                <div className="mt-1.5 h-1.5 rounded-full bg-bg3"><div className="h-full rounded-full bg-accent" style={{ width: `${(p.ingresos / maxProducto) * 100}%` }} /></div>
                                                <p className="text-xs text-muted mt-1 tabular-nums">{p.unidades} unidades · vendiste {dinero(p.ingresos)}</p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>

                            <section className="glass rounded-2xl p-5 border border-border">
                                <h3 className="font-head font-bold mb-4">Cómo te pagan</h3>
                                <ComoPagan nequi={t.nequi} efectivo={t.efectivo} dinero={dinero} />
                                <dl className="space-y-2 text-sm mt-5 pt-4 border-t border-border">
                                    <div className="flex justify-between"><dt className="text-muted">Gastos</dt><dd className="tabular-nums">{dinero(t.gastos)}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted">Mermas</dt><dd className="tabular-nums">{dinero(t.mermas)}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted">Fiado por cobrar</dt><dd className="text-warn-text font-medium tabular-nums">{dinero(r.fiados?.pendiente)}</dd></div>
                                    <div className="flex justify-between"><dt className="text-muted">Fiado ya cobrado</dt><dd className="tabular-nums">{dinero(r.fiados?.cobrado)}</dd></div>
                                </dl>
                                <p className="text-xs text-muted mt-4">Vendiste en {r.analisis?.diasConVenta || 0} de {r.analisis?.diasDelPeriodo || 0} días.</p>
                            </section>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <Barras titulo="Días de la semana" datos={porSemana} formato={(n) => `${n} unidades`} alto={120}
                                frase={mejorSemana && `Los ${mejorSemana.titulo} son tu día más fuerte.`} />

                            {mes && (
                                <section className="glass rounded-2xl p-5 border border-border">
                                    <h3 className="font-head font-bold capitalize">{mes.nombre || 'Este mes'}</h3>
                                    <p className="text-sm text-muted mb-4">{mes.enCurso ? `Van ${mes.diasTranscurridos} de ${mes.diasDelMes} días` : 'Mes cerrado'}</p>
                                    <p className="text-sm text-muted">Ganancia real del mes</p>
                                    <p className="font-head text-3xl font-bold tabular-nums text-success">{dinero(mes.gananciaReal)}</p>
                                    <dl className="space-y-2 text-sm mt-4 pt-4 border-t border-border">
                                        <div className="flex justify-between"><dt className="text-muted">Ventas del mes</dt><dd className="tabular-nums">{dinero(mes.ventas)}</dd></div>
                                        <div className="flex justify-between"><dt className="text-muted">Gastos y equipo</dt><dd className="tabular-nums">{dinero((mes.gastos || 0) + (mes.equipo || 0))}</dd></div>
                                        {mes.proyeccion != null && (
                                            <div className="flex justify-between"><dt className="text-muted">A este ritmo cerrarías en</dt><dd className="tabular-nums font-medium">{dinero(mes.proyeccion)}</dd></div>
                                        )}
                                        {mes.equilibrio?.granizadosAlDia != null && (
                                            <div className="flex justify-between"><dt className="text-muted">Para cubrir gastos necesitas</dt><dd className="tabular-nums">{mes.equilibrio.granizadosAlDia} ventas al día</dd></div>
                                        )}
                                    </dl>
                                    {(mes.consejos || []).length > 0 && (
                                        <ul className="mt-4 space-y-1.5 text-sm bg-bg2 rounded-xl p-3">
                                            {mes.consejos.slice(0, 3).map((c, i) => <li key={i} className="text-muted">{c}</li>)}
                                        </ul>
                                    )}
                                </section>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
