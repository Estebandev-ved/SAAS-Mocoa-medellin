import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, RefreshCw, Store, PackageOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import usePreferencias from '../hooks/usePreferencias';
import useConteo from '../hooks/useConteo';
import { formatearMoneda } from '../utils/preferencias';
import { leerHoy, textoDeError } from '../services/cajaDatos';
import Monograma from './caja/Monograma';
import ComoPagan from './caja/ComoPagan';
import ConsejosCaja from './caja/ConsejosCaja';
import { EsqueletoInicio } from './caja/Esqueletos';

const METODO = { NEQUI: 'Nequi', EFECTIVO: 'Efectivo', FIADO: 'Fiado', MIXTO: 'Mixto', REGALO: 'Regalo', CONSUMO: 'Consumo', FALTANTE: 'Faltante' };

function saludoDe(fecha = new Date()) {
    const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Bogota' }).format(fecha)) % 24;
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

const fechaLarga = () => {
    const t = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Bogota' }).format(new Date());
    return t.charAt(0).toUpperCase() + t.slice(1);
};

// El anillo de la meta: cuánto del objetivo de ventas del día va cumplido.
function AnilloMeta({ total, meta, racha, dinero }) {
    const R = 52;
    const C = 2 * Math.PI * R;
    const [pintado, setPintado] = useState(false);
    useEffect(() => { const t = requestAnimationFrame(() => setPintado(true)); return () => cancelAnimationFrame(t); }, []);
    const avance = meta > 0 && pintado ? Math.min(total / meta, 1) : 0;
    const avanceReal = meta > 0 ? Math.min(total / meta, 1) : 0;
    const cumplida = meta > 0 && total >= meta;
    return (
        <div className="flex items-center gap-5">
            <div className="relative shrink-0" style={{ width: 128, height: 128 }}>
                <svg viewBox="0 0 128 128" width="128" height="128" className="-rotate-90" role="img"
                    aria-label={meta > 0 ? `Llevas el ${Math.round(avanceReal * 100)}% de la meta del día` : 'Sin meta diaria'}>
                    <circle cx="64" cy="64" r={R} fill="none" strokeWidth="10" className="stroke-bg3" />
                    <circle cx="64" cy="64" r={R} fill="none" strokeWidth="10" strokeLinecap="round"
                        className="stroke-accent transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
                        strokeDasharray={C} strokeDashoffset={C * (1 - avance)} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-head text-2xl font-bold tabular-nums">
                    {meta > 0 ? `${Math.round(avanceReal * 100)}%` : '—'}
                </span>
            </div>
            <div className="min-w-0">
                <p className="font-head font-bold">{cumplida ? '¡Meta cumplida!' : 'Meta del día'}</p>
                {meta > 0 ? (
                    <>
                        <p className="text-sm text-muted">{dinero(total)} de {dinero(meta)}</p>
                        {racha > 0 && <p className="text-xs text-accent mt-1 font-medium">{racha} {racha === 1 ? 'día' : 'días'} seguidos cumpliéndola</p>}
                    </>
                ) : (
                    <p className="text-sm text-muted">Ponla en tu caja, en Ajustes, y aquí verás cuánto te falta.</p>
                )}
            </div>
        </div>
    );
}

export default function InicioCaja() {
    const { user } = useAuth();
    const prefs = usePreferencias();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');

    const cargar = useCallback(async (forzar = false) => {
        setCargando(true);
        setError('');
        try {
            setData(await leerHoy({ forzar }));
        } catch (e) {
            setError(textoDeError(e));
        } finally {
            setCargando(false);
        }
    }, []);
    useEffect(() => { cargar(); }, [cargar]);

    const dinero = (n) => formatearMoneda(n || 0, prefs);
    const nombre = data?.negocio?.nombre || user?.nombre || 'tu negocio';
    const hoy = data?.hoy;
    const sinVentas = hoy && hoy.unidades === 0;
    const totalVisible = useConteo(hoy?.total || 0);
    const masVendido = hoy?.porSabor?.length ? Math.max(...hoy.porSabor.map((s) => s.unidades)) : 0;

    return (
        <div className="min-h-screen bg-bg2">
            <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
                <header className="flex flex-wrap items-center gap-4 mb-8">
                    <div className="flex items-center gap-4 flex-1 min-w-[16rem]">
                        <Monograma nombre={nombre} tamano={60} />
                        <div className="min-w-0">
                            <p className="text-sm text-muted">{fechaLarga()}</p>
                            <h1 className="font-head text-2xl sm:text-3xl font-bold text-text break-words">{saludoDe()}, {nombre}</h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button type="button" onClick={() => cargar(true)} aria-label="Actualizar"
                            className="p-2.5 rounded-xl border border-border text-muted hover:text-accent transition-colors">
                            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
                        </button>
                        <button type="button" onClick={() => navigate('/caja')}
                            className="flex-1 sm:flex-none justify-center inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-bg font-semibold hover:opacity-90 transition-opacity">
                            <Store className="w-4 h-4" /> Abrir mi caja
                        </button>
                    </div>
                </header>

                {error && (
                    <div role="alert" className="bg-danger/10 border border-danger/20 p-4 rounded-xl flex items-center gap-3 text-danger-text text-sm mb-6">
                        <AlertCircle size={18} className="shrink-0" /><span>{error}</span>
                    </div>
                )}

                {cargando && !data && !error && <EsqueletoInicio />}

                {hoy && (
                    <>
                        <section className="glass rounded-3xl border border-border p-6 sm:p-8 mb-6 grid gap-8 lg:grid-cols-[1.3fr_1fr] items-center">
                            <div>
                                <p className="text-sm text-muted mb-1">Vendido hoy</p>
                                <p className="font-head font-bold tabular-nums leading-none text-[2.75rem] sm:text-6xl break-words">{dinero(totalVisible)}</p>
                                <p className="mt-3 text-muted">
                                    {sinVentas
                                        ? 'Todavía no vendes hoy. En cuanto registres la primera venta, aparece aquí.'
                                        : <>{hoy.unidades} {hoy.unidades === 1 ? 'venta' : 'ventas'} · te quedan <b className="text-text tabular-nums">{dinero(hoy.ganancia)}</b> de ganancia</>}
                                </p>
                                {sinVentas && (
                                    <button type="button" onClick={() => navigate('/caja')}
                                        className="mt-4 inline-flex items-center gap-2 bg-transparent border-none p-0 text-sm font-semibold text-accent underline cursor-pointer">
                                        Cómo poner la caja en tu celular
                                    </button>
                                )}
                                {!sinVentas && <div className="mt-6 max-w-md"><ComoPagan nequi={hoy.nequi} efectivo={hoy.efectivo} dinero={dinero} /></div>}
                            </div>
                            <div className="lg:border-l lg:border-border lg:pl-8">
                                <AnilloMeta total={hoy.total} meta={data.meta?.valor || 0} racha={data.meta?.racha || 0} dinero={dinero} />
                            </div>
                        </section>

                        <ConsejosCaja dinero={dinero} />

                        <div className="grid gap-6 lg:grid-cols-3">
                            <section className="glass rounded-2xl border border-border p-5">
                                <h2 className="font-head font-bold mb-4">Lo que más sale hoy</h2>
                                {hoy.porSabor.length === 0 ? (
                                    <p className="text-sm text-muted">Aquí verás tus productos más vendidos del día.</p>
                                ) : (
                                    <ul className="space-y-3">
                                        {hoy.porSabor.map((s) => (
                                            <li key={s.sabor}>
                                                <div className="flex justify-between text-sm mb-1"><span className="truncate pr-2">{s.sabor}</span><span className="tabular-nums text-muted">{s.unidades}</span></div>
                                                <div className="h-1.5 rounded-full bg-bg3"><div className="h-full rounded-full bg-accent" style={{ width: `${(s.unidades / masVendido) * 100}%` }} /></div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>

                            <section className="glass rounded-2xl border border-border p-5">
                                <h2 className="font-head font-bold mb-4">Últimas ventas</h2>
                                {data.ultimas.length === 0 ? (
                                    <p className="text-sm text-muted">Todavía no hay ventas hoy.</p>
                                ) : (
                                    <ul className="divide-y divide-border">
                                        {data.ultimas.map((v) => (
                                            <li key={v.clientUid} className="flex items-center justify-between gap-3 py-2 text-sm">
                                                <span className="min-w-0"><span className="block truncate">{v.sabor}</span><span className="text-xs text-muted">{v.hora} · {METODO[v.metodo] || v.metodo}</span></span>
                                                <span className="tabular-nums font-medium">{dinero(v.total)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>

                            <section className="glass rounded-2xl border border-border p-5">
                                <h2 className="font-head font-bold mb-4">Se te está acabando</h2>
                                {data.porAcabar.length === 0 ? (
                                    <p className="flex items-center gap-2 text-sm text-muted"><PackageOpen className="w-4 h-4" /> Tu inventario está bien por ahora.</p>
                                ) : (
                                    <ul className="space-y-2">
                                        {data.porAcabar.map((p) => (
                                            <li key={p.id} className="flex items-center justify-between text-sm">
                                                <span className="truncate pr-2">{p.nombre}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium tabular-nums ${p.stock <= 0 ? 'bg-danger/15 text-danger-text' : 'bg-warn/20 text-warn-text'}`}>
                                                    {p.stock <= 0 ? 'Agotado' : `Quedan ${p.stock}`}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        </div>

                        <button type="button" onClick={() => navigate('/analytics')}
                            className="mt-6 inline-flex items-center gap-2 text-accent font-medium hover:underline">
                            Ver todas mis estadísticas <ArrowRight className="w-4 h-4" />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
