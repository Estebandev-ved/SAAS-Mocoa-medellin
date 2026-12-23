import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import Toast from '../../components/Toast';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import VentasCajaResumen from './VentasCajaResumen';
import LetreroVencidas from './LetreroVencidas';
import { NOMBRE_PLAN, etiquetaEstado, formatoFecha, descargarCsv, mensajeError } from './adminUtils';
import './AdminResumen.css';

export default function AdminResumen() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [negocios, setNegocios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [demo, setDemo] = useState(null);
  const [creandoDemo, setCreandoDemo] = useState(false);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async ({ silencioso = false } = {}) => {
    try {
      if (!silencioso) setLoading(true);
      const [statsRes, negociosRes] = await Promise.all([
        apiService.get('/api/admin/estadisticas'),
        apiService.get('/api/admin/negocios?limit=5')
      ]);
      
      setStats(statsRes);
      setNegocios(negociosRes.negocios || []);
    } catch (error) {
      console.error('Error loading admin data:', error);
      setToast({ type: 'error', message: 'Error al cargar datos' });
    } finally {
      setLoading(false);
    }
  };

  const crearDemo = async () => {
    if (!window.confirm('¿Crear una cuenta demo de 7 días con el plan Starter?')) return;
    try {
      setCreandoDemo(true);
      const r = await apiService.post('/api/admin/demo', {
        nombre: `Demo ${Date.now()}`,
        email: `demo_${Date.now()}@test.com`
      });
      // La clave solo se ve aquí: cada demo sale con una distinta.
      setDemo(r.credenciales);
      loadData({ silencioso: true });
    } catch (error) {
      setToast({ type: 'error', message: mensajeError(error, 'Error al crear demo') });
    } finally {
      setCreandoDemo(false);
    }
  };

  const copiarDemo = async () => {
    try {
      await navigator.clipboard.writeText(`Correo: ${demo.email}\nClave: ${demo.password}`);
      setToast({ type: 'success', message: 'Datos copiados' });
    } catch {
      setToast({ type: 'error', message: 'No se pudo copiar. Selecciona los datos a mano.' });
    }
  };

  const exportarCsv = async () => {
    try {
      setExportando(true);
      const data = await apiService.get('/api/admin/negocios?limit=2000');
      descargarCsv('negocios.csv', [
        ['Nombre', 'Email', 'Plan', 'Estado', 'Acceso hasta', 'WhatsApp', 'Registrado'],
        ...(data.negocios || []).map(n => [
          n.nombre,
          n.email_dueno,
          NOMBRE_PLAN[n.plan] || n.plan,
          etiquetaEstado(n.estado).texto,
          n.acceso_hasta ? formatoFecha(n.acceso_hasta) : '',
          n.whatsapp_conectado ? 'Conectado' : 'Desconectado',
          formatoFecha(n.created_at)
        ])
      ]);
    } catch (error) {
      setToast({ type: 'error', message: mensajeError(error, 'No se pudo exportar') });
    } finally {
      setExportando(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0
    }).format(value || 0);
  };

  const formatNumber = (value) => {
    return new Intl.NumberFormat('es-CO').format(value || 0);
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
    <div className="admin-resumen">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <div className="admin-header">
        <h1>Resumen Global</h1>
        <p>Estado del sistema Antigravity</p>
      </div>

      <LetreroVencidas />

      <VentasCajaResumen />

      <div className="kpi-grid">
        <div className="kpi-card large" onClick={() => navigate('/admin/negocios')} style={{ cursor: 'pointer' }}>
          <div className="kpi-content">
            <span className="kpi-value">{formatNumber(stats?.total_negocios || 0)}</span>
            <span className="kpi-label">Negocios registrados</span>
            <span className="kpi-change">
              {formatNumber(stats?.negocios_activos || 0)} con acceso hoy (prueba o plan) · +{stats?.negocios_nuevos_mes || 0} este mes
            </span>
          </div>
        </div>

        <div className="kpi-card large" onClick={() => navigate('/admin/prospectos')} style={{ cursor: 'pointer' }}>
          <div className="kpi-content">
            <span className="kpi-value">{formatNumber(stats?.prospectos?.total || 0)}</span>
            <span className="kpi-label">Personas interesadas (formulario)</span>
            <span className="kpi-change positive">
              {stats?.prospectos?.nuevos || 0} sin contactar · +{stats?.prospectos?.esta_semana || 0} esta semana
            </span>
          </div>
        </div>

        <div className="kpi-card large">
          <div className="kpi-icon green">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div className="kpi-content">
            <span className="kpi-value">{formatCurrency(stats?.mrr || 0)}</span>
            <span className="kpi-label">MRR</span>
            <span className="kpi-change positive">Ingresos mensuales</span>
          </div>
        </div>

        <div className="kpi-card large">
          <div className="kpi-icon blue">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            </svg>
          </div>
          <div className="kpi-content">
            <span className="kpi-value">{formatNumber(stats?.pedidos_mes || 0)}</span>
            <span className="kpi-label">Pedidos del Mes</span>
          </div>
        </div>

      </div>

      <div className="admin-section">
        <div className="section-header">
          <h2>Últimos registrados</h2>
        </div>
        <div className="businesses-table">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>WhatsApp</th>
                <th>Plan</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {negocios.map(negocio => (
                <tr key={negocio.id}>
                  <td>
                    <div className="business-name">
                      <span className="business-avatar">{negocio.nombre?.charAt(0) || 'N'}</span>
                      <div>
                        <span className="name">{negocio.nombre}</span>
                        <span className="email">{negocio.email_dueno}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`status-badge ${negocio.whatsapp_conectado ? 'connected' : 'disconnected'}`}>
                      <span className="status-dot"></span>
                      {negocio.whatsapp_conectado ? 'Conectado' : 'Sin conectar'}
                    </span>
                  </td>
                  <td>
                    <span className={`plan-badge ${negocio.plan}`}>
                      {NOMBRE_PLAN[negocio.plan] || negocio.plan}
                    </span>
                  </td>
                  <td>
                    <span className={`state-badge ${etiquetaEstado(negocio.estado).clase}`}>
                      {etiquetaEstado(negocio.estado).texto}
                    </span>
                  </td>
                  <td>
                    <button className="btn-action" onClick={() => navigate(`/admin/negocios/${negocio.id}`)}>
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
              {negocios.length === 0 && (
                <tr>
                  <td colSpan="5" className="empty-row">No hay negocios registrados</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <h3>Negocios por Plan</h3>
          <div className="plan-distribution">
            {Object.entries(NOMBRE_PLAN).map(([id, nombre]) => (
              <div key={id} className="plan-bar">
                <div className="plan-bar-label">{nombre}</div>
                <div className="plan-bar-track">
                  <div
                    className={`plan-bar-fill ${id}`}
                    style={{ width: `${(stats?.negocios_por_plan?.[id] || 0) / Math.max(stats?.total_negocios || 1, 1) * 100}%` }}
                  ></div>
                </div>
                <div className="plan-bar-value">{stats?.negocios_por_plan?.[id] || 0}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="stat-card">
          <h3>WhatsApps</h3>
          <div className="wa-summary">
            <div className="wa-stats">
              <span className="wa-connected">{stats?.whatsapp_conectados || 0}</span>
              <span className="wa-label">conectados</span>
            </div>
            <div className="wa-progress">
              <div 
                className="wa-progress-fill"
                style={{ 
                  width: `${(stats?.whatsapp_conectados || 0) / Math.max(stats?.negocios_activos || 1, 1) * 100}%` 
                }}
              ></div>
            </div>
            <span className="wa-total">de {stats?.negocios_activos || 0} negocios</span>
          </div>
        </div>
      </div>

      <div className="admin-actions">
        <button className="btn-primary" onClick={crearDemo} disabled={creandoDemo}>
          {creandoDemo ? 'Creando…' : '+ Crear Demo'}
        </button>
        <button className="btn-secondary" onClick={() => navigate('/admin/negocios')}>
          Ver todos
        </button>
        <button className="btn-secondary" onClick={exportarCsv} disabled={exportando}>
          {exportando ? 'Exportando…' : 'Exportar CSV'}
        </button>
      </div>

      <Modal isOpen={!!demo} onClose={() => setDemo(null)} title="Cuenta demo creada" size="sm">
        <p>Guarda estos datos ahora: la clave no se vuelve a mostrar. La cuenta vence en 7 días.</p>
        <p style={{ userSelect: 'all', overflowWrap: 'anywhere' }}><strong>Correo:</strong> {demo?.email}</p>
        <p style={{ userSelect: 'all', overflowWrap: 'anywhere' }}><strong>Clave:</strong> {demo?.password}</p>
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setDemo(null)}>Cerrar</Button>
          <Button variant="primary" onClick={copiarDemo}>Copiar</Button>
        </div>
      </Modal>
    </div>
  );
}
