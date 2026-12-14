import React, { useState } from 'react';
import { evento } from '../utils/analitica';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { User, Lock, Mail, Phone, ArrowRight, ArrowLeft, Loader2, Check, Store, UtensilsCrossed, Briefcase, HeartPulse, Home, GraduationCap, Package, MessageSquare } from 'lucide-react';
import AvatarEditor from '../components/avatar/AvatarEditor';
import { DEFAULT_AVATAR } from '../components/avatar/avatarConfig';
import FeedbackMessage from '../components/FeedbackMessage';
import AuthLayout from '../components/AuthLayout';
import { businessService } from '../services/api';
import { esPlanCaja } from '../utils/planFeatures';
import { PLANES_VENTA, CONSEJOS_CAJA, NOTA_CONSEJOS, pesos } from '../utils/planesVenta';

const inputCls =
    'w-full h-11 bg-bg border border-border rounded-xl pl-12 pr-4 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors';
const labelCls = 'block text-sm font-semibold text-text mb-2';

const Field = ({ label, icon: Icon, ...props }) => (
    <div>
        <label className={labelCls}>{label}</label>
        <div className="relative">
            <Icon className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
            <input {...props} className={inputCls} />
        </div>
    </div>
);

const STEPS = ['Tu plan', 'Tus datos', 'Tu negocio', 'Tu personaje'];

// Los planes que se pueden escoger al crear la cuenta (la misma lista que valida la API).
// Lo que se elige aquí decide qué ve la persona después: la guía de la caja o la activación del bot.
const PLANES = [
    { id: 'emprendedor', icon: Store, prueba: '7 días gratis desde hoy', boton: 'Quiero la caja' },
    { id: 'starter', icon: MessageSquare, prueba: '7 días gratis desde que conectas WhatsApp', boton: 'Quiero el bot' },
].map((p) => ({ ...PLANES_VENTA[p.id], ...p }));

// El tipo de negocio precarga el mensaje de bienvenida y un catálogo demo (POST /business/plantilla)
const TIPOS = [
    { id: 'restaurante', label: 'Restaurante', icon: UtensilsCrossed },
    { id: 'retail', label: 'Tienda', icon: Store },
    { id: 'servicios', label: 'Servicios', icon: Briefcase },
    { id: 'salud', label: 'Salud', icon: HeartPulse },
    { id: 'inmobiliaria', label: 'Inmobiliaria', icon: Home },
    { id: 'educacion', label: 'Educación', icon: GraduationCap },
    { id: 'otro', label: 'Otro', icon: Package },
];

