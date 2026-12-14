import { useNavigate } from 'react-router-dom';
import { Store } from 'lucide-react';
import { usePlan } from '../components/PlanGate';
import Toast from '../components/Toast';
import GuiaCaja from '../components/caja/GuiaCaja';
import useAbrirCaja from '../hooks/useAbrirCaja';

export default function CajaPage() {
  const navigate = useNavigate();
  const { hasFeature } = usePlan();
  const { abrir, abriendo, error, limpiarError } = useAbrirCaja();

  // El plan del usuario viene del login; el servidor es quien decide de verdad
  // (responde 403 si el plan no incluye la caja), así que aquí solo se usa para
  // mostrar el mensaje correcto desde el principio.
  // La marca de la caja está dentro de `features` en planFeatures.js: con 'caja' a secas la respuesta era siempre
  // "no" y ni el plan Emprendedor podía abrir la caja desde esta pantalla.
  const incluida = hasFeature('features.caja') && !error?.sinPlan;

  return (
    <div className="min-h-screen bg-bg2">
      {error && <Toast type="error" message={error.mensaje} onClose={limpiarError} />}

      <header className="sticky top-0 z-40 bg-bg2/80 backdrop-blur-xl border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <h1 className="font-head text-xl text-text">Mi caja</h1>
          <p className="text-xs text-muted">Inventario, ventas y plata de tu emprendimiento.</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {incluida ? (
          <GuiaCaja onAbrir={abrir} abriendo={abriendo} />
        ) : (
          <section className="bg-bg border border-border rounded-2xl p-8 text-center max-w-xl mx-auto">
            <div className="w-14 h-14 bg-accent-dim rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Store className="w-7 h-7 text-accent" aria-hidden="true" />
            </div>
            <h2 className="font-head text-2xl font-bold text-text">La caja es de los planes Emprendedor y Universitario</h2>
            <p className="text-muted text-sm mt-3">
              Controla tu inventario, tus ventas y tu plata desde un solo lugar por $25.000 al mes, o $15.000 si eres estudiante (con tu correo de la universidad).
            </p>
            <button
              onClick={() => navigate('/suscripcion')}
              className="mt-6 inline-flex items-center justify-center h-11 px-6 rounded-xl bg-accent hover:bg-accent2 text-white text-sm font-semibold transition-colors"
            >
              Ver planes
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
