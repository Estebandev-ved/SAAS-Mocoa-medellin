import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check } from 'lucide-react';
import { Character } from './Illustration';

// Las direcciones salen del entorno para no depender de un dominio fijo en el código.
// Neto+ (la caja) ya tiene dirección; CardPass (sellos) no: mientras VITE_CARDPASS_URL esté vacía, su botón lleva a Contacto.
const quitarBarras = (u) => (u || '').replace(/\/+$/, '');
const NETO_URL = quitarBarras(import.meta.env.VITE_CAJA_URL || 'https://caja.dopaminaeventos.shop');
const CARDPASS_URL = quitarBarras(import.meta.env.VITE_CARDPASS_URL);

// Solo lo que existe hoy en cada producto (ver README de `sellos` y la caja).
export const PRODUCTOS = [
  {
    id: 'neto',
    nombre: 'Neto+',
    etiqueta: 'La caja',
    color: '#FFB300',
    personaje: 'sofia',
    alt: 'Sofía vendiendo desde el celular con Neto+',
    frase: 'Vende desde el celular y sabe cuánto ganas de verdad.',
    texto: 'La caja de tu negocio: registras cada venta en segundos, ves tu inventario y tu plata en un solo lugar, y el panel de Antigravity te muestra los números del día.',
    puntos: [
      'Ventas rápidas con medios de pago y recibo',
      'Inventario, gastos y «Mi plata» explicada',
      'Lo que dicen tus números: proyección y punto de equilibrio',
      'Tu equipo entra con PIN o Face ID',
      '7 días gratis, misma cuenta del panel',
    ],
    cta: { texto: 'Abrir Neto+', href: NETO_URL, externo: true },
  },
  {
    id: 'cardpass',
    nombre: 'CardPass',
    etiqueta: 'Tarjeta de sellos',
    color: '#AB47BC',
    personaje: 'nova',
    alt: 'Nova, la guía de Antigravity, junto a una tarjeta de sellos CardPass',
    frase: 'Que tus clientes vuelvan: 10 sellos y un premio.',
    texto: 'Una tarjeta de fidelización digital con QR para tu negocio. El cliente la lleva en el celular, tú escaneas y das el sello; sin papelitos que se pierden.',
    puntos: [
      'Tarjeta del cliente con QR que se actualiza en vivo',
      'Escáner para dar sellos y canjear el premio',
      'Clientes, estadísticas y cartel QR para imprimir',
      'Referidos, niveles y aviso de vencimiento de sellos',
      'Tu equipo escanea con su propio acceso',
    ],
    cta: CARDPASS_URL
      ? { texto: 'Abrir CardPass', href: CARDPASS_URL, externo: true }
      : { texto: 'Pídelo por Contacto', href: '#contact', externo: false },
  },
];

const Productos = () => (
  <section id="productos" className="py-24 md:py-32 px-6">
    <div className="max-w-6xl mx-auto">
      <div className="text-center mb-14 md:mb-20">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-label">
          PRODUCTOS ANTIGRAVITY
        </motion.div>
        <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="section-title">
          Más que un bot: <span className="text-accent">dos productos más</span>
        </motion.h2>
        <motion.p initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }} className="section-sub mx-auto">
          Antigravity atiende por WhatsApp. Neto+ cobra y lleva las cuentas en el local. CardPass hace que el cliente vuelva.
        </motion.p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 lg:gap-10">
        {PRODUCTOS.map((p, i) => (
          <motion.article
            key={p.id}
            id={p.id}
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: i * 0.1 }}
            className="relative flex flex-col rounded-3xl bg-bg2 border border-border overflow-hidden"
            style={{ borderTop: `4px solid ${p.color}` }}
          >
            <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ background: p.color }} aria-hidden="true" />
            <div className="relative p-8 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                  <span
                    className="inline-flex items-center h-7 px-3 rounded-full text-xs font-semibold tracking-[0.04em] uppercase"
                    style={{ backgroundColor: `${p.color}26`, color: p.color }}
                  >
                    {p.etiqueta}
                  </span>
                  <h3 className="font-head text-3xl md:text-4xl font-extrabold mt-4">{p.nombre}</h3>
                  <p className="text-sm text-muted mt-1">por Antigravity</p>
                </div>
                <Character name={p.personaje} height={120} alt={p.alt} />
              </div>

              <p className="font-head text-lg font-bold leading-snug mb-3">{p.frase}</p>
              <p className="text-muted text-sm leading-relaxed mb-6">{p.texto}</p>

              <ul className="list-none p-0 m-0 grid gap-3 mb-8">
                {p.puntos.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: `${p.color}26`, color: p.color }}>
                      <Check size={12} strokeWidth={3} />
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>

              <a
                href={p.cta.href}
                {...(p.cta.externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="mt-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-accent text-white font-semibold text-sm no-underline transition-colors hover:bg-accent2 self-start"
              >
                {p.cta.texto}
                {p.cta.externo && <ArrowUpRight size={16} />}
              </a>
            </div>
          </motion.article>
        ))}
      </div>
    </div>
  </section>
);

export default Productos;
