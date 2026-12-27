import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CreditCard, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { usePedidosLive } from '../context/PedidosLiveContext'
import usePagoEnCurso from '../hooks/usePagoEnCurso'

// Franja superior del panel (el aviso de "sin conexión" es OfflineBanner):
// - Suscripción vencida: letrero fijo, no se puede cerrar, con el pago por Efipay.
// - Por vencer (3 días o menos, sin cobro automático): recordatorio con el pago; se puede cerrar y vuelve al entrar.
// - Si no, el aviso que llegue por socket (`subscription_alert`); se puede descartar.
export default function BannersGlobales() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { alertaSuscripcion } = usePedidosLive()
  const [descartada, setDescartada] = useState(null) // el aviso descartado (uno nuevo vuelve a mostrarse)
  const pagando = usePagoEnCurso(user?.id)

  // Con un pago en camino no se invita a pagar otra vez (lo cuenta PagoEnCurso)
  if (!user || pagando) return null
  const vencida = user.estado_suscripcion === 'vencida'
  const enPago = pathname === '/suscripcion' // ahí ya se ve el estado y los planes
  const mostrarVencida = vencida && !enPago
  // También en /suscripcion: a quien llega desde el WhatsApp es donde necesita el botón.
  const porVencer = vencida ? null : user.por_vencer
  const mostrarPorVencer = !!porVencer && descartada !== 'por-vencer'
  const mostrarRenovar = !vencida && !porVencer && !enPago && !!alertaSuscripcion && descartada !== alertaSuscripcion
  const que = porVencer?.es_prueba ? 'Tu prueba gratis' : 'Tu plan'

  return (
    <div className="sticky top-14 lg:top-0 z-[39]">
      {mostrarVencida && (
        // El fondo del panel va debajo: el rojo es translúcido y el letrero queda pegado encima al bajar.
        <div role="alert" className="bg-bg2">
          <div className="bg-danger/10 border-b-2 border-danger text-text text-sm px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <CreditCard size={20} className="text-danger-text shrink-0" />
            <span className="flex-1 min-w-52">
              <strong className="block text-danger-text">Tu suscripción venció</strong>
              Paga tu plan para volver a usar Antigravity. Tus datos siguen guardados.
            </span>
            {/* `pagar=1` abre de una el cobro de su plan y sigue a Efipay (queda anotado quién está pagando).
                Es un enlace normal y no `navigate`: con la transición entre pantallas del panel el cobro no se abría. */}
            <a href="/suscripcion?pagar=1" className="h-11 px-5 rounded-lg bg-accent text-white text-sm font-bold no-underline flex items-center justify-center w-full sm:w-auto">
              Pagar con Efipay
            </a>
          </div>
        </div>
      )}
      {mostrarPorVencer && (
        <div role="status" className="bg-bg2">
          <div className="bg-warn/15 border-b border-warn/40 text-text text-sm px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <CreditCard size={20} className="text-warn-text shrink-0" />
            <span className="flex-1 min-w-52">
              <strong className="block">{porVencer.dias <= 1 ? `${que} vence hoy o mañana` : `${que} vence en ${porVencer.dias} días`}</strong>
              Págalo aquí mismo y sigues sin interrupciones.
            </span>
            <a href="/suscripcion?pagar=1" className="h-11 px-5 rounded-lg bg-accent text-white text-sm font-bold no-underline flex items-center justify-center flex-1 sm:flex-none">
              {porVencer.es_prueba ? 'Pagar mi plan' : 'Renovar ahora'}
            </a>
            <button onClick={() => setDescartada('por-vencer')} aria-label="Cerrar aviso" className="w-11 h-11 rounded-lg bg-transparent border-none text-muted cursor-pointer flex items-center justify-center">
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      {mostrarRenovar && (
        <div role="alert" className="bg-warn/15 border-b border-warn/40 text-text text-sm px-4 py-2 flex items-center gap-3">
          <CreditCard size={16} className="text-warn-text shrink-0" />
          <span className="flex-1">{alertaSuscripcion.mensaje || 'Tu plan está por vencer. Renuévalo para que tu bot no se detenga.'}</span>
          <button onClick={() => navigate('/suscripcion')} className="h-9 px-3 rounded-lg bg-accent text-white text-xs font-semibold border-none cursor-pointer">
            Renovar ahora
          </button>
          <button onClick={() => setDescartada(alertaSuscripcion)} aria-label="Cerrar aviso" className="w-9 h-9 rounded-lg bg-transparent border-none text-muted cursor-pointer flex items-center justify-center">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
