import { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import SelectorPeriodo from './SelectorPeriodo';
import { pesos, diaCorto, rango } from './ventasCaja';

// Las ventas de caja de un negocio. Si el negocio no usa la caja, no aparece nada.
export default function VentasCajaNegocio({ negocioId }) {
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setDatos(null);
    setError('');
    apiService.get(`/api/admin/negocios/${negocioId}/ventas-caja?${rango(dias)}`)
      .then((r) => { if (vigente) setDatos(r); })
      .catch((e) => { if (vigente) setError(e?.response?.data?.error || 'No se pudieron leer las ventas de la caja'); });
    return () => { vigente = false; };
  }, [negocioId, dias]);

  if (datos && !datos.usaCaja) return null;

  return (
    <div className="info-card">
      <h3>Ventas en la caja</h3>
      <SelectorPeriodo dias={dias} onChange={setDias} />
      {error && <p className="ventas-aviso">{error}</p>}
      {!error && !datos && <p className="ventas-aviso">Leyendo la caja…</p>}
      {datos?.totales && (
        <>
          <div className="stats-cards">
            <div className="stat-mini"><span className="stat-value">{pesos(datos.totales.ventas)}</span><span className="stat-label">Vendido</span></div>
            <div className="stat-mini"><span className="stat-value">{datos.totales.unidades}</span><span className="stat-label">Unidades</span></div>
            <div className="stat-mini"><span className="stat-value">{pesos(datos.totales.gastos)}</span><span className="stat-label">Gastos</span></div>
            <div className="stat-mini"><span className="stat-value">{pesos(datos.totales.ganancia)}</span><span className="stat-label">Ganancia</span></div>
          </div>
          {datos.porDia.length === 0 ? (
            <p className="ventas-aviso">No hay ventas en estos días.</p>
          ) : (
            <div className="ventas-dos">
              <div className="ventas-tabla">
                <table>
                  <thead><tr><th>Día</th><th className="num">Unidades</th><th className="num">Vendido</th></tr></thead>
                  <tbody>
                    {datos.porDia.map((d) => (
                      <tr key={d.dia}><td>{diaCorto(d.dia)}</td><td className="num">{d.unidades}</td><td className="num">{pesos(d.total)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ventas-tabla">
                <table>
                  <thead><tr><th>Producto</th><th className="num">Unidades</th><th className="num">Vendido</th></tr></thead>
                  <tbody>
                    {datos.porProducto.map((p) => (
                      <tr key={p.nombre}><td>{p.nombre}</td><td className="num">{p.unidades}</td><td className="num">{pesos(p.ventas)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
