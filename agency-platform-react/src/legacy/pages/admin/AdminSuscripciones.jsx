import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import Toast from '../../components/Toast';
import { NOMBRE_PLAN, PLANES, formatoFecha, mensajeError } from './adminUtils';
import useCambiarPlan from './useCambiarPlan';
import LetreroVencidas from './LetreroVencidas';
import './AdminSuscripciones.css';

export default function AdminSuscripciones() {
  const navigate = useNavigate();
  const [suscripciones, setSuscripciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [filtros, setFiltros] = useState({
    plan: '',
    estado: ''
  });
  const [stats, setStats] = useState({
    mrr: 0,
    canceladas: 0,
    trials_activos: 0
  });

  useEffect(() => {
    loadSuscripciones();
  }, [filtros.plan, filtros.estado]);

  // `silencioso`: recarga tras una acción sin borrar la pantalla (ni el aviso que acaba de salir).
  const loadSuscripciones = async ({ silencioso = false } = {}) => {
    try {
      if (!silencioso) setLoading(true);
      const params = new URLSearchParams();
      if (filtros.plan) params.append('plan', filtros.plan);
      if (filtros.estado) params.append('estado', filtros.estado);
      
      const data = await apiService.get(`/api/admin/suscripciones?${params}`);
      setSuscripciones(data.suscripciones || []);
      setStats(data.stats || { mrr: 0, canceladas: 0, trials_activos: 0 });
    } catch (error) {
      console.error('Error loading suscripciones:', error);
      setToast({ type: 'error', message: 'Error al cargar suscripciones' });
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0
    }).format(value || 0);
  };

  const cambiarPlan = useCambiarPlan({ setToast, alTerminar: () => loadSuscripciones({ silencioso: true }) });

  const cancelarSuscripcion = async (sub) => {
    if (!window.confirm(`¿Cancelar la suscripción de "${sub.nombre_negocio}"? Se apaga su cobro automático y conserva el acceso hasta la fecha de fin.`)) return;
    try {
      await apiService.put(`/api/admin/suscripciones/${sub.id}`, { estado: 'cancelada' });
      setToast({ type: 'success', message: 'Suscripción cancelada' });
      loadSuscripciones({ silencioso: true });
    } catch (error) {
      setToast({ type: 'error', message: mensajeError(error, 'No se pudo cancelar la suscripción') });
    }
  };

  const getEstadoBadge = (estado) => {
    const estados = {
      trial: { label: 'En prueba', class: 'trial' },
      activa: { label: 'Activa', class: 'activa' },
      vencida: { label: 'Vencida', class: 'vencida' },
      cancelada: { label: 'Cancelada', class: 'cancelada' },
      inactiva: { label: 'Sin plan', class: 'cancelada' },
      suspendida: { label: 'Suspendida', class: 'vencida' }
    };
    return estados[estado] || { label: estado, class: '' };
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="loading-spinner"></div>
        <p>Cargando...</p>
      </div>
    );
  }

  return (
    <div className="admin-suscripciones">
      {toast && <Toast type={toast.type} message={toast.message} duration={toast.duration} onClose={() => setToast(null)} />}
      <div className="admin-header">
        <h1>Suscripciones</h1>
        <p>Gestión de planes y suscripciones</p>
      </div>

      <LetreroVencidas cambios={suscripciones} />

      <div className="suscripcion-stats">
        <div className="stat-card">
          <div className="stat-icon green">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{formatCurrency(stats.mrr)}</span>
            <span className="stat-label">Ingreso mensual (cuentas que pagan)</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon red">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.canceladas}</span>
            <span className="stat-label">Canceladas</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.trials_activos}</span>
            <span className="stat-label">En prueba</span>
          </div>
        </div>
      </div>

      <div className="filtros-bar">
        <select 
          value={filtros.plan} 
          onChange={(e) => setFiltros(prev => ({ ...prev, plan: e.target.value }))}
        >
          <option value="">Todos los planes</option>
          {PLANES.map(p => <option key={p} value={p}>{NOMBRE_PLAN[p]}</option>)}
        </select>

        <select 
          value={filtros.estado} 
          onChange={(e) => setFiltros(prev => ({ ...prev, estado: e.target.value }))}
        >
          <option value="">Todos los estados</option>
          <option value="trial">En prueba</option>
          <option value="activa">Activa</option>
          <option value="vencida">Vencida</option>
          <option value="cancelada">Cancelada</option>
          <option value="inactiva">Sin plan</option>
          <option value="suspendida">Suspendida</option>
        </select>
      </div>

      <div className="suscripciones-table">
        <table>
          <thead>
            <tr>
              <th>Negocio</th>
              <th>Plan</th>
              <th>Estado</th>
              <th>Inicio</th>
              <th>Fin</th>
              <th>Monto/mes</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="loading-cell">
                  <div className="loading-spinner"></div>
                </td>
              </tr>
            ) : suscripciones.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-row">No se encontraron suscripciones</td>
              </tr>
            ) : (
              suscripciones.map(sub => {
                const estadoInfo = getEstadoBadge(sub.estado);
                return (
                  <tr key={sub.id}>
                    <td>
                      <div className="business-name">
                        <span className="business-avatar">{sub.nombre_negocio?.charAt(0) || 'N'}</span>
                        <div>
                          <span className="name">{sub.nombre_negocio}{sub.es_mi_cuenta ? ' (tu cuenta)' : ''}</span>
                          <span className="email">{sub.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select 
                        className={`plan-badge ${sub.plan}`}
                        value={sub.plan}
                        onChange={(e) => cambiarPlan(
                          { id: sub.negocio_id, plan: sub.plan, nombre: sub.nombre_negocio, es_mi_cuenta: sub.es_mi_cuenta },
                          e.target.value
                        )}
                      >
                        {PLANES.map(p => <option key={p} value={p}>{NOMBRE_PLAN[p]}</option>)}
                      </select>
                    </td>
                    <td>
                      <span className={`estado-badge ${estadoInfo.class}`}>
                        {estadoInfo.label}
                      </span>
                    </td>
                    <td>{formatoFecha(sub.inicio)}</td>
                    <td>{formatoFecha(sub.fin)}</td>
                    <td className="number-cell">{formatCurrency(sub.monto)}</td>
                    <td>
                      <div className="action-buttons">
                        <button 
                          className="btn-action"
                          onClick={() => navigate(`/admin/negocios/${sub.negocio_id}`)}
                        >
                          Ver
                        </button>
                        {sub.estado === 'activa' && !sub.es_mi_cuenta && (
                          <button 
                            className="btn-action btn-danger"
                            onClick={() => cancelarSuscripcion(sub)}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
