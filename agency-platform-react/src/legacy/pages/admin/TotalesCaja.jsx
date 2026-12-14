import { pesos } from './ventasCaja';
import './AdminNegocio.css';

// La suma de la caja de todos los negocios, con la misma forma en el Resumen y en "Ventas de caja".
export default function TotalesCaja({ datos }) {
  const { total, negocios } = datos;
  const conVentas = negocios.filter((n) => n.ventas > 0).length;
  const sinLeer = negocios.filter((n) => n.error).length;
  return (
    <>
      <div className="stats-cards">
        <div className="stat-mini"><span className="stat-value">{pesos(total.ventas)}</span><span className="stat-label">Vendido</span></div>
        <div className="stat-mini"><span className="stat-value">{total.unidades}</span><span className="stat-label">Unidades</span></div>
        <div className="stat-mini"><span className="stat-value">{pesos(total.ganancia)}</span><span className="stat-label">Ganancia de los negocios</span></div>
        <div className="stat-mini"><span className="stat-value">{conVentas} de {negocios.length}</span><span className="stat-label">Negocios con ventas</span></div>
      </div>
      {sinLeer > 0 && <p className="ventas-aviso">Ojo: no se pudo leer la caja de {sinLeer}, así que no está en la suma.</p>}
    </>
  );
}
