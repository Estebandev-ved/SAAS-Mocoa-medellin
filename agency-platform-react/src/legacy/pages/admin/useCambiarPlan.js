import { useAuth } from '../../context/AuthContext';
import { apiService } from '../../services/api';
import { NOMBRE_PLAN, mensajeError } from './adminUtils';

/**
 * Cambio de plan desde el panel (lista, detalle y suscripciones): pide confirmación, muestra los avisos
 * del servidor y, si el admin cambió su propia cuenta, actualiza la sesión para que el menú y las
 * funciones del plan nuevo aparezcan sin volver a entrar.
 */
export default function useCambiarPlan({ setToast, alTerminar }) {
  const { refrescarPlan } = useAuth();

  return async (cuenta, plan) => {
    if (!plan || plan === cuenta.plan) return;
    const quien = cuenta.es_mi_cuenta ? 'tu cuenta' : `"${cuenta.nombre}"`;
    if (!window.confirm(`¿Cambiar el plan de ${quien} a ${NOMBRE_PLAN[plan] || plan}?`)) return;

    try {
      const r = await apiService.put(`/api/admin/negocios/${cuenta.id}`, { plan });
      if (r.propia) await refrescarPlan({ forzar: true });
      const avisos = r.avisos || [];
      setToast({
        type: 'success',
        message: avisos.length ? `Plan cambiado. ${avisos.join(' ')}` : 'Plan actualizado',
        duration: avisos.length ? 12000 : 4000
      });
      await alTerminar();
    } catch (error) {
      setToast({ type: 'error', message: mensajeError(error, 'No se pudo cambiar el plan') });
    }
  };
}
