import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SelectorPeriodo from './SelectorPeriodo';
import TotalesCaja from './TotalesCaja';
import useVentasCaja from './useVentasCaja';
import { pesos, diaCorto } from './ventasCaja';
import './AdminNegocio.css';
import './AdminVentas.css';

// Cuánto ha vendido cada negocio en la caja. Solo totales: aquí no salen clientes ni fiados de nadie.
export default function AdminVentas() {
  const navigate = useNavigate();
  const [dias, setDias] = useState(30);
  const { datos, error } = useVentasCaja(dias);
  const filas = datos?.negocios || [];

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
          <TotalesCaja datos={datos} />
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
