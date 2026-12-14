// Cómo se le cuenta cada plan a la gente: portada, registro y "Mi plan". Aquí SOLO va lo que el sistema ya hace.
// Los precios tienen que coincidir con antigravity/config/planConfig.js, que es quien de verdad cobra.

// Lo que la caja calcula con las ventas y gastos del propio negocio (CierreMesService y los reportes).
export const CONSEJOS_CAJA = [
  'Cuántas ventas al día necesitas para cubrir tus gastos',
  'Qué producto te deja más plata y cuál menos',
  'Con cuánto vas a cerrar el mes si sigues así',
  'En qué días y horas vendes más',
  'Qué se te está acabando',
];

export const NOTA_CONSEJOS = 'Salen de las ventas y gastos que tú anotas. No es un asesor ni un chat: son las cuentas de tu negocio, ya hechas.';

const INCLUYE_CAJA = [
  'Ventas, gastos e inventario desde el celular',
  'Vende aunque se vaya la señal',
  'Fiados: quién te debe y cuánto',
  'Meta del día y racha',
  'Reportes de tu negocio en el panel web',
];

export const PLANES_VENTA = {
  universitario: {
    nombre: 'Universitario',
    titulo: 'La caja para estudiantes',
    precio: 20000,
    alDia: '$670',
    para: 'La misma caja completa, más barata, para quien estudia.',
    incluye: INCLUYE_CAJA,
    conConsejos: true,
    nota: 'Se activa verificando el correo de tu universidad.',
  },
  emprendedor: {
    nombre: 'Emprendedor',
    titulo: 'Solo la caja',
    precio: 30000,
    alDia: '$1.000',
    para: 'Vendes en persona y quieres saber cuánto vendes y cuánto ganas.',
    incluye: INCLUYE_CAJA,
    conConsejos: true,
    nota: '¿Eres universitario? Pagas $20.000 verificando el correo de tu U en Mi plan.',
  },
  starter: {
    nombre: 'Inicial',
    titulo: 'Bot de WhatsApp',
    precio: 89000,
    para: 'Te escriben por WhatsApp y quieres que las ventas se atiendan solas.',
    incluye: [
      'Un bot que responde y toma pedidos',
      'Catálogo de hasta 20 productos',
      '1.000 mensajes de IA al mes',
      'Cobro en el local con el mismo inventario',
      'Recordatorio de pago y aviso de productos por acabarse',
    ],
  },
  professional: {
    nombre: 'Profesional',
    titulo: 'Para crecer',
    precio: 189000,
    para: 'Ya vendes bastante y quieres recuperar clientes y manejar domicilios.',
    incluye: [
      'Todo lo de Inicial',
      'Productos ilimitados y 5.000 mensajes de IA al mes',
      'Campañas por WhatsApp para que tus clientes vuelvan',
      'Domicilios con seguimiento',
      'Turnos de caja con arqueo y gastos',
      'Reportes avanzados de tus ventas',
    ],
  },
  enterprise: {
    nombre: 'Empresarial',
    titulo: 'Sin límites',
    precio: 449000,
    para: 'Vendes mucho y los límites de los otros planes se te quedan cortos.',
    incluye: [
      'Todo lo de Profesional',
      'Mensajes, productos y clientes sin límite',
      'Campañas sin límite',
      'Revisión de comprobantes de pago con IA',
      'Llamadas con IA (se configuran contigo)',
    ],
  },
};

export const pesos = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
