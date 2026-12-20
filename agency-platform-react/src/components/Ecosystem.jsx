import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowRight, Bot, Landmark, Link2, LayoutDashboard, Unlink } from 'lucide-react';
import { PRODUCTOS } from './Productos';

// El ciclo de un cliente: te escribe → le vendes → vuelve. Cada herramienta cubre un paso.
// Solo se afirma lo que existe: el bot y Neto+ comparten cuenta y panel; CardPass todavía tiene su propio acceso
// (su base y sus usuarios son aparte), y la tarjeta lo dice.
const ROJO = '#E53935';
const VERDE = '#26A69A';

// Lo que viene: todavía NO existe. Se muestra como «en desarrollo» y sin prometer créditos (ver docs/certificado-de-ingresos.md).
const PROXIMAMENTE = {
  nombre: 'Certificado de ventas',
  frase: 'Demuestra cuánto vende tu negocio y, si quieres, te ayudamos a pedir financiación.',
  texto: 'Con las ventas que registras en Neto+ armamos un certificado que puedes mostrar. Si tú lo autorizas, lo compartimos con financieras y bancos aliados para que te hagan ofertas.',
  puntos: [
    'Un documento con tus ventas, que cualquiera puede comprobar con un código',
    'Sellado con fecha en blockchain, para comprobar que nadie lo alteró',
    'Compartes tus datos solo si tú lo autorizas, y puedes retirarlo cuando quieras',
    'No te cobramos por conseguirte ofertas',
  ],
  aviso: 'No garantiza que te aprueben un crédito: esa decisión es de cada entidad.',
};

const PASOS = [
  {
    id: 'bot',
    paso: 'Te escriben',
    nombre: 'Antigravity',
    etiqueta: 'El bot de WhatsApp',
    color: ROJO,
    icono: Bot,
    frase: 'Atiende y toma pedidos aunque estés ocupado.',
    puntos: [
      'Tu WhatsApp de siempre, conectado con un QR',
      'Toma pedidos y responde 24/7',
      'Domicilios con tarifa según la distancia',
    ],
    union: { unido: true, texto: 'Misma cuenta del panel' },
    enlace: { texto: 'Ver planes', href: '#pricing' },
  },
  ...PRODUCTOS.map((p, i) => ({
    id: p.id,
    paso: i === 0 ? 'Le vendes' : 'Vuelven',
    nombre: p.nombre,
    etiqueta: p.etiqueta,
    color: p.color,
    icono: null,
    frase: p.frase,
    puntos: p.puntos.slice(0, 3),
    union: p.id === 'neto'
      ? { unido: true, texto: 'Misma cuenta del panel' }
      : { unido: false, texto: 'Se usa aparte, con su propio acceso' },
    enlace: { texto: 'Ver detalle', href: `#${p.id}` },
  })),
];

// Punto que viaja por una línea para mostrar que los pasos se conectan. Quieto si la persona pidió menos movimiento.
const Pulso = ({ color, vertical, retraso = 0, quieto }) => {
  if (quieto) return null;
  return (
    <motion.span
      aria-hidden="true"
      className="absolute rounded-full"
      style={{
        width: 7,
        height: 7,
        backgroundColor: color,
        boxShadow: `0 0 10px ${color}`,
        ...(vertical ? { left: -3, top: 0 } : { top: -3, left: 0 }),
      }}
      animate={vertical ? { y: [0, 40], opacity: [0, 1, 0] } : { x: [0, 56], opacity: [0, 1, 0] }}
      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: retraso }}
    />
  );
};

// Flecha entre dos pasos: derecha en pantalla ancha, abajo en el celular.
const Conector = ({ desde, hasta, quieto }) => (
  <li className="list-none flex items-center justify-center lg:w-16 lg:shrink-0" aria-hidden="true">
    <div className="hidden lg:flex items-center relative w-14 h-px" style={{ background: `linear-gradient(90deg, ${desde}, ${hasta})` }}>
      <Pulso color={desde} quieto={quieto} />
      <ArrowRight size={14} className="absolute -right-1 text-muted" />
    </div>
    <div className="lg:hidden flex flex-col items-center relative h-10 w-px my-1" style={{ background: `linear-gradient(${desde}, ${hasta})` }}>
      <Pulso color={desde} vertical quieto={quieto} />
      <ArrowDown size={14} className="absolute -bottom-2 text-muted" />
    </div>
  </li>
);

