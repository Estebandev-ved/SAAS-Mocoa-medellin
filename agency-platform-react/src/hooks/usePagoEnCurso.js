import { useEffect, useState } from 'react';
import { CAMBIO, leerPago } from '../utils/pagoEnCurso';

// El pago que este usuario tiene en camino (o null). Se entera si se anota u olvida en esta u otra pestaña, y al
// volver con "atrás" desde la pasarela (el navegador restaura la página sin recargarla).
export default function usePagoEnCurso(usuarioId) {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const releer = () => setVersion((v) => v + 1);
    const eventos = [CAMBIO, 'storage', 'pageshow'];
    eventos.forEach((e) => window.addEventListener(e, releer));
    return () => eventos.forEach((e) => window.removeEventListener(e, releer));
  }, []);

  return leerPago(usuarioId);
}
