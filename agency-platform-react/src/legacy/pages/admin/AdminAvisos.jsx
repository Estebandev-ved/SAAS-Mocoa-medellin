import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiService } from '../../services/api';
import Toast from '../../components/Toast';
import { etiquetaEstado, formatoFecha, mensajeError } from './adminUtils';
import './AdminSuscripciones.css';
import './AdminAvisos.css';

// Avisos a los clientes (vencimiento del plan y mensajes a mano) y avisos al dueño (pagos),
// por el WhatsApp que se conecta aquí mismo y por correo. Backend: api/routes/adminAvisos.js.
const BASE = '/api/admin/avisos';
const MAXIMO = 50;

const ETAPAS = [
  ['faltan_3', 'Faltan 3 días'],
  ['faltan_1', 'Falta 1 día'],
  ['vencio', 'El día que vence'],
  ['ultimo', 'Último aviso (3 días después)']
];

const RAPIDOS = [
  ['Por vencer', 'Tu plan está por vencer', 'Hola {nombre} 👋 Te recuerdo que {que} ({plan}) vence el {fecha}. Puedes renovar aquí: {enlace}'],
  ['Vencido', 'Tu plan venció', 'Hola {nombre}, {que} ({plan}) venció el {fecha}. Cuando quieras, renueva aquí: {enlace}']
];

const FILTROS = [
  ['por_vencer', 'Por vencer (7 días)', (c) => c.dias !== null && c.dias >= 0 && c.dias <= 7 && ['activa', 'trial', 'cancelada'].includes(c.estado)],
  ['vencidos', 'Vencidos', (c) => c.estado === 'vencida'],
  ['todos', 'Todos', () => true]
];

const MOTIVOS = {
  sin_numero: 'sin número',
  sin_remitente: 'falta conectar tu WhatsApp',
  no_conectado: 'WhatsApp desconectado',
  gestor_inaccesible: 'el servicio de WhatsApp no responde',
  timeout: 'tardó demasiado',
  suspendida: 'cuenta suspendida',
  sin_smtp: 'correo sin configurar'
};
const motivo = (m) => MOTIVOS[m] || 'no se pudo';

// Un canal que no se usó (desmarcado o apagado) no se menciona en el historial.
const resultado = (enviado, porQue) => {
  if (enviado === null || porQue === 'no_pedido' || porQue === 'apagado') return null;
  if (enviado) return 'enviado';
  return porQue ? motivo(porQue) : 'no salió';
};

const TIPOS = {
  renovacion_plan: 'Aviso automático',
  cobro_fallido: 'Cobro fallido',
  aviso_admin: 'Mensaje tuyo',
  pago_recibido: 'Pago',
  respuesta_aviso: 'Respuesta de cliente'
};

