import React, { useState, useEffect } from 'react';
import { AVISO_SESION_VENCIDA } from '../services/sesionVencida';
import { limpiarCodigoApp, formatearCodigoRespaldo } from '../services/codigo2fa';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Lock, Mail, ArrowRight, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import BotonGoogle from '../components/BotonGoogle';
import { authService } from '../services/api';

const LoginPage = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    // Si llegó aquí porque su sesión venció, se le dice (si no, parece que la app lo sacó sin razón).
    const [sesionVencio] = useState(() => sessionStorage.getItem(AVISO_SESION_VENCIDA) === '1');
    useEffect(() => { sessionStorage.removeItem(AVISO_SESION_VENCIDA); }, []);

    const [token2fa, setToken2fa] = useState(null);
    const [codigo, setCodigo] = useState('');
    const [usarRespaldo, setUsarRespaldo] = useState(false);

    // Sin GOOGLE_CLIENT_ID en el servidor (o sin señal) no sale el botón.
    const [googleId, setGoogleId] = useState(null);
    useEffect(() => { authService.googleConfig().then((c) => setGoogleId(c.client_id)).catch(() => {}); }, []);

    const { login, login2fa, loginGoogle } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    // A dónde iba antes de que le pidieran iniciar sesión (p. ej. el pago al que lo mandó la caja).
    // Solo rutas internas de la propia app: nada de `//otro-sitio` ni enlaces completos.
    const destino = (() => {
        const from = location.state?.from;
        return typeof from === 'string' && /^\/(?![/\\])/.test(from) && !from.startsWith('/login') ? from : '/dashboard';
    })();

    // Vuelve al correo y la contraseña (o cambia de tipo de código) sin arrastrar lo escrito.
    const volver = () => { setToken2fa(null); setCodigo(''); setPassword(''); setError(''); setUsarRespaldo(false); };
    const cambiarTipoDeCodigo = () => { setUsarRespaldo((v) => !v); setCodigo(''); setError(''); };

    const enviar = async (codigoEscrito) => {
        if (isLoading) return;
        setIsLoading(true);
        setError('');

        recibir(token2fa ? await login2fa(token2fa, codigoEscrito) : await login(email, password));
    };

    const conGoogle = async (credential) => {
        setIsLoading(true);
        setError('');
        recibir(await loginGoogle(credential));
    };

    const recibir = (result) => {
        if (result.requiere2fa) {
            setToken2fa(result.token2fa);
            setIsLoading(false);
            return;
        }

        if (result.success) {
            const rol = result.negocio?.rol;
            if (rol === 'admin' || rol === 'superadmin') {
                navigate('/admin');
                return;
            }
            navigate(destino, { replace: true });
        } else {
            setError(result.error);
            if (result.expirado) { setToken2fa(null); setCodigo(''); setPassword(''); setUsarRespaldo(false); }
            else if (token2fa) setCodigo('');
            // El servidor ya no puede leer la app autenticadora: solo sirve un código de respaldo.
            if (result.codigo === '2FA_ILEGIBLE') setUsarRespaldo(true);
        }
        setIsLoading(false);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        enviar(codigo);
    };

    // Con los 6 dígitos completos se envía solo, sin tener que tocar el botón.
    const escribirCodigo = (valor) => {
        if (usarRespaldo) { setCodigo(formatearCodigoRespaldo(valor)); return; }
        const limpio = limpiarCodigoApp(valor);
        setCodigo(limpio);
        if (limpio.length === 6 && limpio !== codigo) enviar(limpio);
    };

    return (
        <AuthLayout>
            <div>
                <div className="mb-8">
                    <h1 className="font-head text-3xl font-bold mb-2">{token2fa ? 'Un paso más' : 'Bienvenido de vuelta'}</h1>
                    <p className="text-muted text-sm">{token2fa ? 'Confirma que eres tú para entrar a tu cuenta.' : 'Entra para ver cómo va tu negocio.'}</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {sesionVencio && !error && (
                        <p role="status" className="bg-warn/15 text-warn-text p-4 rounded-xl text-sm">
                            Tu sesión venció. Vuelve a iniciar sesión para continuar.
                        </p>
                    )}
                    {error && (
                        <motion.div 
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-danger/10 border border-danger/20 p-4 rounded-xl flex items-center gap-3 text-danger-text text-sm"
                        >
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{error}</span>
                        </motion.div>
                    )}

                    {token2fa ? (
                    <div className="space-y-2">
                        <label htmlFor="codigo-2fa" className="text-xs font-mono uppercase tracking-wider text-muted px-1">
                            {usarRespaldo ? 'Código de respaldo' : 'Código de verificación'}
                        </label>
                        <div className="relative">
                            <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                            <input
                                id="codigo-2fa"
                                key={usarRespaldo ? 'respaldo' : 'app'}
                                type="text"
                                inputMode={usarRespaldo ? 'text' : 'numeric'}
                                autoComplete={usarRespaldo ? 'off' : 'one-time-code'}
                                autoCapitalize="characters"
                                spellCheck={false}
                                autoFocus
                                required
                                readOnly={isLoading}
                                value={codigo}
                                onChange={(e) => escribirCodigo(e.target.value)}
                                className="w-full bg-bg border border-border rounded-xl py-3.5 pl-12 pr-4 text-text tracking-widest focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                                placeholder={usarRespaldo ? 'ABCD-EFGH' : '123456'}
                            />
                        </div>
                        <p className="text-muted text-xs px-1">
                            {usarRespaldo
                                ? 'Es uno de los códigos que guardaste al activar la verificación. Cada uno sirve una sola vez.'
                                : 'Abre tu app autenticadora y escribe el código de 6 dígitos de Antigravity.'}
                        </p>
                        <div className="flex justify-between gap-4 px-1 pt-2 text-xs">
                            <button type="button" onClick={volver} className="shrink-0 whitespace-nowrap text-muted hover:text-accent transition-colors">
                                ← Volver
                            </button>
                            <button type="button" onClick={cambiarTipoDeCodigo} className="text-accent hover:underline text-right">
                                {usarRespaldo ? 'Usar mi app autenticadora' : '¿Sin tu celular? Usar código de respaldo'}
                            </button>
                        </div>
                    </div>
                    ) : (
                    <>
                    <div className="space-y-2">
                        <label htmlFor="login-email" className="block text-sm font-semibold text-text px-1">Correo electrónico</label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                            <input 
                                id="login-email"
                                type="email" 
                                autoComplete="username"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-bg border border-border rounded-xl py-3.5 pl-12 pr-4 text-text placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                                placeholder="tu@email.com"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="login-password" className="block text-sm font-semibold text-text px-1">Contraseña</label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                            <input 
                                id="login-password"
                                type="password" 
                                autoComplete="current-password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-bg border border-border rounded-xl py-3.5 pl-12 pr-4 text-text placeholder:text-muted focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                                placeholder="••••••••"
                            />
                        </div>
                    </div>

                    <div className="text-right -mt-3">
                        <Link to="/olvide-password" className="text-xs text-muted hover:text-accent transition-colors">
                            ¿Olvidaste tu contraseña?
                        </Link>
                    </div>

                    </>
                    )}

                    <button 
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-accent text-bg font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:opacity-90 transition-opacity group disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <Loader2 className="animate-spin" size={20} />
                        ) : (
                            <>
                                Iniciar Sesión 
                                <ArrowRight className="group-hover:translate-x-1 transition-transform" size={20} />
                            </>
                        )}
                    </button>
                </form>

                {googleId && !token2fa && (
                    <div className="mt-6 space-y-4">
                        <div className="flex items-center gap-3 text-muted text-xs">
                            <span className="h-px flex-1 bg-border" />o<span className="h-px flex-1 bg-border" />
                        </div>
                        <BotonGoogle clientId={googleId} alEntrar={conGoogle} texto="signin_with" />
                    </div>
                )}

                <div className="mt-8 text-center">
                    <p className="text-muted text-xs">
                        ¿No tienes cuenta?{' '}
                        <Link to="/register" className="text-accent hover:underline">
                            Crear Cuenta
                        </Link>
                    </p>
                </div>

                <div className="mt-4 text-center">
                    <Link to="/" className="text-muted text-xs hover:text-accent transition-colors">
                        ← Volver a la página principal
                    </Link>
                </div>
            </div>
        </AuthLayout>
    );
};

export default LoginPage;
