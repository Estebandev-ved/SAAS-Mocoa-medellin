import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, ExternalLink, LayoutDashboard, Loader2, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// La caja es una app aparte, con su propia dirección. VITE_CAJA_URL la cambia sin tocar código.
const CAJA_URL = (import.meta.env.VITE_CAJA_URL || 'https://caja.dopaminaeventos.shop').replace(/\/+$/, '');
const CAJA_DIRECCION = CAJA_URL.replace(/^https?:\/\//, '');

function Numero({ n }) {
    return <span className="w-7 h-7 rounded-full bg-accent text-white text-sm font-bold flex items-center justify-center shrink-0">{n}</span>;
}

// Explica las dos pantallas (la caja y el panel) y cómo dejar la caja en el celular.
export default function GuiaCaja({ onAbrir, abriendo, conBotonDelPanel = true }) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [copiado, setCopiado] = useState(false);
    const correo = user?.email || user?.email_dueno || '';

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(CAJA_URL);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2000);
        } catch {
            // Sin permiso para el portapapeles: la dirección queda a la vista para escribirla
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
                <section className="flex flex-col rounded-2xl border border-accent bg-accent-dim p-5">
                    <Store className="w-7 h-7 text-accent mb-3" aria-hidden="true" />
                    <h2 className="font-head text-xl font-bold text-text">La caja: aquí vendes</h2>
                    <p className="text-sm text-muted mt-1 mb-5 flex-1">Anotas cada venta y cada gasto, y llevas tu inventario. Es la que usas todos los días.</p>
                    <button type="button" onClick={onAbrir} disabled={abriendo}
                        className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent2 text-white text-sm font-semibold border-none cursor-pointer transition-colors disabled:opacity-60">
                        {abriendo
                            ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            : <ExternalLink className="w-4 h-4" aria-hidden="true" />}
                        {abriendo ? 'Abriendo…' : 'Abrir la caja'}
                    </button>
                </section>

                <section className="flex flex-col rounded-2xl border border-border bg-bg p-5">
                    <LayoutDashboard className="w-7 h-7 text-muted mb-3" aria-hidden="true" />
                    <h2 className="font-head text-xl font-bold text-text">Este panel: aquí miras</h2>
                    <p className="text-sm text-muted mt-1 mb-5 flex-1">Cuánto vendiste, qué sale más y qué se está acabando. Se llena solo con lo que anotas en la caja.</p>
                    {conBotonDelPanel && (
                        <button type="button" onClick={() => navigate('/dashboard')}
                            className="w-full h-12 rounded-xl bg-transparent border border-border text-text text-sm font-semibold cursor-pointer hover:border-accent hover:text-accent transition-colors">
                            Ver mi negocio
                        </button>
                    )}
                </section>
            </div>

            <section className="rounded-2xl border border-border bg-bg p-5 sm:p-6">
                <h2 className="font-head text-xl font-bold text-text">Déjala en tu celular</h2>
                <p className="text-sm text-muted mt-1 mb-5">Es la misma cuenta: no tienes que registrarte otra vez.</p>
                <ol className="list-none p-0 m-0 space-y-5">
                    <li className="flex gap-3">
                        <Numero n={1} />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-text">Abre esta dirección en el celular</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <a href={CAJA_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent break-all">{CAJA_DIRECCION}</a>
                                <button type="button" onClick={copiar}
                                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-bg text-text text-xs font-semibold cursor-pointer hover:border-accent">
                                    {copiado ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copiado ? 'Copiada' : 'Copiar'}
                                </button>
                            </div>
                        </div>
                    </li>
                    <li className="flex gap-3">
                        <Numero n={2} />
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-text">Entra con tu cuenta de Antigravity</p>
                            <p className="text-sm text-muted mt-1 break-words">
                                {correo ? <>Correo <b className="text-text">{correo}</b> y la misma contraseña que usas aquí.</> : 'El mismo correo y la misma contraseña que usas aquí.'}
                            </p>
                        </div>
                    </li>
                    <li className="flex gap-3">
                        <Numero n={3} />
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-text">Ponla en la pantalla de inicio, como una app</p>
                            <p className="text-sm text-muted mt-1"><b className="text-text">iPhone:</b> en Safari, botón Compartir y luego «Agregar a inicio».</p>
                            <p className="text-sm text-muted mt-1"><b className="text-text">Android:</b> en Chrome, menú de tres puntos y luego «Instalar app» o «Agregar a pantalla principal».</p>
                        </div>
                    </li>
                </ol>
            </section>
        </div>
    );
}
