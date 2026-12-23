import { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import Toast from '../../components/Toast';
import { NOMBRE_PLAN, mensajeError } from './adminUtils';
import './AdminVentas.css';
import './AdminConfig.css';

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 });

// En la configuración de planes, -1 es sin límite y 0 es que el plan no lo incluye.
const limite = (valor) => {
  if (valor === -1) return 'Ilimitado';
  return valor ? new Intl.NumberFormat('es-CO').format(valor) : '—';
};

// Solo lectura: estos son los valores que de verdad se cobran y se hacen cumplir.
export default function AdminConfig() {
  const [planes, setPlanes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    apiService.get('/api/admin/config')
      .then((data) => setPlanes(data.planes || []))
      .catch((error) => setToast({ type: 'error', message: mensajeError(error, 'No se pudieron cargar los planes') }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="loading-spinner"></div>
        <p>Cargando...</p>
      </div>
    );
  }

  return (
    <div className="admin-config">
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}
      <div className="admin-header">
        <h1>Planes y precios</h1>
        <p>Lo que incluye y cuesta cada plan hoy</p>
      </div>

      <div className="ventas-tabla">
        <table>
          <thead>
            <tr>
              <th>Plan</th>
              <th className="num">Precio /mes</th>
              <th>Caja e inventario</th>
              <th>Bot de ventas</th>
              <th className="num">Mensajes /mes</th>
              <th className="num">Productos</th>
              <th className="num">Clientes</th>
              <th className="num">Agentes</th>
            </tr>
          </thead>
          <tbody>
            {planes.map((p) => (
              <tr key={p.id}>
                <td>{NOMBRE_PLAN[p.id] || p.nombre}</td>
                <td className="num">{pesos.format(p.precio)}</td>
                <td>{p.caja ? 'Sí' : 'No'}</td>
                <td>{p.bot ? 'Sí' : 'No'}</td>
                <td className="num">{limite(p.mensajes)}</td>
                <td className="num">{limite(p.productos)}</td>
                <td className="num">{limite(p.clientes)}</td>
                <td className="num">{limite(p.agentes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="ventas-aviso">
        Para cambiar un precio o un límite hay que actualizar la configuración de planes del servidor
        (y el precio del plan en Efipay, que es quien cobra).
      </p>
    </div>
  );
}
