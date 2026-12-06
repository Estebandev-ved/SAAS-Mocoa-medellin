import React, { useState, useEffect } from 'react';
import { AVISO_SESION_VENCIDA } from '../services/sesionVencida';
import { limpiarCodigoApp, formatearCodigoRespaldo } from '../services/codigo2fa';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, ArrowRight, Loader2, AlertCircle, Layers, ShieldCheck } from 'lucide-react';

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

    const { login, login2fa } = useAuth();
    const navigate = useNavigate();

    // Vuelve al correo y la contraseña (o cambia de tipo de código) sin arrastrar lo escrito.
    const volver = () => { setToken2fa(null); setCodigo(''); setPassword(''); setError(''); setUsarRespaldo(false); };
    const cambiarTipoDeCodigo = () => { setUsarRespaldo((v) => !v); setCodigo(''); setError(''); };

    const enviar = async (codigoEscrito) => {
        if (isLoading) return;
        setIsLoading(true);
        setError('');

        const result = token2fa ? await login2fa(token2fa, codigoEscrito) : await login(email, password);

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
            navigate('/dashboard');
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
        <div className="min-h-screen bg-bg flex items-center justify-center p-6 relative overflow-hidden">
            {/* Background elements */}
            <div className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-accent/20 blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent2/10 blur-[120px] rounded-full"></div>
            </div>

            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md glass p-8 rounded-3xl relative z-10 border border-border"
            >
                <div className="text-center mb-10">
                    <Link to="/" className="inline-block">
                        <motion.div 
                            whileHover={{ scale: 1.1 }}
                            className="w-16 h-16 bg-accent/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-accent/20 cursor-pointer"
                        >
                            <Layers className="text-accent" size={32} />
                        </motion.div>
                    </Link>
                    <h1 className="font-head text-3xl font-bold mb-2">Bienvenido</h1>
                    <p className="text-muted text-sm">Ingresa a tu ecosistema de automatización</p>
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
                                className="w-full bg-white border border-border rounded-xl py-3.5 pl-12 pr-4 text-text tracking-widest focus:outline-none focus:border-accent transition-all duration-300"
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
                        <label className="text-xs font-mono uppercase tracking-wider text-muted px-1">Email del Dueño</label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                            <input 
                                type="email" 
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-white border border-border rounded-xl py-3.5 pl-12 pr-4 text-white focus:outline-none focus:border-accent transition-all duration-300"
                                placeholder="tu@email.com"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-mono uppercase tracking-wider text-muted px-1">Contraseña</label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                            <input 
                                type="password" 
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-white border border-border rounded-xl py-3.5 pl-12 pr-4 text-white focus:outline-none focus:border-accent transition-all duration-300"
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
                        className="w-full bg-accent text-bg font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-white transition-all duration-300 group disabled:opacity-50 disabled:cursor-not-allowed"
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
            </motion.div>
        </div>
    );
};

export default LoginPage;
