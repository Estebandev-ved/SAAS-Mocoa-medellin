import React from 'react';
import { motion } from 'framer-motion';
import { 
  MessageSquare, 
  Package, 
  Bell, 
  BarChart3, 
  Palette, 
  ShieldCheck 
} from 'lucide-react';

const FeatureCard = ({ icon: Icon, title, desc, tags }) => (
  <motion.div 
    whileHover={{ backgroundColor: 'var(--glass)' }}
    className="bg-bg2 p-10 border-b border-r border-border first:rounded-tl-2xl last:rounded-br-2xl flex flex-col gap-6"
  >
    <div className="w-12 h-12 rounded-xl bg-accent-dim border border-border flex items-center justify-center text-accent">
      <Icon size={24} />
    </div>
    <div>
      <h3 className="font-head text-2xl font-bold mb-3">{title}</h3>
      <p className="text-muted text-sm leading-relaxed mb-6">{desc}</p>
      <div className="flex flex-wrap gap-2">
        {tags.map(tag => (
          <span key={tag} className="text-xs uppercase tracking-[0.04em] bg-accent-dim text-accent border border-border px-3 py-1 rounded-full">
            {tag}
          </span>
        ))}
      </div>
    </div>
  </motion.div>
);

const Features = () => {
  const features = [
    {
      icon: MessageSquare,
      title: "Bot de WhatsApp con IA",
      desc: "Responde automáticamente a clientes, detecta pedidos, gestiona el flujo de pago y confirma entregas. Disponible 24/7, nunca se cansa.",
      tags: ["WhatsApp", "Pedidos", "24/7"]
    },
    {
      icon: Package,
      title: "Gestión de Pedidos",
      desc: "Panel web con todos los pedidos en tiempo real. Filtra, busca y marca entregas con un clic.",
      tags: ["Pedidos", "Clientes", "Tiempo real"]
    },
    {
      icon: Bell,
      title: "Avisos de Pedidos",
      desc: "El panel te avisa cuando llega un pedido nuevo, sin estar mirando el chat.",
      tags: ["Avisos", "Panel"]
    },
    {
      icon: BarChart3,
      title: "Análisis en Tiempo Real",
      desc: "Dashboard con ventas por día, mes y producto. Gráficas interactivas para tomar decisiones rápidas.",
      tags: ["Ventas", "Productos", "Gráficas"]
    },
    {
      icon: Palette,
      title: "Con tu Nombre",
      desc: "El bot habla a nombre de tu negocio, con el tono que elijas, y la caja lleva tu color.",
      tags: ["Nombre", "Tono", "Color"]
    },
    {
      icon: ShieldCheck,
      title: "Tus Datos son Tuyos",
      desc: "Cada negocio ve solo su información, las contraseñas se guardan cifradas y puedes activar verificación en dos pasos.",
      tags: ["Privacidad", "Dos pasos"]
    }
  ];

  return (
    <section id="features" className="py-32 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="section-label"
          >
            CARACTERÍSTICAS
          </motion.div>
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="section-title"
          >
            Todo lo que tu negocio necesita,<br /><span className="text-accent">ya automatizado</span>
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="section-sub mx-auto"
          >
            Desde el primer mensaje de WhatsApp hasta el reporte de ventas del mes, lo gestionamos todo.
          </motion.p>
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="grid md:grid-cols-2 lg:grid-cols-3 border-t border-l border-border rounded-2xl overflow-hidden"
        >
          {features.map((f, i) => (
            <FeatureCard key={i} {...f} />
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default Features;