const RegisterPage = () => {
    // Un enlace como /register?plan=emprendedor llega con el plan ya escogido
    const [params] = useSearchParams();
    const planDelEnlace = PLANES.find((p) => p.id === params.get('plan'))?.id || '';
    const [plan, setPlan] = useState(planDelEnlace);
    const [step, setStep] = useState(planDelEnlace ? 2 : 1);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [terminos, setTerminos] = useState(false);
    const [negocio, setNegocio] = useState('');
    const [tipo, setTipo] = useState('');
    const [avatar, setAvatar] = useState({ ...DEFAULT_AVATAR });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const { register, updateUser } = useAuth();
    const navigate = useNavigate();

    const handleNext = (e) => {
        e.preventDefault();
        if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
            setError('La contraseña debe tener al menos 8 caracteres, con letras y números');
            return;
        }
        if (!terminos) {
            setError('Debes aceptar los términos y el tratamiento de datos para continuar');
            return;
        }
        setError('');
        setStep(3);
    };

    const elegirPlan = (id) => {
        setPlan(id);
        setError('');
        setStep(2);
    };

    const handleNegocio = (e) => {
        e.preventDefault();
        if (!tipo) {
            setError('Elige el tipo de negocio');
            return;
        }
        setError('');
        setStep(4);
    };

    const handleCreate = async () => {
        setIsLoading(true);
        setError('');

        const result = await register(name, email, password, phone, avatar, terminos, plan);

        if (result.success) {
            // Datos del negocio y plantilla: no bloquean la entrada al panel si fallan
            try {
                await businessService.saveOnboardingStep(2, { nombre_comercial: negocio, tipo_negocio: tipo });
                updateUser({ nombre: negocio });
                // La plantilla es del bot (mensaje y catálogo de ejemplo): la caja no la usa
                if (!esPlanCaja(plan)) await businessService.aplicarPlantilla(tipo);
            } catch (e) {
                console.error('Onboarding parcial:', e);
            }
            evento('registro_completo');
            navigate('/bienvenida');
        } else {
            setError(result.error || 'No pudimos crear la cuenta');
        }
        setIsLoading(false);
    };

    const elegido = PLANES.find((p) => p.id === plan);
    const conCaja = esPlanCaja(plan);

    return (
        <AuthLayout ancho={step === 4 ? 'max-w-4xl' : step === 2 ? 'max-w-md' : 'max-w-2xl'}>
          <div className="flex flex-col items-center">
            {/* Progreso */}
            <ol className="flex items-center gap-2 sm:gap-3 mb-8 list-none p-0">
                {STEPS.map((label, i) => {
                    const n = i + 1;
                    const done = step > n;
                    const active = step === n;
                    return (
                        <li key={label} className="flex items-center gap-2 sm:gap-3">
                            <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                    done || active ? 'bg-accent text-white' : 'bg-bg3 text-muted'
                                }`}
                            >
                                {done ? <Check size={16} /> : n}
                            </span>
                            <span className={`text-sm font-semibold whitespace-nowrap ${active ? 'text-text' : 'text-muted'} ${active ? '' : 'hidden sm:inline'}`}>{label}</span>
                            {i < STEPS.length - 1 && <span className="w-3 sm:w-6 h-px bg-border" />}
                        </li>
                    );
                })}
            </ol>

            <motion.div
                layout
                // En el paso del plan cada opción ya es una tarjeta: sin caja alrededor hay más ancho en el celular
                className={`w-full ${step === 1 ? '' : 'bg-bg border border-border rounded-3xl p-6 sm:p-8'}`}
            >
                {error && <FeedbackMessage type="error" className="mb-6">{error}</FeedbackMessage>}

                <AnimatePresence mode="wait">
                    {step === 1 ? (
                        <motion.div
                            key="plan"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                        >
                            <h1 className="font-head text-3xl font-bold mb-2">¿Qué necesitas?</h1>
                            <p className="text-muted text-sm mb-5">Elige tu plan. No pagas nada hoy y puedes cambiarlo después.</p>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {PLANES.map((p) => {
                                    const Icono = p.icon;
                                    return (
                                        <section key={p.id} aria-label={`Plan ${p.nombre}`} className="flex flex-col rounded-2xl border border-border bg-bg p-5">
                                            <div className="flex items-center gap-3">
                                                <span className="w-10 h-10 rounded-xl bg-accent-dim text-accent flex items-center justify-center shrink-0">
                                                    <Icono size={20} />
                                                </span>
                                                <h2 className="font-head text-xl font-bold">{p.titulo}</h2>
                                            </div>
                                            <p className="mt-3 text-sm text-muted">{p.para}</p>
                                            <p className="mt-3">
                                                <span className="font-head text-3xl font-bold tabular-nums">{pesos(p.precio)}</span>
                                                <span className="text-sm text-muted"> al mes{p.alDia ? `, unos ${p.alDia} al día` : ''}</span>
                                            </p>
                                            <p className="text-xs font-semibold text-accent mt-1">{p.prueba}</p>
                                            <ul className="list-none p-0 my-3 space-y-1.5 flex-1">
                                                {p.incluye.map((t) => (
                                                    <li key={t} className="flex items-start gap-2 text-sm">
                                                        <Check size={16} className="text-accent shrink-0 mt-0.5" />{t}
                                                    </li>
                                                ))}
                                            </ul>
                                            {p.conConsejos && (
                                                <div className="rounded-xl bg-accent-dim p-3 mb-4">
                                                    <p className="text-sm font-semibold">Además, tus números te dicen:</p>
                                                    <ul className="list-none p-0 m-0 mt-2 space-y-1 text-xs">
                                                        {CONSEJOS_CAJA.map((t) => <li key={t}>{t}</li>)}
                                                    </ul>
                                                    <p className="text-[11px] text-muted mt-2">{NOTA_CONSEJOS}</p>
                                                </div>
                                            )}
                                            {p.nota && <p className="text-xs text-muted mb-4">{p.nota}</p>}
                                            <button
                                                type="button"
                                                onClick={() => elegirPlan(p.id)}
                                                className="w-full h-12 bg-accent hover:bg-accent2 text-white font-semibold rounded-xl border-none cursor-pointer transition-colors"
                                            >
                                                {p.boton}
                                            </button>
                                        </section>
                                    );
                                })}
                            </div>
                        </motion.div>
                    ) : step === 2 ? (
                        <motion.form
                            key="datos"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            onSubmit={handleNext}
                            className="space-y-5"
                        >
                            <div className="mb-2">
                                <h1 className="font-head text-3xl font-bold mb-2">Crea tu cuenta</h1>
                                <p className="text-muted text-sm">
                                    {conCaja ? 'Con este correo y contraseña entras aquí y en la caja.' : 'Con este correo y contraseña entras a tu panel.'}
                                </p>
                            </div>

                            {elegido && (
                                <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-dim px-4 py-3">
                                    <p className="text-sm">
                                        <span className="font-semibold">Plan {elegido.nombre}</span>, {pesos(elegido.precio)} al mes
                                    </p>
                                    <button type="button" onClick={() => { setError(''); setStep(1); }} className="bg-transparent border-none p-0 text-sm font-semibold text-accent underline cursor-pointer">
                                        Cambiar
                                    </button>
                                </div>
                            )}

                            <Field label="Nombre completo" icon={User} type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
                            <Field label="Email" icon={Mail} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@email.com" />
                            <Field label="Teléfono (WhatsApp)" icon={Phone} type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+57 300 123 4567" />
                            <Field label="Contraseña" icon={Lock} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8, con letras y números" />

                            <label className="flex items-start gap-3 text-sm text-muted cursor-pointer leading-5">
                                <input
                                    type="checkbox"
                                    checked={terminos}
                                    onChange={(e) => setTerminos(e.target.checked)}
                                    className="mt-1 w-4 h-4 accent-[#C62828] shrink-0"
                                />
                                <span>
                                    Acepto los <Link to="/terminos" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">términos y condiciones</Link> y autorizo el <Link to="/privacidad#datos" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">tratamiento de mis datos personales</Link> según la Ley 1581 de 2012.
                                </span>
                            </label>

                            <button
                                type="submit"
                                className="w-full h-12 bg-accent hover:bg-accent2 text-white font-semibold rounded-xl flex items-center justify-center gap-2 border-none cursor-pointer transition-colors"
                            >
                                Continuar <ArrowRight size={18} />
                            </button>
                        </motion.form>
                    ) : step === 3 ? (
                        <motion.form
                            key="negocio"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            onSubmit={handleNegocio}
                            className="space-y-6"
                        >
                            <div>
                                <h1 className="font-head text-3xl font-bold mb-2">Cuéntanos de tu negocio</h1>
                                <p className="text-muted text-sm">
                                    {conCaja
                                        ? 'Con este nombre aparece tu negocio en la caja y en el panel.'
                                        : 'Con esto dejamos tu bot listo con un mensaje de bienvenida y un catálogo de ejemplo. El resto lo completas después, dentro del panel.'}
                                </p>
                            </div>

                            <Field label="Nombre de tu negocio" icon={Store} type="text" required value={negocio} onChange={(e) => setNegocio(e.target.value)} placeholder="Mi Tienda" />

                            <div>
                                <label className={labelCls}>Tipo de negocio</label>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    {TIPOS.map((t) => {
                                        const Icon = t.icon;
                                        const active = tipo === t.id;
                                        return (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => setTipo(t.id)}
                                                aria-pressed={active}
                                                className={`flex flex-col items-center gap-2 py-4 rounded-2xl border text-sm font-semibold cursor-pointer transition-colors ${
                                                    active ? 'border-accent bg-accent-dim text-accent' : 'border-border bg-bg text-text hover:border-muted'
                                                }`}
                                            >
                                                <Icon size={22} />
                                                {t.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-2">
                                <button
                                    type="button"
                                    onClick={() => { setError(''); setStep(2); }}
                                    className="h-12 px-5 rounded-xl bg-transparent text-accent font-semibold inline-flex items-center gap-2 border-none cursor-pointer hover:bg-accent-dim transition-colors"
                                >
                                    <ArrowLeft size={18} /> Atrás
                                </button>
                                <button
                                    type="submit"
                                    className="h-12 px-8 bg-accent hover:bg-accent2 text-white font-semibold rounded-xl inline-flex items-center gap-2 border-none cursor-pointer transition-colors"
                                >
                                    Continuar <ArrowRight size={18} />
                                </button>
                            </div>
                        </motion.form>
                    ) : (
                        <motion.div
                            key="avatar"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                        >
                            <div className="mb-8">
                                <h1 className="font-head text-3xl font-bold mb-2">Crea a tu personaje</h1>
                                <p className="text-muted text-sm max-w-xl">
                                    Será tu cara en el panel: te saludará cada día. Haz que se parezca a ti; podrás cambiarlo cuando quieras en Ajustes.
                                </p>
                            </div>

                            <AvatarEditor value={avatar} onChange={setAvatar} />

                            <div className="flex items-center justify-between mt-10">
                                <button
                                    type="button"
                                    onClick={() => { setError(''); setStep(3); }}
                                    className="h-12 px-5 rounded-xl bg-transparent text-accent font-semibold inline-flex items-center gap-2 border-none cursor-pointer hover:bg-accent-dim transition-colors"
                                >
                                    <ArrowLeft size={18} /> Atrás
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCreate}
                                    disabled={isLoading}
                                    className="h-12 px-8 bg-accent hover:bg-accent2 text-white font-semibold rounded-xl inline-flex items-center gap-2 border-none cursor-pointer transition-colors disabled:bg-bg3 disabled:text-muted disabled:cursor-not-allowed"
                                >
                                    {isLoading ? <Loader2 className="animate-spin" size={18} /> : <>Crear cuenta <ArrowRight size={18} /></>}
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>

            <p className="text-muted text-sm mt-6">
                ¿Ya tienes cuenta?{' '}
                <Link to="/login" className="text-accent font-semibold hover:underline">Iniciar sesión</Link>
            </p>
            <Link to="/" className="text-muted text-xs mt-3 hover:text-accent transition-colors no-underline">
                ← Volver a la página principal
            </Link>
          </div>
        </AuthLayout>
    );
};

export default RegisterPage;
