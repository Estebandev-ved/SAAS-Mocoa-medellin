import { PERIODOS } from './ventasCaja';
import './AdminVentas.css';

export default function SelectorPeriodo({ dias, onChange }) {
  return (
    <div className="ventas-periodos" role="group" aria-label="Periodo">
      {PERIODOS.map((p) => (
        <button key={p.dias} type="button" className={p.dias === dias ? 'on' : ''} aria-pressed={p.dias === dias} onClick={() => onChange(p.dias)}>
          {p.texto}
        </button>
      ))}
    </div>
  );
}
