import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { Character } from './Illustration';
import { PLANES_VENTA, CONSEJOS_CAJA, NOTA_CONSEJOS, pesos } from '../utils/planesVenta';

// Los que se pueden empezar solo (registro). Profesional y Empresarial se activan hablando con nosotros.
const CON_REGISTRO = ['emprendedor', 'starter'];
const ORDEN = ['emprendedor', 'starter', 'professional', 'enterprise'];

const PricingCard = ({ id }) => {
  const navigate = useNavigate();
  const plan = PLANES_VENTA[id];
  const directo = CON_REGISTRO.includes(id);
  const destacado = id === 'emprendedor';
  const empezar = () => (directo
    ? navigate(`/register?plan=${id}`)
    : document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' }));

  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className={`flex flex-col rounded-2xl p-6 bg-bg border ${destacado ? 'border-accent border-2' : 'border-border'}`}
      aria-label={`Plan ${plan.nombre}`}
    >
      <h3 className="font-head text-xl font-bold text-text">{plan.titulo}</h3>
      <p className="text-xs font-semibold text-accent mt-1">Plan {plan.nombre}</p>
      <p className="mt-4">
        <span className="font-head text-4xl font-black tabular-nums text-text">{pesos(plan.precio)}</span>
        <span className="text-muted text-sm"> /mes</span>
      </p>
      {plan.alDia && <p className="text-xs text-muted mt-1">Unos {plan.alDia} al día</p>}
      <p className="text-muted text-sm mt-3">{plan.para}</p>
      <ul className="flex flex-col gap-2.5 list-none p-0 my-5">
        {plan.incluye.map((t) => (
          <li key={t} className="flex items-start gap-2 text-sm text-text"><Check size={16} className="text-accent mt-0.5 shrink-0" />{t}</li>
        ))}
      </ul>
      {plan.conConsejos && (
        <div className="rounded-xl bg-accent-dim p-4 mb-5">
          <p className="text-sm font-semibold text-text">Tus números te dicen:</p>
          <ul className="list-none p-0 m-0 mt-2 space-y-1.5 text-xs text-text">
            {CONSEJOS_CAJA.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="text-[11px] text-muted mt-2">{NOTA_CONSEJOS}</p>
        </div>
      )}
      {plan.nota && <p className="text-xs text-muted mb-4">{plan.nota}</p>}
      <button
        type="button"
        onClick={empezar}
        className={`mt-auto w-full h-12 rounded-xl text-sm font-bold border-2 cursor-pointer transition-colors inline-flex items-center justify-center gap-2 ${
          directo ? 'bg-accent border-accent text-white hover:bg-accent2' : 'bg-transparent border-border text-text hover:border-accent hover:text-accent'
        }`}
      >
        {directo ? 'Probar 7 días gratis' : 'Hablemos'} <ArrowRight size={14} />
      </button>
    </motion.article>
  );
};

const Pricing = () => (
  <section id="pricing" className="py-32 px-6 bg-bg2/30 relative">
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <div className="flex justify-center mb-6">
          <Character name="sofia" height={200} alt="Sofía, la dueña del negocio, eligiendo su plan" />
        </div>
        <div className="section-label">INVERSIÓN</div>
        <h2 className="section-title">Planes que <span className="text-accent underline decoration-accent/20">Escalan</span> contigo</h2>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        {ORDEN.map((id) => <PricingCard key={id} id={id} />)}
      </div>
    </div>
  </section>
);

export default Pricing;