export default function AdminAvisos() {
  const [parametros] = useSearchParams();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [envio, setEnvio] = useState(null);
  const [filtro, setFiltro] = useState('por_vencer');
  const [elegidos, setElegidos] = useState([]);
  const [quiere, setQuiere] = useState({ whatsapp: true, correo: true });
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [numeroPrueba, setNumeroPrueba] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [toast, setToast] = useState(null);

  const avisar = (type, message) => setToast({ type, message, duration: 7000 });

  const cargarEstado = useCallback(async () => {
    const r = await apiService.get(BASE);
    setDatos(r);
    setEnvio(r.envio);
    // Lo que se está editando no se pisa al refrescar el estado del WhatsApp.
    setForm((actual) => actual || r.config);
    return r;
  }, []);

  const cargarHistorial = useCallback(async () => {
    const r = await apiService.get(`${BASE}/historial`);
    setHistorial(r.historial);
    setEnvio(r.envio);
  }, []);

  useEffect(() => {
    cargarEstado().catch((e) => setError(mensajeError(e, 'No se pudo cargar. Revisa tu conexión.')));
    cargarHistorial().catch(() => {});
    apiService.get(`${BASE}/clientes`)
      .then((r) => {
        setClientes(r.clientes);
        // Desde la ficha de un cliente se llega con ?negocio=ID ya elegido.
        const pedido = Number(parametros.get('negocio'));
        if (r.clientes.some((c) => c.id === pedido)) {
          setFiltro('todos');
          setElegidos([pedido]);
        }
      })
      .catch((e) => avisar('error', mensajeError(e, 'No se pudieron cargar los clientes')));
  }, [cargarEstado, cargarHistorial, parametros]);

  // Mientras se conecta, el QR cambia cada pocos segundos.
  const conectando = !!datos?.remitente.configurado && !datos.remitente.conectado;
  useEffect(() => {
    if (!conectando) return undefined;
    const reloj = setInterval(() => cargarEstado().catch(() => {}), 3000);
    return () => clearInterval(reloj);
  }, [conectando, cargarEstado]);

  useEffect(() => {
    if (!envio?.en_curso) return undefined;
    const reloj = setInterval(() => cargarHistorial().catch(() => {}), 3000);
    return () => clearInterval(reloj);
  }, [envio?.en_curso, cargarHistorial]);

  const hacer = async (clave, accion, fallo) => {
    setOcupado(clave);
    try {
      await accion();
    } catch (e) {
      avisar('error', mensajeError(e, fallo));
    } finally {
      setOcupado('');
    }
  };

  const conectar = () => hacer('conectar', async () => {
    await apiService.post(`${BASE}/conectar`, { solo_avisos: form.solo_avisos });
    await cargarEstado();
  }, 'No se pudo conectar');

  const desactivar = () => {
    if (!confirm('¿Dejar de usar este WhatsApp para los avisos?')) return;
    hacer('desactivar', async () => {
      await apiService.post(`${BASE}/desactivar`);
      await cargarEstado();
    }, 'No se pudo desactivar');
  };

  const guardar = (cambios, clave, texto) => hacer(clave, async () => {
    const r = await apiService.put(`${BASE}/config`, cambios);
    setForm((f) => ({ ...f, ...Object.fromEntries(Object.keys(cambios).map((k) => [k, r.config[k]])) }));
    avisar('success', texto);
  }, 'No se pudo guardar');

  // Sin SMTP, «Correo» queda desmarcado: así no hay que adivinar por qué no deja enviar.
  const canales = { whatsapp: quiere.whatsapp, correo: quiere.correo && !!datos?.correo_listo };

  const probar = () => hacer('probar', async () => {
    const lista = Object.keys(canales).filter((c) => canales[c]);
    const { resultado } = await apiService.post(`${BASE}/probar`, { canales: lista, telefono: numeroPrueba });
    const partes = Object.entries(resultado).map(([canal, r]) =>
      `${canal === 'correo' ? 'Correo' : 'WhatsApp'} a ${r.a}: ${r.ok ? 'enviado' : motivo(r.motivo)}`);
    avisar(Object.values(resultado).every((r) => r.ok) ? 'success' : 'error', partes.join(' · '));
  }, 'No se pudo enviar la prueba');

  const enviar = () => {
    const lista = Object.keys(canales).filter((c) => canales[c]);
    if (!confirm(`¿Enviar este mensaje a ${elegidos.length} cliente(s)?`)) return;
    hacer('enviar', async () => {
      const r = await apiService.post(`${BASE}/enviar`, { negocio_ids: elegidos, canales: lista, asunto, mensaje });
      avisar('success', `Enviando a ${r.total} cliente(s)…`);
      setElegidos([]);
      setEnvio({ en_curso: true, total: r.total, hechos: 0, whatsapp: 0, correo: 0, fallidos: 0 });
    }, 'No se pudo enviar');
  };

  if (error) return <div className="admin-suscripciones admin-avisos"><p className="alerta">{error}</p></div>;
  if (!datos || !form) {
    return <div className="admin-loading"><div className="loading-spinner"></div><p>Cargando...</p></div>;
  }

  const { remitente, correo_listo: correoListo, yo, plantillas_base: base } = datos;
  const visibles = clientes.filter(FILTROS.find(([clave]) => clave === filtro)[2]);
  const todosMarcados = visibles.length > 0 && visibles.every((c) => elegidos.includes(c.id));
  const hayCanal = canales.whatsapp || canales.correo;
  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const marcar = (id) => setElegidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const marcarTodos = () => setElegidos((l) => (todosMarcados
    ? l.filter((id) => !visibles.some((c) => c.id === id))
    : [...new Set([...l, ...visibles.map((c) => c.id)])]));

  const numeroAviso = (form.pagos_telefono || yo.telefono).replace(/\D/g, '').slice(-10);
  const mismoNumero = !!remitente.numero && numeroAviso.length === 10 && remitente.numero.replace(/\D/g, '').endsWith(numeroAviso);

  const opcionSoloAvisos = (
    <label className="check">
      <input
        type="checkbox"
        checked={form.solo_avisos}
        disabled={ocupado === 'modo'}
        onChange={(e) => (remitente.configurado
          ? guardar({ solo_avisos: e.target.checked }, 'modo', e.target.checked ? 'Ese número ya solo manda avisos' : 'La IA ahora contesta en ese número')
          : cambiar('solo_avisos', e.target.checked))}
      />
      <span>
        Este número solo manda avisos
        <small>La IA no le contesta a nadie desde ahí. Desmárcalo solo si ese número también es tu bot de ventas: entonces contestará a quien le escriba.</small>
      </span>
    </label>
  );

  return (
    <div className="admin-suscripciones admin-avisos">
      {toast && <Toast type={toast.type} message={toast.message} duration={toast.duration} onClose={() => setToast(null)} />}
      <div className="admin-header">
        <h1>Avisos</h1>
        <p>Tus clientes reciben un recordatorio cuando vence su plan y tú te enteras de cada pago.</p>
      </div>

      <section className="avisos-card">
        <h2>Tu WhatsApp para avisos</h2>
        {!remitente.disponible && <p className="alerta">El servicio de WhatsApp no responde en este momento.</p>}

        {remitente.configurado && remitente.conectado && (
          <>
            <p className="conectado">✅ Conectado{remitente.numero ? ` · +${remitente.numero}` : ''}</p>
            {!remitente.es_mi_cuenta && <p className="ayuda">Está conectado en la cuenta de otro administrador.</p>}
          </>
        )}

        {conectando && (remitente.qr ? (
          <>
            <p className="ayuda">En el celular que va a enviar los avisos: WhatsApp → Dispositivos vinculados → Vincular un dispositivo, y escanea este código.</p>
            <img className="qr" src={`data:image/png;base64,${remitente.qr}`} alt="Código QR para vincular WhatsApp" />
          </>
        ) : (
          <p className="ayuda">Conectando… si en un minuto no aparece el código, pulsa «Volver a intentar».</p>
        ))}

        {!remitente.configurado && (
          <p className="ayuda">
            {remitente.conectado
              ? `Tu cuenta ya tiene un WhatsApp conectado${remitente.numero ? ` (+${remitente.numero})` : ''}. Puedes usarlo para escribirles a tus clientes.`
              : 'Conecta un WhatsApp (el mismo bot de siempre) y desde ese número les llegan los avisos a tus clientes.'}
          </p>
        )}

        {opcionSoloAvisos}

        <div className="botones">
          {!remitente.configurado && (
            <button type="button" className="boton principal" disabled={!!ocupado} onClick={conectar}>
              {remitente.conectado ? 'Usar este número' : 'Conectar mi WhatsApp'}
            </button>
          )}
          {conectando && <button type="button" className="boton principal" disabled={!!ocupado} onClick={conectar}>Volver a intentar</button>}
          {remitente.configurado && <button type="button" className="boton" disabled={!!ocupado} onClick={desactivar}>Dejar de usarlo</button>}
        </div>
      </section>

      <section className="avisos-card">
        <h2>Avisos automáticos de vencimiento</h2>
        <p className="ayuda">Salen solos. Cada cliente recibe cada aviso una sola vez; a quien se le cobra cada mes de forma automática no se le manda el «faltan días».</p>
        {!correoListo && <p className="alerta">El correo todavía no está configurado (faltan <code>SMTP_USER</code> y <code>SMTP_PASS</code> en Railway). Mientras tanto solo sale por WhatsApp.</p>}

        <div className="fila-checks">
          <label className="check"><input type="checkbox" checked={form.canal_whatsapp} onChange={(e) => cambiar('canal_whatsapp', e.target.checked)} /> <span>Por WhatsApp</span></label>
          <label className="check"><input type="checkbox" checked={form.canal_correo} onChange={(e) => cambiar('canal_correo', e.target.checked)} /> <span>Por correo</span></label>
        </div>

        {ETAPAS.map(([etapa, nombre]) => (
          <div className="etapa" key={etapa}>
            <label className="check">
              <input type="checkbox" checked={form.etapas[etapa]} onChange={(e) => cambiar('etapas', { ...form.etapas, [etapa]: e.target.checked })} />
              <span>{nombre}</span>
            </label>
            <details>
              <summary>{form.plantillas[etapa] ? 'Texto propio (ver o cambiar)' : 'Cambiar el texto'}</summary>
              <label className="campo">
                <small>Vacío = este texto: «{base[etapa]}». Puedes usar {'{nombre} {plan} {que} {dias} {fecha} {enlace}'}.{etapa === 'vencio' || etapa === 'ultimo' ? ' Aquí el enlace es el de Efipay de su plan y se agrega aunque no lo escribas.' : ''}</small>
                <textarea
                  aria-label={`Texto de «${nombre}»`}
                  maxLength={1000}
                  value={form.plantillas[etapa]}
                  placeholder={base[etapa]}
                  onChange={(e) => cambiar('plantillas', { ...form.plantillas, [etapa]: e.target.value })}
                />
              </label>
            </details>
          </div>
        ))}

        {!form.solo_avisos && (
          <label className="check">
            <input type="checkbox" checked={form.bot_responde} onChange={(e) => cambiar('bot_responde', e.target.checked)} />
            <span>Si un cliente contesta un aviso, que responda la IA<small>Sin marcar, la IA se queda callada y tú ves la respuesta en tu WhatsApp y abajo en el historial.</small></span>
          </label>
        )}

        <div className="botones">
          <button
            type="button" className="boton principal" disabled={!!ocupado}
            onClick={() => guardar({
              canal_whatsapp: form.canal_whatsapp, canal_correo: form.canal_correo,
              etapas: form.etapas, plantillas: form.plantillas, bot_responde: form.bot_responde
            }, 'auto', 'Avisos automáticos guardados')}
          >
            Guardar avisos
          </button>
        </div>
      </section>

      <section className="avisos-card">
        <h2>Cuando entra un pago</h2>
        <label className="check">
          <input type="checkbox" checked={form.avisar_pagos} onChange={(e) => cambiar('avisar_pagos', e.target.checked)} />
          <span>Avisarme cuando un cliente paga (o cuando falla un cobro)<small>Por WhatsApp, correo y la notificación del panel.</small></span>
        </label>
        {form.avisar_pagos && (
          <>
            <label className="campo">
              Mi WhatsApp para estos avisos
              <input type="tel" value={form.pagos_telefono} placeholder={yo.telefono ? `+${yo.telefono}` : 'Ej: 300 123 4567'} onChange={(e) => cambiar('pagos_telefono', e.target.value)} />
            </label>
            {mismoNumero && <p className="alerta">Ese es el mismo número que envía: WhatsApp no suena cuando uno se escribe a sí mismo. Si tienes otro número, ponlo aquí.</p>}
            <label className="campo">
              Mi correo para estos avisos
              <input type="email" value={form.pagos_correo} placeholder={yo.correo} onChange={(e) => cambiar('pagos_correo', e.target.value)} />
            </label>
          </>
        )}
        <div className="botones">
          <button
            type="button" className="boton principal" disabled={!!ocupado}
            onClick={() => guardar({ avisar_pagos: form.avisar_pagos, pagos_telefono: form.pagos_telefono, pagos_correo: form.pagos_correo }, 'pagos', 'Guardado')}
          >
            Guardar
          </button>
        </div>
      </section>

      <section className="avisos-card">
        <h2>Escribirles a mis clientes</h2>
        <div className="botones">
          {FILTROS.map(([clave, nombre, pasa]) => (
            <button key={clave} type="button" className={`boton chico ${filtro === clave ? 'activo' : ''}`} onClick={() => { setFiltro(clave); setElegidos([]); }}>
              {nombre} ({clientes.filter(pasa).length})
            </button>
          ))}
        </div>

        <div className="lista-clientes">
          {visibles.length === 0 ? <p className="vacio">No hay clientes en este grupo.</p> : (
            <>
              <label className="check">
                <input type="checkbox" checked={todosMarcados} onChange={marcarTodos} />
                <span><strong>Marcar todos</strong></span>
              </label>
              {visibles.map((c) => (
                <label className="check" key={c.id}>
                  <input type="checkbox" checked={elegidos.includes(c.id)} onChange={() => marcar(c.id)} />
                  <span>
                    {c.nombre} <span className={`estado-badge ${c.estado === 'vencida' ? 'vencida' : c.estado === 'trial' ? 'trial' : c.estado === 'activa' ? 'activa' : 'cancelada'}`}>{etiquetaEstado(c.estado).texto}</span>
                    <small>
                      {c.plan_nombre}{c.fin ? ` · vence ${formatoFecha(c.fin)}` : ''}{c.telefono ? '' : ' · sin número de WhatsApp'}
                      {c.ultimo_aviso ? ` · último aviso ${formatoFecha(c.ultimo_aviso)}` : ''}
                    </small>
                  </span>
                </label>
              ))}
            </>
          )}
        </div>

        <div className="botones" style={{ marginBottom: 12 }}>
          {RAPIDOS.map(([nombre, titulo, texto]) => (
            <button key={nombre} type="button" className="boton chico" onClick={() => { setAsunto(titulo); setMensaje(texto); }}>Usar texto «{nombre}»</button>
          ))}
        </div>
        <label className="campo">
          Asunto <small>Solo para el correo y la notificación.</small>
          <input type="text" maxLength={150} value={asunto} onChange={(e) => setAsunto(e.target.value)} placeholder="Un mensaje de Antigravity" />
        </label>
        <label className="campo">
          Mensaje <small>{'{nombre}'}, {'{plan}'}, {'{fecha}'}, {'{dias}'} y {'{enlace}'} se cambian por los datos de cada cliente. A los vencidos les llega el link de Efipay de su plan, aunque no escribas {'{enlace}'}, y con qué correo pagar.</small>
          <textarea maxLength={1000} value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
        </label>

        <div className="fila-checks">
          <label className="check"><input type="checkbox" checked={canales.whatsapp} onChange={(e) => setQuiere((c) => ({ ...c, whatsapp: e.target.checked }))} /> <span>WhatsApp</span></label>
          <label className="check"><input type="checkbox" checked={canales.correo} disabled={!correoListo} onChange={(e) => setQuiere((c) => ({ ...c, correo: e.target.checked }))} /> <span>Correo{correoListo ? '' : ' (sin configurar)'}</span></label>
        </div>
        <p className="ayuda">Máximo {MAXIMO} por envío y con unos segundos entre WhatsApps. Escribe solo a clientes tuyos y sin insistir: WhatsApp puede bloquear números que mandan mensajes que la gente reporta.</p>

        <div className="botones">
          <button
            type="button" className="boton principal"
            disabled={!!ocupado || envio?.en_curso || !elegidos.length || elegidos.length > MAXIMO || !mensaje.trim() || !hayCanal}
            onClick={enviar}
          >
            {elegidos.length > MAXIMO ? `Máximo ${MAXIMO} (marcaste ${elegidos.length})` : `Enviar a ${elegidos.length} cliente(s)`}
          </button>
        </div>
        {envio?.total > 0 && (
          <p className="progreso" role="status">
            {envio.en_curso ? `Enviando… ${envio.hechos} de ${envio.total}` : `Último envío: ${envio.total} cliente(s)`}
            {' · '}WhatsApp: {envio.whatsapp} · Correo: {envio.correo}{envio.fallidos ? ` · Sin entregar: ${envio.fallidos}` : ''}
          </p>
        )}

        <details style={{ marginTop: 16 }}>
          <summary className="ayuda" style={{ cursor: 'pointer' }}>Mandarme una prueba primero</summary>
          <label className="campo">
            Número para la prueba <small>Vacío = tu número de avisos de pago.</small>
            <input type="tel" value={numeroPrueba} onChange={(e) => setNumeroPrueba(e.target.value)} placeholder="Ej: 300 123 4567" />
          </label>
          <div className="botones">
            <button type="button" className="boton" disabled={!!ocupado || !hayCanal} onClick={probar}>Enviar prueba</button>
          </div>
        </details>
      </section>

      <section className="avisos-card">
        <h2>Historial</h2>
        {historial.length === 0 ? <p className="ayuda">Todavía no hay avisos, pagos ni respuestas.</p> : (
          <ul className="historial">
            {historial.map((h) => (
              <li key={h.id}>
                <strong>{h.cliente ? `${h.cliente} · ` : ''}{h.titulo}</strong>
                <p>{h.mensaje}</p>
                <div className="meta">
                  <span>{TIPOS[h.tipo] || h.tipo}</span>
                  <span>{formatoFecha(h.fecha)}</span>
                  {resultado(h.whatsapp, h.motivo_whatsapp) && <span>WhatsApp: {resultado(h.whatsapp, h.motivo_whatsapp)}</span>}
                  {resultado(h.correo, h.motivo_correo) && <span>Correo: {resultado(h.correo, h.motivo_correo)}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
