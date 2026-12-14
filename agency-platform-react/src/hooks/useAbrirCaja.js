import { useState } from 'react';
import api from '../services/api';
import { mensajeDeError } from '../components/suscripcion/format';

// Abre la caja en otra pestaña, ya con la sesión puesta. La usan la pantalla "Mi caja" y la bienvenida.
export default function useAbrirCaja() {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState(null); // { mensaje, sinPlan }

  async function abrir() {
    // La pestaña se abre ANTES de pedir el token, dentro del clic del usuario:
    // si se abriera después del await, el navegador la tomaría por un popup y
    // la bloquearía.
    const pestana = window.open('about:blank', '_blank');
    if (pestana) pestana.opener = null;

    setAbriendo(true);
    setError(null);
    try {
      const { data } = await api.post('/caja/token');
      if (pestana) {
        pestana.location.href = data.url;
      } else {
        // Popups bloqueados del todo: se navega en esta misma pestaña.
        window.location.href = data.url;
      }
    } catch (err) {
      if (pestana) pestana.close();
      setError({
        mensaje: mensajeDeError(err, 'No pudimos abrir la caja. Intenta de nuevo.'),
        sinPlan: err?.response?.status === 403,
      });
    } finally {
      setAbriendo(false);
    }
  }

  return { abrir, abriendo, error, limpiarError: () => setError(null) };
}
