import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SelectorPeriodo from './SelectorPeriodo';
import TotalesCaja from './TotalesCaja';
import useVentasCaja from './useVentasCaja';

export default function VentasCajaResumen() {
  const navigate = useNavigate();
  const [dias, setDias] = useState(30);
  const { datos, error } = useVentasCaja(dias);

  return (
    <div className="admin-section ventas-resumen">
      <div className="section-header">
        <h2>Ventas de la caja, todos los negocios</h2>
      </div>
      <SelectorPeriodo dias={dias} onChange={setDias} />
      {error && <p className="ventas-aviso">{error}</p>}
      {!error && !datos && <p className="ventas-aviso">Leyendo la caja…</p>}
      {datos && <TotalesCaja datos={datos} />}
      <button className="btn-secondary" onClick={() => navigate('/admin/ventas')}>Ver por negocio</button>
    </div>
  );
}
