import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import { NOMBRE_PLAN, formatoFecha } from './adminUtils';
import './LetreroVencidas.css';

// Letrero del admin: quién tiene la suscripción vencida, con el enlace de Efipay de su plan para mandárselo.
// `cambios` es cualquier valor que cambie cuando la pantalla modifica cuentas, para volver a consultar.
export default function LetreroVencidas({ cambios }) {
  const navigate = useNavigate();
  const [vencidas, setVencidas] = useState([]);
  const [copiado, setCopiado] = useState(null);

  useEffect(() => {
    apiService.get('/api/admin/suscripciones?estado=vencida')
      .then((d) => setVencidas((d.suscripciones || []).filter((s) => !s.es_mi_cuenta)))
      .catch(() => {}); // sin este dato la pantalla sigue sirviendo igual
  }, [cambios]);

  if (!vencidas.length) return null;

  const copiar = async (s) => {
    try {
      await navigator.clipboard.writeText(s.link_pago);
      setCopiado(s.id);
    } catch {
      window.prompt('Copia el enlace de pago:', s.link_pago);
    }
  };

  return (
    <section className="letrero-vencidas" aria-label="Suscripciones vencidas">
      <h2>{vencidas.length === 1 ? '1 suscripción vencida' : `${vencidas.length} suscripciones vencidas`}</h2>
      <p>
        Copia el enlace de Efipay y mándaselo. Debe pagar con el correo de su cuenta para que se active solo;
        si usa otro, lo asignas en Cobros Efipay.
      </p>
      <ul>
        {vencidas.map((s) => (
          <li key={s.id}>
            <div className="letrero-quien">
              <strong>{s.nombre_negocio}</strong>
              <span>{s.email}</span>
              <span>{NOMBRE_PLAN[s.plan] || s.plan} · venció {formatoFecha(s.fin)}</span>
            </div>
            <div className="letrero-botones">
              {s.link_pago
                ? <button className="letrero-copiar" onClick={() => copiar(s)}>{copiado === s.id ? '✓ Copiado' : 'Copiar link de Efipay'}</button>
                : <span className="letrero-sin-link">Su plan no tiene link</span>}
              <button className="btn-action" onClick={() => navigate(`/admin/negocios/${s.negocio_id}`)}>Ver</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
