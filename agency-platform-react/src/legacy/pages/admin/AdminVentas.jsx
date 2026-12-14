import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import SelectorPeriodo from './SelectorPeriodo';
import { pesos, diaCorto, rango } from './ventasCaja';
import './AdminNegocio.css';
import './AdminVentas.css';

// Cuánto ha vendido cada negocio en la caja. Solo totales: aquí no salen clientes ni fiados de nadie.
export default function AdminVentas() {
  const navigate = useNavigate();
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setDatos(null);
    setError('');
    apiService.get(`/api/admin/ventas-caja?${rango(dias)}`)
      .then((r) => { if (vigente) setDatos(r); })
      .catch((e) => { if (vigente) setError(e?.response?.data?.error || 'No se pudieron leer las ventas'); });
    return () => { vigente = false; };
  }, [dias]);

  const filas = datos?.negocios || [];
  const conVentas = filas.filter((n) => n.ventas > 0).length;

  return (
    <div className="admin-negocio">
      <div className="admin-header">
        <h1>Ventas de caja</h1>
        <p className="ventas-aviso">Lo que ha vendido cada negocio con la caja. Toca uno para ver el detalle.</p>
      </div>
      <SelectorPeriodo dias={dias} onChange={setDias} />

      {error && <p className="ventas-aviso">{error}</p>}
      {!error && !datos && <p className="ventas-aviso">Leyendo la caja…</p>}
      {datos && (
        <>
          <div className="stats-cards">
            <div className="stat-mini"><span className="stat-value">{pesos(datos.total.ventas)}</span><span className="stat-label">Vendido</span></div>
            <div className="stat-mini"><span className="stat-value">{datos.total.unidades}</span><span className="stat-label">Unidades</span></div>
            <div className="stat-mini"><span className="stat-value">{conVentas} de {filas.length}</span><span className="stat-label">Negocios con ventas</span></div>
          </div>
          {filas.length === 0 ? (
            <p className="ventas-aviso">Todavía no hay negocios con plan de caja.</p>
          ) : (
            <div className="ventas-tabla">
              <table>
                <thead>
                  <tr><th>Negocio</th><th className="num">Vendido</th><th className="num">Unidades</th><th className="num">Ganancia</th><th>Última venta</th></tr>
                </thead>
                <tbody>
                  {filas.map((n) => (
                    <tr key={n.id} className="fila" onClick={() => navigate(`/admin/negocios/${n.id}`)}>
                      <td>{n.nombre}<small>{n.email} · {n.plan}</small></td>
                      {n.error ? (
                        <td colSpan="4">{n.error}</td>
                      ) : (
                        <>
                          <td className="num">{pesos(n.ventas)}</td>
                          <td className="num">{n.unidades}</td>
                          <td className="num">{pesos(n.ganancia)}</td>
                          <td>{n.ultimaVenta ? diaCorto(n.ultimaVenta) : 'Sin ventas'}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