const Paso = ({ p, i }) => {
  const Icono = p.icono;
  return (
    <motion.li
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: i * 0.1 }}
      className="relative flex-1 min-w-0 list-none"
    >
      <article
        className="relative h-full flex flex-col rounded-3xl bg-bg border border-border p-6 md:p-7 overflow-hidden transition-all hover:-translate-y-1 hover:shadow-xl"
        style={{ borderTop: `4px solid ${p.color}` }}
      >
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ background: p.color }} aria-hidden="true" />

        <div className="relative flex items-center justify-between mb-5">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] font-bold" style={{ color: p.color }}>
            {i + 1}. {p.paso}
          </span>
          {Icono && (
            <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${p.color}1f`, color: p.color }} aria-hidden="true">
              <Icono size={18} />
            </span>
          )}
        </div>

        <h3 className="relative font-head text-2xl md:text-3xl font-extrabold leading-none">{p.nombre}</h3>
        <p className="relative text-sm text-muted mt-1.5 mb-4">{p.etiqueta}</p>
        <p className="relative font-head text-base font-bold leading-snug mb-4">{p.frase}</p>

        <ul className="relative list-none p-0 m-0 grid gap-2 mb-6 text-sm text-muted">
          {p.puntos.map((t) => (
            <li key={t} className="flex items-start gap-2.5">
              <span className="mt-[7px] w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} aria-hidden="true" />
              <span>{t}</span>
            </li>
          ))}
        </ul>

        <div className="relative mt-auto flex flex-wrap items-center justify-between gap-3">
          <span
            className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-semibold"
            style={p.union.unido
              ? { backgroundColor: `${p.color}1f`, color: p.color }
              : { border: '1px dashed var(--border)', color: 'var(--muted)' }}
          >
            {p.union.unido ? <Link2 size={12} aria-hidden="true" /> : <Unlink size={12} aria-hidden="true" />}
            {p.union.texto}
          </span>
          <a href={p.enlace.href} className="text-sm font-semibold no-underline hover:underline" style={{ color: p.color }}>
            {p.enlace.texto} →
          </a>
        </div>
      </article>
    </motion.li>
  );
};

const Ecosystem = () => {
  const reducido = useReducedMotion();
  const quieto = !!reducido;

  return (
    <section id="ecosistema" className="py-24 md:py-32 bg-bg2 relative overflow-hidden">
      <div className="container mx-auto px-6 max-w-6xl">
        <div className="text-center mb-14 md:mb-16">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-label">
            NUESTRO ECOSISTEMA
          </motion.div>
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="section-title">
            Tres herramientas, <span className="text-accent">un ciclo completo</span>
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }} className="section-sub mx-auto">
            Un cliente te escribe, le vendes y lo haces volver. Cada herramienta cubre un paso, y puedes empezar por la que necesites.
          </motion.p>
        </div>

        <ol className="flex flex-col lg:flex-row lg:items-stretch p-0 m-0" aria-label="El ciclo de tu cliente">
          {PASOS.map((p, i) => (
            <React.Fragment key={p.id}>
              <Paso p={p} i={i} />
              {i < PASOS.length - 1 && <Conector desde={p.color} hasta={PASOS[i + 1].color} quieto={quieto} />}
            </React.Fragment>
          ))}
        </ol>

        {/* El panel: lo que junta el bot y Neto+ */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="relative mt-10 lg:mt-12"
        >
          {/* Hilos que bajan del bot y de Neto+ al panel (las mismas columnas que las tarjetas de arriba) */}
          <div className="hidden lg:grid grid-cols-[1fr_4rem_1fr_4rem_1fr] -mt-6 h-10" aria-hidden="true">
            {[[PASOS[0], 1], [PASOS[1], 3]].map(([p, col], i) => (
              <div key={p.id} className="relative w-px h-full justify-self-center" style={{ gridColumn: col, background: `linear-gradient(${p.color}, ${p.color}00)` }}>
                <Pulso color={p.color} vertical retraso={i * 0.6} quieto={quieto} />
              </div>
            ))}
          </div>
          <div className="rounded-3xl bg-inverse text-inverse-text border border-white/10 p-7 md:p-9 flex flex-col md:flex-row md:items-center gap-5 md:gap-8 relative overflow-hidden">
            <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full blur-3xl opacity-25 pointer-events-none" style={{ background: ROJO }} aria-hidden="true" />
            <div className="relative w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${ROJO}26`, color: ROJO, border: `1px solid ${ROJO}55` }} aria-hidden="true">
              <LayoutDashboard size={26} />
            </div>
            <div className="relative">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] opacity-60 mb-2">Tu panel de Antigravity</p>
              <h3 className="font-head text-xl md:text-2xl font-bold leading-snug mb-2">Una sola cuenta para el bot y la caja</h3>
              <p className="text-sm leading-relaxed opacity-75 max-w-2xl">
                Los pedidos de WhatsApp y las ventas del local se ven en el mismo lugar, con el mismo inventario y los números del día. CardPass se usa aparte, con su propio acceso.
              </p>
            </div>
            <ul className="relative list-none p-0 m-0 flex flex-wrap md:flex-col gap-2 md:ml-auto shrink-0">
              {['Pedidos', 'Ventas', 'Inventario'].map((t) => (
                <li key={t} className="px-3 h-7 inline-flex items-center rounded-full border border-white/20 font-mono text-[11px] uppercase tracking-wider opacity-80">{t}</li>
              ))}
            </ul>
          </div>
        </motion.div>

        {/* Lo que viene: todavía en construcción */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="relative mt-6 rounded-3xl bg-bg p-7 md:p-9 overflow-hidden"
          style={{ border: `1.5px dashed ${VERDE}88` }}
        >
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full blur-3xl opacity-15 pointer-events-none" style={{ background: VERDE }} aria-hidden="true" />
          <div className="relative grid md:grid-cols-5 gap-6 md:gap-10 items-start">
            <div className="md:col-span-3">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${VERDE}1f`, color: VERDE }} aria-hidden="true">
                  <Landmark size={22} />
                </span>
                <span
                  className="inline-flex items-center gap-2 h-7 px-3 rounded-full font-mono text-[11px] font-bold uppercase tracking-[0.15em]"
                  style={{ backgroundColor: `${VERDE}1f`, color: VERDE }}
                >
                  <span className="w-2 h-2 rounded-full animate-pulse motion-reduce:animate-none" style={{ backgroundColor: VERDE }} aria-hidden="true" />
                  En desarrollo · Beta
                </span>
              </div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted mb-2">Próximamente en Neto+</p>
              <h3 className="font-head text-2xl md:text-3xl font-extrabold leading-tight mb-3">{PROXIMAMENTE.nombre}</h3>
              <p className="font-head text-base font-bold leading-snug mb-3">{PROXIMAMENTE.frase}</p>
              <p className="text-sm text-muted leading-relaxed">{PROXIMAMENTE.texto}</p>
            </div>
            <div className="md:col-span-2">
              <ul className="list-none p-0 m-0 grid gap-2.5 mb-5 text-sm text-muted">
                {PROXIMAMENTE.puntos.map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <span className="mt-[7px] w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: VERDE }} aria-hidden="true" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted leading-relaxed mb-5">
                Apenas estamos empezando: todavía no está disponible. {PROXIMAMENTE.aviso}
              </p>
              <a
                href="#contact"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl font-semibold text-sm no-underline border transition-colors hover:bg-white/5"
                style={{ borderColor: VERDE, color: VERDE }}
              >
                Quiero ser de los primeros
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Ecosystem;
