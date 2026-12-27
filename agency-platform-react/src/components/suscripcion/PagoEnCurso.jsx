import { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import useAbrirCaja from '../../hooks/useAbrirCaja';
import usePagoEnCurso from '../../hooks/usePagoEnCurso';
import { esPlanCaja } from '../../utils/planFeatures';
import { ACTIVADO, MINUTOS_DEMORADO, REVISAR, TIEMPO_ACTIVACION, leerPago, olvidarPago, seActivo } from '../../utils/pagoEnCurso';
import PagoResultado from './PagoResultado';

const CADA_MS = 15000;

// Vive en el marco del panel: mientras haya un pago en camino muestra cuánto esperar y pregunta si ya quedó, en
// cualquier pantalla; cuando el plan se activa, lo celebra.
export default function PagoEnCurso() {
  const { user, updateUser, refrescarPlan } = useAuth();
  const { abrir: abrirCaja, abriendo: abriendoCaja } = useAbrirCaja();
  const pago = usePagoEnCurso(user?.id);
  const [exito, setExito] = useState(null);
  const [revisando, setRevisando] = useState(false);
  const [sinNovedad, setSinNovedad] = useState(false);
  const [demorado, setDemorado] = useState(false);

  // Devuelve true si el plan quedó activo. Va en un ref para que el temporizador no se reinicie en cada dibujo.
  const revisarRef = useRef(null);
  revisarRef.current = async ({ preguntarEfipay = false } = {}) => {
    const marca = leerPago(user?.id);
    if (!marca) return false;
    setDemorado(Date.now() - marca.desde > MINUTOS_DEMORADO * 60000);
    if (preguntarEfipay) await api.post('/stripe/efipay/verificar').catch(() => {});
    const { data } = await api.get('/suscripcion/actual');
    // Otra revisión simultánea pudo celebrarlo ya.
    if (!leerPago(user?.id) || !seActivo(marca, data)) return false;
    olvidarPago();
    updateUser({ plan: data.plan });
    refrescarPlan({ forzar: true });
    setExito({ planNombre: data.plan_nombre, hasta: data.acceso_hasta || data.proximo_pago, conCaja: esPlanCaja(data.plan) });
    window.dispatchEvent(new Event(ACTIVADO));
    return true;
  };

  const desde = pago?.desde;
  useEffect(() => {
    if (!desde) return undefined;
    let turno = 0;
    const revisar = () => {
      // A Efipay se le pregunta una vez por minuto y solo al principio; después basta con la revisión del servidor.
      const preguntarEfipay = turno % 4 === 0 && Date.now() - desde < MINUTOS_DEMORADO * 60000;
      turno += 1;
      revisarRef.current({ preguntarEfipay }).catch(() => {});
    };
    revisar();
    const cada = setInterval(revisar, CADA_MS);
    window.addEventListener(REVISAR, revisar);
    return () => {
      clearInterval(cada);
      window.removeEventListener(REVISAR, revisar);
    };
  }, [desde]);

  async function revisarAhora() {
    setRevisando(true);
    setSinNovedad(false);
    try {
      const listo = await revisarRef.current({ preguntarEfipay: true });
      setSinNovedad(!listo);
    } catch {
      setSinNovedad(true);
    } finally {
      setRevisando(false);
    }
  }

  return (
    <>
      {pago && (
        <div role="status" className="bg-warn/15 border-b border-warn/40 text-text text-sm px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Clock size={20} className="text-warn-text shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-52">
            <strong className="block">
              {demorado ? 'Tu pago está tardando más de lo normal' : `Estamos esperando tu pago${pago.planNombre ? ` del plan ${pago.planNombre}` : ''}`}
            </strong>
            {demorado
              ? 'Si ya pagaste, tranquilo y no vuelvas a pagar: escríbenos y lo revisamos.'
              : <>Si ya pagaste, tranquilo: el plan se activa solo <strong>{TIEMPO_ACTIVACION}</strong>, mientras el banco y nuestro servidor lo confirman. No pagues otra vez.</>}
            {sinNovedad && <span className="block text-muted">Todavía no llega la confirmación. Seguimos revisando.</span>}
          </span>
          <button type="button" onClick={revisarAhora} disabled={revisando} className="h-11 px-5 rounded-lg bg-accent text-white text-sm font-bold border-none cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 flex-1 sm:flex-none">
            {revisando ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Revisar ahora
          </button>
          <button type="button" onClick={olvidarPago} className="h-11 px-3 rounded-lg bg-transparent border-none text-muted text-sm font-semibold underline cursor-pointer">
            No pagué
          </button>
        </div>
      )}

      {exito && (
        <PagoResultado
          fase="exito"
          planNombre={exito.planNombre}
          hasta={exito.hasta}
          conCaja={exito.conCaja}
          onAbrirCaja={abrirCaja}
          abriendoCaja={abriendoCaja}
          onClose={() => setExito(null)}
        />
      )}
    </>
  );
}
