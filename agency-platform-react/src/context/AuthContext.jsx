import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api, { authService } from '../services/api';
import { EVENTO_SESION_VENCIDA } from '../services/sesionVencida';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('antigravity_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('antigravity_user');
    if (savedUser && token) {
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, [token]);

  const guardarSesion = (response) => {
    setToken(response.token);
    setUser(response.negocio);
    localStorage.setItem('antigravity_token', response.token);
    localStorage.setItem('antigravity_user', JSON.stringify(response.negocio));
  };

  const mensajeError = (error) =>
    error.response?.data?.error || error.response?.data?.errors?.[0]?.msg || 'Error de conexión con el servidor';

  // Si la cuenta tiene verificación en dos pasos, devuelve { requiere2fa, token2fa } y la
  // pantalla debe pedir el código y llamar a login2fa.
  const login = async (email, password) => {
    try {
      const response = await authService.login(email, password);
      if (response.requiere_2fa) {
        return { success: false, requiere2fa: true, token2fa: response.token_2fa };
      }
      if (response.token) {
        guardarSesion(response);
        return { success: true, negocio: response.negocio };
      }
      return { success: false, error: response.error };
    } catch (error) {
      return { success: false, error: mensajeError(error) };
    }
  };

  const login2fa = async (token2fa, codigo) => {
    try {
      const response = await authService.login2fa(token2fa, codigo);
      if (response.token) {
        guardarSesion(response);
        return { success: true, negocio: response.negocio };
      }
      return { success: false, error: response.error };
    } catch (error) {
      const codigoError = error.response?.data?.codigo;
      return { success: false, error: mensajeError(error), codigo: codigoError, expirado: codigoError === 'TOKEN_2FA_EXPIRADO' };
    }
  };

  // Igual que login, pero con la credencial de Google (solo cuentas que ya la enlazaron).
  const loginGoogle = async (credential) => {
    try {
      const response = await authService.loginGoogle(credential);
      if (response.requiere_2fa) {
        return { success: false, requiere2fa: true, token2fa: response.token_2fa };
      }
      if (response.token) {
        guardarSesion(response);
        return { success: true, negocio: response.negocio };
      }
      return { success: false, error: response.error };
    } catch (error) {
      return { success: false, error: mensajeError(error) };
    }
  };

  const register = async (name, email, password, phone, avatar, terminos, plan) => {
    try {
      const response = await authService.register(name, email, password, phone, avatar, terminos, plan);
      if (response.token) {
        setToken(response.token);
        setUser(response.negocio);
        localStorage.setItem('antigravity_token', response.token);
        localStorage.setItem('antigravity_user', JSON.stringify(response.negocio));
        return { success: true };
      }
      return { success: false, error: response.error };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.error || error.response?.data?.errors?.[0]?.msg || 'Error de conexión con el servidor' 
      };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('antigravity_token');
    localStorage.removeItem('antigravity_user');
  };

  // La API avisó que la sesión ya no sirve (venció o se revocó): se cierra y las pantallas privadas van a /login.
  useEffect(() => {
    const cerrar = () => { setToken(null); setUser(null); };
    window.addEventListener(EVENTO_SESION_VENCIDA, cerrar);
    return () => window.removeEventListener(EVENTO_SESION_VENCIDA, cerrar);
  }, []);

  const updateUser = (updates) => {
    setUser(prev => {
      const updated = { ...prev, ...updates };
      localStorage.setItem('antigravity_user', JSON.stringify(updated));
      return updated;
    });
  };

  // El plan que se ve en pantalla se guardaba solo al iniciar sesión: si el plan cambiaba después (un pago,
  // un regalo del admin, un vencimiento) el menú y los bloqueos seguían con el plan viejo hasta volver a entrar.
  // Aquí se consulta el plan real al abrir la app, al volver a la pestaña y cada pocos minutos. El servidor ya
  // aplica el plan correcto en cada petición; esto solo hace que lo que ves coincida con eso.
  const ultimaRevision = useRef(0);
  const refrescarPlan = useCallback(async ({ forzar = false } = {}) => {
    const ahora = Date.now();
    if (!forzar && ahora - ultimaRevision.current < 20000) return;   // no más de una consulta cada 20 s
    ultimaRevision.current = ahora;
    try {
      const { data } = await api.get('/suscripcion/actual');
      if (!data?.plan) return;
      setUser((prev) => {
        const porVencer = data.por_vencer || null;
        if (!prev || (prev.plan === data.plan && prev.estado_suscripcion === data.estado
          && JSON.stringify(prev.por_vencer || null) === JSON.stringify(porVencer))) return prev;
        const updated = { ...prev, plan: data.plan, estado_suscripcion: data.estado, por_vencer: porVencer };
        localStorage.setItem('antigravity_user', JSON.stringify(updated));
        return updated;
      });
    } catch { /* sin conexión o sesión vencida: se queda con lo que ya hay */ }
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    const inicial = setTimeout(() => refrescarPlan({ forzar: true }), 0);
    const alVolver = () => { if (document.visibilityState === 'visible') refrescarPlan(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    const cada = setInterval(() => refrescarPlan(), 2 * 60 * 1000);
    return () => {
      clearTimeout(inicial);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
      clearInterval(cada);
    };
  }, [token, refrescarPlan]);

  return (
    <AuthContext.Provider value={{ user, token, login, login2fa, loginGoogle, logout, register, updateUser, refrescarPlan, loading, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
};
