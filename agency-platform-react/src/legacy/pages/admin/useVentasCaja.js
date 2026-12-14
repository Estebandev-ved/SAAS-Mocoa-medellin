import { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import { rango } from './ventasCaja';

// Ventas de caja de todos los negocios en los últimos `dias`.
export default function useVentasCaja(dias) {
  const [estado, setEstado] = useState({ datos: null, error: '' });

  useEffect(() => {
    let vigente = true;
    setEstado({ datos: null, error: '' });
    apiService.get(`/api/admin/ventas-caja?${rango(dias)}`)
      .then((datos) => { if (vigente) setEstado({ datos, error: '' }); })
      .catch((e) => { if (vigente) setEstado({ datos: null, error: e?.response?.data?.error || 'No se pudieron leer las ventas' }); });
    return () => { vigente = false; };
  }, [dias]);

  return estado;
}
