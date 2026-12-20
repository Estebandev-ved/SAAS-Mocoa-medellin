import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import Toast from '../../components/Toast';
import './AdminSuscripciones.css';

// Cobro mensual con Efipay: lo que entra, las suscripciones vivas y los avisos que no encontraron negocio
// (el cliente pagó con otro correo): aquí se enlazan a mano con el número del negocio.
const dinero = (v) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(v || 0);
const fecha = (f) => (f ? new Date(f).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const ESTADOS = { activa: 'activa', cancelada: 'cancelada', finalizada: 'vencida', reemplazada: 'cancelada' };

export default function AdminCobros() {
  const navigate = useNavigate();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [toast, setToast] = useState(null);
  const [asignando, setAsignando] = useState(null);
  const [negocios, setNegocios] = useState({});

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setDatos(await apiService.get('/api/admin/cobros-efipay'));
    } catch (error) {
      console.error('Error cargando cobros:', error);
      setToast({ type: 'error', message: 'No se pudieron cargar los cobros' });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const asignar = async (subId) => {
    const negocioId = Number(negocios[subId]);
    if (!Number.isInteger(negocioId) || negocioId <= 0) {
      setToast({ type: 'error', message: 'Escribe el número del negocio' });
      return;
    }
    if (!confirm(`¿Enlazar la suscripción ${subId} al negocio ${negocioId} y aplicar sus cobros?`)) return;
    setAsignando(subId);
    try {
      const r = await apiService.post('/api/admin/cobros-efipay/asignar', { efipay_sub_id: subId, negocio_id: negocioId });
      setToast({ type: 'success', message: `Listo: ${r.reprocesados} aviso(s) aplicados al negocio ${negocioId}` });
      cargar();
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.error || error.message || 'No se pudo asignar' });
    } finally {
      setAsignando(null);
    }
  };

  if (cargando && !datos) {
    return <div className="admin-loading"><div className="loading-spinner"></div><p>Cargando...</p></div>;
  }
  const { resumen = {}, suscripciones = [], sinNegocio = [], recientes = [], sinMigrar } = datos || {};

  return (
    <div className="admin-suscripciones">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <div className="admin-header">
        <h1>Cobros con Efipay</h1>
        <p>Suscripciones que se cobran solas cada mes</p>
      </div>

      {sinMigrar && (
        <p className="empty-row">Todavía no existen las tablas de suscripciones: corre <code>node db/migrate_efipay.js</code> (o RUN_MIGRATIONS_ON_START=true) en Railway.</p>
      )}

      <div className="suscripcion-stats">
        <div className="stat-card"><div className="stat-content"><span className="stat-value">{resumen.activas ?? 0}</span><span className="stat-label">Suscripciones activas</span></div></div>
        <div className="stat-card"><div className="stat-content"><span className="stat-value">{dinero(resumen.mrr)}</span><span className="stat-label">Ingreso mensual (de las activas)</span></div></div>
        <div className="stat-card"><div className="stat-content"><span className="stat-value">{resumen.canceladas ?? 0}</span><span className="stat-label">Canceladas</span></div></div>
        <div className="stat-card"><div className="stat-content"><span className="stat-value">{resumen.sinNegocio ?? 0}</span><span className="stat-label">Sin negocio (por asignar)</span></div></div>
      </div>

      {sinNegocio.length > 0 && (
        <>
          <h2 style={{ margin: '24px 0 8px' }}>Pagos que no encontraron negocio</h2>
          <p className="email" style={{ marginBottom: 12 }}>El cliente pagó con un correo distinto al de su cuenta. Escribe el número del negocio (lo ves en Negocios) para aplicarle el pago.</p>
          <div className="suscripciones-table">
            <table>
              <thead><tr><th>Suscriptor</th><th>Plan</th><th>Avisos</th><th>Desde</th><th>Negocio nº</th><th></th></tr></thead>
              <tbody>
                {sinNegocio.map((g) => (
                  <tr key={g.efipay_sub_id}>
                    <td>{g.email || 'correo no disponible'}<br /><span className="email">{g.efipay_sub_id}</span></td>
                    <td>{g.plan || '—'}</td>
                    <td>{g.avisos} ({g.tipos.join(', ')})</td>
                    <td>{fecha(g.desde)}</td>
                    <td>
                      <input
                        type="number" min="1" style={{ width: 90 }} aria-label="Número del negocio"
                        value={negocios[g.efipay_sub_id] || ''}
                        onChange={(e) => setNegocios((p) => ({ ...p, [g.efipay_sub_id]: e.target.value }))}
                      />
                    </td>
                    <td><button className="btn-action" disabled={asignando === g.efipay_sub_id} onClick={() => asignar(g.efipay_sub_id)}>Asignar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2 style={{ margin: '24px 0 8px' }}>Suscripciones</h2>
      <div className="suscripciones-table">
        <table>
          <thead><tr><th>Negocio</th><th>Plan</th><th>Estado</th><th>Acceso hasta</th><th>Desde</th><th></th></tr></thead>
          <tbody>
            {suscripciones.length === 0 ? (
              <tr><td colSpan="6" className="empty-row">Todavía no hay suscripciones</td></tr>
            ) : suscripciones.map((s) => (
              <tr key={s.efipay_sub_id}>
                <td>{s.negocio_nombre || `Negocio ${s.negocio_id}`}<br /><span className="email">{s.subscriber_email || s.email_dueno}</span></td>
                <td>{s.plan}</td>
                <td><span className={`estado-badge ${ESTADOS[s.estado] || ''}`}>{s.estado}</span></td>
                <td>{fecha(s.suscripcion_fin)}</td>
                <td>{fecha(s.created_at)}</td>
                <td><button className="btn-action" onClick={() => navigate(`/admin/negocios/${s.negocio_id}`)}>Ver</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ margin: '24px 0 8px' }}>Últimos avisos de Efipay</h2>
      <div className="suscripciones-table">
        <table>
          <thead><tr><th>Cuándo</th><th>Aviso</th><th>Resultado</th><th>Negocio</th></tr></thead>
          <tbody>
            {recientes.length === 0 ? (
              <tr><td colSpan="4" className="empty-row">Aún no ha llegado ningún aviso. Si ya pagaste una prueba, revisa que el webhook de los planes apunte a la API.</td></tr>
            ) : recientes.map((e, i) => (
              <tr key={i}>
                <td>{fecha(e.created_at)}</td>
                <td>{e.tipo}</td>
                <td>{e.resultado}</td>
                <td>{e.negocio_id ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
