# Antigravity usando Antigravity: ruta para empezar a usar tus propias herramientas

Fecha: 20 dic 2026. Hecha leyendo el código y `DAILY_LOG.md`; **no se comprobó nada contra producción** (Railway, Vercel, Meta y Efipay no son accesibles desde aquí). Donde diga «sin comprobar», es porque solo lo dice el log.

Idea: antes de venderle estas herramientas a otros, tu propio negocio las usa todos los días. Así las pruebas con datos reales las haces tú, y cada fallo lo encuentras tú antes que un cliente.

---

## 1. Cómo viaja un mensaje (lo que ya está construido)

### WhatsApp
```
Cliente escribe ─▶ WhatsApp (Baileys con QR; Cloud API oficial aún sin probar)
   1. ¿Primera vez? Pide datos y consentimiento (Ley 1581: datos y marketing).
   2. ¿Manda una imagen con pedido pendiente? Verifica el comprobante → pedido en «pago_enviado».
   3. ¿Pidió un asesor o calificó ≤3? El bot se pausa (vuelve solo a las 12 h) y te avisa.
   4. ¿Hay un flujo en curso, o su texto coincide con la palabra de un flujo encendido?
        └─ Sí: responde el flujo (mensajes, opciones, etiquetas, esperas, pedido, pago).
   5. Si nada de lo anterior: responde la IA (Gemini) con TU catálogo, horario y medios de pago.
        └─ Si pide algo: crea el pedido y RESERVA el stock; si cancela, el stock vuelve.
   6. Tú confirmas el pago en el panel → pedido avanza (cocina, domicilio con mapa).
   7. Eventos que disparan flujos: pedido pagado, pedido entregado, cliente inactivo N días.
Aparte, cada 30 s el programador envía campañas, esperas de flujos y recordatorios, solo a
quien aceptó marketing, con tope diario (FLUJOS_MAX_PROACTIVOS_DIA, 100 por defecto).
```

### Instagram
```
DM  ─▶ webhook /api/instagram/webhook (firma con META_APP_SECRET)
        ─▶ cliente «ig_<id>» + conversación en Mensajes ─▶ flujos ─▶ IA ─▶ respuesta por Graph API
        (solo dentro de 24 h desde su último mensaje: regla de Instagram)

Comentario con la palabra de un flujo («CATALOGO»)
        ─▶ respuesta privada (un solo DM, con lo primero que diga el flujo)
        ─▶ si el DM salió: comentario público debajo (varía el texto para no parecer spam)
        ─▶ si la persona contesta el DM, el flujo sigue como en WhatsApp
```
Límites reales: sin permiso de Meta no hay producción; en modo desarrollo solo funciona con cuentas que tengan rol en tu app. Instagram no permite difusiones a frío.

### Neto+ (la caja) y el panel
La caja vende y calcula; el panel mira. Misma cuenta: la caja pide un token a `/api/caja/token` (7 días), el panel lee `/api/caja/analiticas` y `/api/caja/hoy`, y la caja pregunta el plan al servidor. **Ya la usas.**

---

## 2. Orden recomendado para empezar (de lo que desbloquea a lo que se ve)

### Paso 0 — Seguridad (antes de meter clientes reales)  🔴
Del log del 20 dic. Lo hace el fundador:
1. **El repositorio es público y el respaldo de la base sigue en su historial** (commit `5bb047a`): cambia las contraseñas, el token de Telegram y el de Instagram de esas cuentas, y decide entre volver el repo privado o reescribir el historial. Lo más rápido y seguro: **ponerlo privado hoy**.
2. **Cambiar `CAJA_JWT_SECRET`** en Railway (API y Caja, mismo valor): el actual salió en una captura.
3. `PIN_DUENO=false` en la Caja y **2FA** en tu cuenta (guarda los códigos de respaldo).

### Paso 1 — Tu negocio dentro del panel (30 min)
Ajustes → Mi negocio: nombre, tipo, horario, **Nequi/Bancolombia**, redes y sitio. El bot solo usa lo que cargues aquí; sin catálogo no inventa uno.
Productos: carga lo que vendes (con «Controlar inventario» si llevas stock).

