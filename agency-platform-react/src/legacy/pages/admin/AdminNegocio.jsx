import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Toast from '../../components/Toast';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import VentasCajaNegocio from './VentasCajaNegocio';
import { NOMBRE_PLAN, PLANES, etiquetaEstado, formatoFecha, mensajeError } from './adminUtils';
import useCambiarPlan from './useCambiarPlan';
import './AdminNegocio.css';

const textoAcceso = ({ estado, acceso_hasta }) => {
  if (['vencida', 'inactiva', 'suspendida'].includes(estado)) return 'Sin acceso';
  return acceso_hasta ? formatoFecha(acceso_hasta) : 'Sin fecha de corte';
};

export default function AdminNegocio() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [negocio, setNegocio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSuspenderModal, setShowSuspenderModal] = useState(false);
  const [suspenderRazon, setSuspenderRazon] = useState('');
  const [suspendiendo, setSuspendiendo] = useState(false);
  const [toast, setToast] = useState(null);
  const [showRegalo, setShowRegalo] = useState(false);
  const [regaloPlan, setRegaloPlan] = useState('emprendedor');
  const [regaloDias, setRegaloDias] = useState(30);
  const [regalando, setRegalando] = useState(false);
  const { refrescarPlan } = useAuth();
  const cambiarPlan = useCambiarPlan({ setToast, alTerminar: () => loadNegocio({ silencioso: true }) });

  useEffect(() => {
    loadNegocio();
  }, [id]);

  // `silencioso`: recarga tras una acción sin borrar la pantalla (ni el aviso que acaba de salir).
  const loadNegocio = async ({ silencioso = false } = {}) => {
    try {
      if (!silencioso) setLoading(true);
      const data = await apiService.get(`/api/admin/negocios/${id}`);
      // MySQL manda 0/1: sin convertir, `{0 && ...}` pinta un "0" suelto en la pantalla.
      setNegocio({ ...data, suspendido: !!data.suspendido });
    } catch (error) {
      console.error('Error loading negocio:', error);
      setToast({ type: 'error', message: 'Error al cargar negocio' });
      navigate('/admin/negocios');
    } finally {
      setLoading(false);
    }
  };

  const toggleSuspender = async () => {
    if (!negocio.suspendido && !suspenderRazon.trim()) {
      setToast({ type: 'error', message: 'Ingresa una razón para suspender' });
      return;
    }

    try {
      setSuspendiendo(true);
      await apiService.put(`/api/admin/negocios/${id}`, {
        suspended: !negocio.suspendido,
        suspendido_razon: suspenderRazon
      });
      setToast({ type: 'success', message: negocio.suspendido ? 'Negocio reactivado' : 'Negocio suspendido' });
      setShowSuspenderModal(false);
      setSuspenderRazon('');
      loadNegocio({ silencioso: true });
    } catch (error) {
      setToast({ type: 'error', message: mensajeError(error, 'Error al actualizar negocio') });
    } finally {
      setSuspendiendo(false);
    }
  };

  const regalarPlan = async () => {
    try {
      setRegalando(true);
      const r = await apiService.post(`/api/admin/negocios/${id}/regalo`, { plan: regaloPlan, dias: Number(regaloDias) });
      if (negocio.es_mi_cuenta) await refrescarPlan({ forzar: true });
      setToast({ type: 'success', message: `Plan ${NOMBRE_PLAN[regaloPlan]} regalado hasta el ${formatoFecha(r.hasta)}` });
      setShowRegalo(false);
      loadNegocio({ silencioso: true });
    } catch (error) {
      setToast({ type: 'error', message: mensajeError(error, 'No se pudo regalar el plan') });
    } finally {
      setRegalando(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0
    }).format(value || 0);
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="loading-spinner"></div>
        <p>Cargando...</p>
      </div>
    );
  }

  if (!negocio) {
    return (
      <div className="admin-negocio">
        <p>Negocio no encontrado</p>
      </div>
    );
  }

  return (
    <div className="admin-negocio">
      {toast && <Toast type={toast.type} message={toast.message} duration={toast.duration} onClose={() => setToast(null)} />}
      <button className="back-btn" onClick={() => navigate('/admin/negocios')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        Volver a negocios
      </button>

      <div className="negocio-header">
        <div className="negocio-avatar">
          {negocio.nombre?.charAt(0) || 'N'}
        </div>
        <div className="negocio-title">
          <h1>{negocio.nombre}{negocio.es_mi_cuenta ? ' (tu cuenta)' : ''}</h1>
          <span className={`state-badge ${etiquetaEstado(negocio.estado).clase}`}>
            {etiquetaEstado(negocio.estado).texto}
          </span>
        </div>
      </div>

      {negocio.suspendido && negocio.suspendido_razon && (
        <div className="suspension-alert">
          <strong>Razón de suspensión:</strong> {negocio.suspendido_razon}
        </div>
      )}

      <div className="negocio-grid">
        <div className="info-card">
          <h3>Información del Negocio</h3>
          <div className="info-list">
            <div className="info-item">
              <span className="info-label">Email</span>
              <span className="info-value">{negocio.email_dueno}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Plan</span>
              <select
                className="plan-select"
                value={negocio.plan}
                onChange={(e) => cambiarPlan(negocio, e.target.value)}
                aria-label="Plan del negocio"
              >
                {PLANES.map(p => <option key={p} value={p}>{NOMBRE_PLAN[p]}</option>)}
              </select>
            </div>
            <div className="info-item">
              <span className="info-label">Acceso hasta</span>
              <span className="info-value">{textoAcceso(negocio)}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Ciudad</span>
              <span className="info-value">{negocio.ciudad || 'No especificada'}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Fecha de registro</span>
              <span className="info-value">{formatoFecha(negocio.created_at)}</span>
            </div>
            <div className="info-item">
              <span className="info-label">WhatsApp</span>
              <span className="info-value">{negocio.numero_whatsapp || 'No conectado'}</span>
            </div>
          </div>
        </div>

        <div className="info-card">
          <h3>Configuración del Bot</h3>
          <div className="info-list">
            <div className="info-item">
              <span className="info-label">Nombre del Bot</span>
              <span className="info-value">{negocio.bot_nombre || 'Asistente'}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Tono</span>
              <span className="info-value capitalize">{negocio.bot_tono || 'amigable'}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Horario</span>
              <span className="info-value">
                {negocio.horario_activo_inicio?.slice(0, 5) || '08:00'} - {negocio.horario_activo_fin?.slice(0, 5) || '20:00'}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">WhatsApp</span>
              <span className={`status-badge ${negocio.whatsapp_conectado ? 'connected' : 'disconnected'}`}>
                <span className="status-dot"></span>
                {negocio.whatsapp_conectado ? 'Conectado' : 'Desconectado'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="stats-cards">
        <div className="stat-mini">
          <span className="stat-value">{negocio.total_clientes || 0}</span>
          <span className="stat-label">Clientes</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{negocio.total_pedidos || 0}</span>
          <span className="stat-label">Pedidos del bot</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{formatCurrency(negocio.total_ventas)}</span>
          <span className="stat-label">Ventas del bot</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{negocio.total_interacciones_ia || 0}</span>
          <span className="stat-label">Interacciones IA</span>
        </div>
      </div>

      <VentasCajaNegocio negocioId={id} />

      {negocio.pedidos_recientes?.length > 0 && (
        <div className="info-card">
          <h3>Últimos pedidos del bot</h3>
          <div className="info-list">
            {negocio.pedidos_recientes.map((p) => (
              <div key={p.id} className="info-item">
                <span className="info-label">{p.numero_pedido} · {formatoFecha(p.created_at)} · {p.estado}</span>
                <span className="info-value">{formatCurrency(p.total)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {negocio.conversaciones_recientes?.length > 0 && (
        <div className="info-card">
          <h3>Conversaciones Recientes</h3>
          <div className="conversations-list">
            {negocio.conversaciones_recientes.map(conv => (
              <div key={conv.id} className="conversation-item">
                <div className="conv-info">
                  <span className="conv-numero">{conv.numero_cliente}</span>
                  <span className="conv-nombre">{conv.cliente_nombre || 'Cliente'}</span>
                </div>
                <div className="conv-mensaje">
                  {conv.ultimo_mensaje?.slice(0, 50)}
                  {conv.ultimo_mensaje?.length > 50 ? '...' : ''}
                </div>
                <span className="conv-fecha">{formatoFecha(conv.ultimo_mensaje_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="negocio-actions">
        <Button variant="primary" onClick={() => setShowRegalo(true)}>
          Regalar un mes
        </Button>
        {!negocio.es_admin && (
          <Button variant="ghost" onClick={() => navigate(`/admin/avisos?negocio=${negocio.id}`)}>
            Enviarle un aviso
          </Button>
        )}
        {!negocio.es_admin && (
          <Button
            variant={negocio.suspendido ? 'primary' : 'danger'}
            onClick={() => setShowSuspenderModal(true)}
          >
            {negocio.suspendido ? 'Reactivar negocio' : 'Suspender negocio'}
          </Button>
        )}
      </div>

      <Modal isOpen={showRegalo} onClose={() => setShowRegalo(false)} title="Regalar un plan" size="sm">
        <div className="form-group">
          <label>Plan</label>
          <select value={regaloPlan} onChange={(e) => setRegaloPlan(e.target.value)}>
            {PLANES.map(p => <option key={p} value={p}>{NOMBRE_PLAN[p]}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Días de regalo (1 a 90)</label>
          <input type="number" min="1" max="90" value={regaloDias} onChange={(e) => setRegaloDias(e.target.value)} />
        </div>
        <p style={{ marginBottom: '20px', color: 'var(--text-secondary)' }}>
          La cuenta queda como prueba con ese plan sin cobro y al terminar queda vencida hasta que pague. Si ya tiene un plan pagado vigente no se cambia.
        </p>
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setShowRegalo(false)}>Cancelar</Button>
          <Button variant="primary" onClick={regalarPlan} loading={regalando}>Regalar</Button>
        </div>
      </Modal>

      <Modal 
        isOpen={showSuspenderModal} 
        onClose={() => setShowSuspenderModal(false)}
        title={negocio.suspendido ? 'Reactivar Negocio' : 'Suspender Negocio'}
        size="sm"
      >
        {!negocio.suspendido && (
          <div className="form-group">
            <label>Razón de la suspensión</label>
            <textarea
              value={suspenderRazon}
              onChange={(e) => setSuspenderRazon(e.target.value)}
              placeholder="Ingresa la razón por la cual se suspende este negocio..."
              rows={4}
            />
          </div>
        )}
        {negocio.suspendido && (
          <p style={{ marginBottom: '20px', color: 'var(--text-secondary)' }}>
            ¿Estás seguro de que quieres reactivar este negocio?
          </p>
        )}
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setShowSuspenderModal(false)}>
            Cancelar
          </Button>
          <Button 
            variant={negocio.suspendido ? 'primary' : 'danger'} 
            onClick={toggleSuspender}
            loading={suspendiendo}
          >
            {negocio.suspendido ? 'Reactivar' : 'Suspender'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
