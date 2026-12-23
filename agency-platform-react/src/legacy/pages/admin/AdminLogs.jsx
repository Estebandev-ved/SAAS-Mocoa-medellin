import { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import Toast from '../../components/Toast';
import { descargarCsv, mensajeError } from './adminUtils';
import './AdminLogs.css';

export default function AdminLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [filtros, setFiltros] = useState({
    nivel: '',
    negocio: '',
    tipo: '',
    fechaDesde: '',
    fechaHasta: ''
  });
  const [negocios, setNegocios] = useState([]);
  const [expandedLog, setExpandedLog] = useState(null);
  const [tipos, setTipos] = useState([]);

  useEffect(() => {
    loadNegocios();
  }, []);

  useEffect(() => {
    loadLogs();
  }, [filtros]);

  const loadNegocios = async () => {
    try {
      const data = await apiService.get('/api/admin/negocios?limit=2000');
      setNegocios(data.negocios || []);
    } catch (error) {
      console.error('Error loading negocios:', error);
    }
  };

  const loadLogs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtros.nivel) params.append('nivel', filtros.nivel);
      if (filtros.negocio) params.append('negocio_id', filtros.negocio);
      if (filtros.tipo) params.append('tipo', filtros.tipo);
      if (filtros.fechaDesde) params.append('desde', filtros.fechaDesde);
      if (filtros.fechaHasta) params.append('hasta', filtros.fechaHasta);
      
      const data = await apiService.get(`/api/admin/logs?${params}`);
      setLogs(data.logs || []);
      setTipos(data.tipos || []);
      setExpandedLog(null);
    } catch (error) {
      console.error('Error loading logs:', error);
      setToast({ type: 'error', message: mensajeError(error, 'Error al cargar logs') });
    } finally {
      setLoading(false);
    }
  };

  const exportarLogs = () => {
    descargarCsv(`logs_${new Date().toISOString().split('T')[0]}.csv`, [
      ['Fecha', 'Nivel', 'Negocio', 'Tipo', 'Mensaje'],
      ...logs.map(l => [formatTimestamp(l.timestamp), l.nivel, l.nombre_negocio || 'Sistema', l.tipo, l.mensaje])
    ]);
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleString('es-CO', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getNivelClass = (nivel) => {
    const niveles = {
      error: 'error',
      warning: 'warning',
      info: 'info',
      debug: 'debug'
    };
    return niveles[nivel?.toLowerCase()] || 'info';
  };

  const limpiarFiltros = () => {
    setFiltros({
      nivel: '',
      negocio: '',
      tipo: '',
      fechaDesde: '',
      fechaHasta: ''
    });
  };

  const tieneFiltros = Object.values(filtros).some(v => v);

  return (
    <div className="admin-logs">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <div className="admin-header">
        <h1>Logs</h1>
        <p>Registro de eventos del sistema</p>
      </div>

      <div className="logs-controls">
        <div className="filtros-row">
          <select 
            value={filtros.nivel} 
            onChange={(e) => setFiltros(prev => ({ ...prev, nivel: e.target.value }))}
          >
            <option value="">Todos los niveles</option>
            <option value="error">Solo errores</option>
          </select>

          <select 
            value={filtros.negocio} 
            onChange={(e) => setFiltros(prev => ({ ...prev, negocio: e.target.value }))}
          >
            <option value="">Todos los negocios</option>
            {negocios.map(n => (
              <option key={n.id} value={n.id}>{n.nombre}</option>
            ))}
          </select>

          <select 
            value={filtros.tipo} 
            onChange={(e) => setFiltros(prev => ({ ...prev, tipo: e.target.value }))}
          >
            <option value="">Todos los tipos</option>
            {tipos.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <input 
            type="date" 
            value={filtros.fechaDesde}
            onChange={(e) => setFiltros(prev => ({ ...prev, fechaDesde: e.target.value }))}
            placeholder="Desde"
          />

          <input 
            type="date" 
            value={filtros.fechaHasta}
            onChange={(e) => setFiltros(prev => ({ ...prev, fechaHasta: e.target.value }))}
            placeholder="Hasta"
          />

          {tieneFiltros && (
            <button className="btn-ghost" onClick={limpiarFiltros}>
              Limpiar
            </button>
          )}
        </div>

        <div className="logs-actions">
          <button className="btn-secondary" onClick={exportarLogs} disabled={logs.length === 0}>
            Exportar logs
          </button>
          <button className="btn-secondary" onClick={loadLogs}>
            Actualizar
          </button>
        </div>
      </div>

      <div className="logs-table-container">
        <table className="logs-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Nivel</th>
              <th>Negocio</th>
              <th>Tipo</th>
              <th>Mensaje</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="loading-cell">
                  <div className="loading-spinner"></div>
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-row">No se encontraron logs</td>
              </tr>
            ) : (
              logs.map((log, index) => (
                <tr 
                  key={log.id || index} 
                  className={`log-row ${getNivelClass(log.nivel)}`}
                  onClick={() => setExpandedLog(expandedLog === index ? null : index)}
                >
                  <td className="timestamp-cell">{formatTimestamp(log.timestamp)}</td>
                  <td>
                    <span className={`nivel-badge ${getNivelClass(log.nivel)}`}>
                      {log.nivel?.toUpperCase()}
                    </span>
                  </td>
                  <td className="negocio-cell">{log.nombre_negocio || 'Sistema'}</td>
                  <td>
                    <span className="tipo-badge">{log.tipo}</span>
                  </td>
                  <td className="mensaje-cell">
                    <span className="mensaje-preview">{log.mensaje}</span>
                    {expandedLog === index && log.detalles && (
                      <div className="log-detalles">
                        <pre>{JSON.stringify(log.detalles, null, 2)}</pre>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