### Paso 2 — WhatsApp (el canal que más rinde)
1. Un número **dedicado** (no el personal). Ajustes → Canales → WhatsApp → escanear el QR.
2. Ajustes → Bot → «Probar mi bot»; luego escríbele desde **otro** número.
3. Flujos que conviene encender primero (Marketing → Respuestas automáticas → plantilla → palabra clave → «Probar flujo» → encender):
   - **`menu` / `horario`**: lo que más preguntan, respondido sin gastar IA.
   - **`pago`**: manda tus medios de pago.
   - **`gracias`** (evento «pedido pagado»): cierra la compra.
   - **`promo`**: la palabra con la que te anuncias.
4. Pide un pedido de prueba con stock, cancélalo y confirma que el stock vuelve.
5. Avisos en el celular: claves VAPID en Railway y «Activar avisos» (hoy apagados).

### Paso 3 — Instagram (modo desarrollo, con tu cuenta)
1. Tu cuenta debe ser **profesional**. En developers.facebook.com: app «Empresa» + productos Instagram y Webhooks.
2. Railway: `META_APP_SECRET` (obligatorio), `META_VERIFY_TOKEN` (texto que inventes).
3. Webhook `https://<tu-API>/api/instagram/webhook`, campos `messages` **y** `comments`; permisos de mensajes y de comentarios.
4. Ajustes → Canales → Instagram: pegar Page ID y token (aún no hay botón OAuth).
5. Flujo «Catálogo por comentario en Instagram»: enciéndelo y comenta `CATALOGO` desde otra cuenta con rol en la app.
6. En paralelo, **empieza ya la verificación del negocio en Meta**: tarda semanas y sirve también para WhatsApp Cloud API.

> Mi lectura: tu `.env` local no tiene ninguna variable `META_*`, `EFIPAY_*` ni `CAJA_*` (las de producción viven en Railway; no las vi). Instagram es lo más lejos de estar «andando».

### Paso 4 — Cobrar con tus propios planes (Efipay)
Es lo que el log marca como «Plan para Hoy» A–B. Lo hace el socio en el panel de Efipay y en Railway:
migración de `suscripciones_efipay` y `eventos_efipay`, webhook y URLs de retorno de los 5 planes, gracia de 3 días, y **un primer cobro real** (Universitario $20.000 o un plan de $1.000). Después revisar que la factura sea `INV-EFI-…` y que `eventos_efipay` no tenga `sin_negocio`.
No publiques el cobro automático antes de crear las tablas: el checkout respondería `EFIPAY_SIN_MIGRAR`.

### Paso 5 — Correo y avisos de renovación
`SMTP_USER` / `SMTP_PASS` en Railway (tu `.env` local ya los tiene; confirma que Railway también). Prueba regalándote un mes y dejando la cuenta a 1 día de vencer.

### Paso 6 — Lo que aún no está listo para usar
- **CardPass**: tiene su propia base (Firebase) y no tiene dirección pública conocida; falta `VITE_CARDPASS_URL`.
- **Bot de llamadas**: pospuesto a después de producción.
- **Certificado de ingresos de Neto+**: idea aprobada, solo hay ficha (`docs/certificado-de-ingresos.md`).
- **Trabajadores con PIN en la caja**: la caja aún no consulta `/api/caja/estado-negocio`; si el dueño no paga, su equipo sigue vendiendo.

---

## 3. Quién hace qué

| Lo hace el fundador o el socio (acceso a los paneles) | Lo puedo hacer yo en el código |
|---|---|
| Railway, Vercel, Meta, Efipay, SIM del WhatsApp, rotar secretos, repo privado | Cargar en tu negocio flujos y textos listos (menú, horario, pago, promo) |
| Escanear el QR, crear la app de Meta, el primer pago real | Pantalla para asignar a mano los avisos `sin_negocio` y avisar cuando un cobro falla (Plan C) |
| Revisión legal de los textos y `legalConfig.js` | Que la caja consulte el estado del plan al entrar un trabajador (repo `granizados-caja`) |
| Salir a vender (10 conversaciones con emprendedores) | Botón «Conectar Instagram» con OAuth y renovación de token |

---

## 4. Cómo sabrás que ya usas tus herramientas

- [ ] Cada día vendes en Neto+ y miras Estadísticas en el panel.
- [ ] Un cliente real te escribió por WhatsApp, el bot respondió y tú confirmaste el pago en el panel.
- [ ] Un comentario real en Instagram disparó el DM con el catálogo.
- [ ] Un pago real de plan activó la cuenta solo y llegó el correo de renovación.
- [ ] Anotaste cada cosa que te costó entender: eso es lo que mejorarás antes de vender.
