<div align="center">

# ANTIGRAVITY · NOMA

**Un vendedor con IA en el WhatsApp de tu negocio.**
Plataforma SaaS multi-tenant que conecta el WhatsApp de un negocio a un bot con Gemini que atiende clientes, toma pedidos, cobra y despacha domicilios, todo administrado desde un panel web.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Gemini](https://img.shields.io/badge/IA-Google%20Gemini-8E75B2?logo=googlegemini&logoColor=white)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Baileys-25D366?logo=whatsapp&logoColor=white)
![Licencia](https://img.shields.io/badge/Licencia-MIT-green)

<img src="docs/screenshots/landing-hero.png" alt="Landing de Antigravity" width="100%">

</div>

---

## Contenido

- [Qué hace](#qué-hace)
- [Capturas](#capturas)
- [El equipo NOMA](#el-equipo-noma)
- [Arquitectura](#arquitectura)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Planes](#planes)
- [API](#api)
- [Seguridad](#seguridad)
- [Estado del proyecto](#estado-del-proyecto)
- [Solución de problemas](#solución-de-problemas)

---

## Qué hace

| | |
|---|---|
| **Bot de ventas por WhatsApp** | Un `BotInstance` (Baileys) por negocio. El bot usa el catálogo, los medios de pago y las políticas que el dueño carga en el panel; si no hay catálogo, no inventa uno. |
| **Pedidos y pagos** | Crea pedidos desde la conversación, recibe el comprobante de pago y lo deja en `pago_enviado` para que el dueño lo confirme. |
| **Domicilios con mapa** | El bot **confirma la dirección con el cliente** antes de crear el pedido, la geocodifica, calcula la ruta por calles y la tarifa por kilómetro, y dibuja la ruta en el mapa. Incluye portal del domiciliario y tracking público para el cliente. |
| **Onboarding guiado** | Cuenta mínima + checklist de activación (catálogo → cómo cobras → conectar WhatsApp). La prueba gratis de **7 días** empieza en la primera conexión de WhatsApp. |
| **Panel del negocio** | Dashboard, pedidos, productos, clientes, conversaciones, analytics, automatizaciones, domicilios, suscripción y ajustes. |
| **Automatizaciones** | Re-engagement, reseñas, reporte semanal, recordatorios y campañas masivas (cola Bull + Redis). |
| **Bot de llamadas** | Voz con Twilio + [Clonar-voz](Clonar-voz/README.md), mismo cerebro que WhatsApp, solo plan Enterprise. |
| **Panel de administración** | Gestión de negocios, WhatsApps, suscripciones y logs para el superadmin. |

---

## Capturas

### Landing y acceso

<img src="docs/screenshots/landing-hero.png" alt="Landing" width="100%">

<sub><b>Landing</b> · propuesta principal y chat de demostración.</sub>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/landing-funciones.png" alt="Funciones"><br><sub><b>Landing</b> · funciones</sub></td>
    <td width="50%"><img src="docs/screenshots/landing-ecosistema.png" alt="Ecosistema"><br><sub><b>Landing</b> · ecosistema</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/landing-simulador.png" alt="Simulador de ROI"><br><sub><b>Landing</b> · simulador de ROI</sub></td>
    <td width="50%"><img src="docs/screenshots/landing-equipo.png" alt="Conoce al equipo"><br><sub><b>Landing</b> · «Conoce al equipo»</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/landing-precios.png" alt="Planes y precios"><br><sub><b>Landing</b> · planes y precios</sub></td>
    <td width="50%"><img src="docs/screenshots/landing-contacto.png" alt="Contacto"><br><sub><b>Landing</b> · contacto</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/login.png" alt="Inicio de sesión"><br><sub><b>Inicio de sesión</b></sub></td>
    <td width="50%"><img src="docs/screenshots/registro.png" alt="Registro"><br><sub><b>Registro</b> · 3 pasos, con creación del personaje del dueño</sub></td>
  </tr>
</table>

### Panel del negocio

<img src="docs/screenshots/dashboard.png" alt="Inicio" width="100%">

<sub><b>Inicio</b> · saludo con el avatar del dueño, checklist de activación guiado por Nova, aviso de comprobantes por revisar y qué hacer ahora.</sub>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/mensajes.png" alt="Mensajes"><br><sub><b>Mensajes</b> · bandeja unificada con filtro por canal</sub></td>
    <td width="50%"><img src="docs/screenshots/pedidos.png" alt="Pedidos"><br><sub><b>Pedidos</b> · estados de pago, filtros y totales</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/domicilios.png" alt="Domicilios"><br><sub><b>Domicilios</b> · mapa en vivo y centro de despacho</sub></td>
    <td width="50%"><img src="docs/screenshots/productos.png" alt="Productos"><br><sub><b>Productos</b> · catálogo e inventario</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/clientes.png" alt="Clientes"><br><sub><b>Clientes</b></sub></td>
    <td width="50%"><img src="docs/screenshots/respuestas-automaticas.png" alt="Respuestas automáticas"><br><sub><b>Marketing</b> · respuestas automáticas</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/campanas.png" alt="Campañas"><br><sub><b>Marketing</b> · campañas</sub></td>
    <td width="50%"><img src="docs/screenshots/estadisticas.png" alt="Estadísticas"><br><sub><b>Reportes</b> · estadísticas</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/ajustes-bot.png" alt="Ajustes"><br><sub><b>Ajustes</b> · mi negocio y bot</sub></td>
    <td width="50%"><img src="docs/screenshots/canales.png" alt="Canales"><br><sub><b>Ajustes</b> · canales (WhatsApp, Instagram, Telegram, llamadas)</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/mi-plan.png" alt="Mi plan"><br><sub><b>Ajustes</b> · mi plan</sub></td>
    <td width="50%"><img src="docs/screenshots/guia.png" alt="Guía de uso"><br><sub><b>Ajustes</b> · guía de uso</sub></td>
  </tr>
</table>

### En el celular

<table>
  <tr>
    <td align="center" width="20%"><img src="docs/screenshots/movil-landing.png" alt="Landing"><br><sub><b>Landing</b></sub></td>
    <td align="center" width="20%"><img src="docs/screenshots/movil-inicio.png" alt="Inicio"><br><sub><b>Inicio</b></sub></td>
    <td align="center" width="20%"><img src="docs/screenshots/movil-mensajes.png" alt="Mensajes"><br><sub><b>Mensajes</b></sub></td>
    <td align="center" width="20%"><img src="docs/screenshots/movil-pedidos.png" alt="Pedidos"><br><sub><b>Pedidos</b></sub></td>
    <td align="center" width="20%"><img src="docs/screenshots/movil-productos.png" alt="Productos"><br><sub><b>Productos</b></sub></td>
  </tr>
</table>

> Las capturas usan la cuenta demo del `seed.sql` (datos ficticios). Se generan con Chrome headless contra el entorno local.

---

## El equipo NOMA

La interfaz tiene personajes ilustrados con un rol fijo: son la voz visual de la marca (definida en [`design.md`](design.md)).

<table>
  <tr>
    <td align="center" width="25%"><img src="agency-platform-react/src/assets/illustrations/personaje-sofia.svg" alt="Sofía" height="230"><br><b>Sofía</b><br><sub>Ventas y logros</sub></td>
    <td align="center" width="25%"><img src="agency-platform-react/src/assets/illustrations/personaje-nova.svg" alt="Nova" height="230"><br><b>Nova</b><br><sub>IA en WhatsApp · guía</sub></td>
    <td align="center" width="25%"><img src="agency-platform-react/src/assets/illustrations/personaje-lucia.svg" alt="Lucía" height="230"><br><b>Lucía</b><br><sub>Atención y conversaciones</sub></td>
    <td align="center" width="25%"><img src="agency-platform-react/src/assets/illustrations/personaje-mateo.svg" alt="Mateo" height="230"><br><b>Mateo</b><br><sub>Domicilios y despacho</sub></td>
  </tr>
</table>

Además, cada dueño crea **su propio avatar** (cuerpo, piel, peinado, barba, gafas, tatuajes y ropa) al registrarse; aparece en el saludo del dashboard, en los avisos de éxito y en Ajustes.

**Sistema de diseño:** tema claro por defecto, base neutra en negro/gris/blanco y rojo `#E53935` como único color de acción (tokens en `agency-platform-react/src/index.css`).

---

## Arquitectura

```mermaid
flowchart LR
    C[Cliente final<br/>WhatsApp] -->|mensaje| IM

    subgraph Backend["antigravity/ (Node.js)"]
        IM["Instance Manager :3001<br/>Baileys · 1 bot por negocio"]
        BRAIN["Cerebro IA<br/>gemini.js · orchestrator.js<br/>salesTraining.js"]
        API["API REST + Socket.io :3002<br/>Express"]
        Q["Cola de campañas<br/>Bull"]
        IM --> BRAIN
        BRAIN -->|acciones: pedido, pago,<br/>domicilio| API
        IM <-->|eventos QR / estado| API
    end

    BRAIN -.-> G[(Google Gemini)]
    BRAIN -.-> TT[(TravelTime<br/>geocoding y rutas)]
    API --- DB[(MySQL 8)]
    Q --- R[(Redis)]
    API --- Q

    D["Panel web :5173<br/>agency-platform-react"] <-->|HTTP + Socket.io| API
    A["Admin · Portal domiciliario<br/>Tracking público<br/>agency-platform-react"] <-->|HTTP + Socket.io| API
```

**Cómo fluye un pedido:** el cliente escribe → el Instance Manager entrega el mensaje al cerebro (Gemini) con el prompt armado desde el catálogo del negocio → el bot detecta la compra, confirma la dirección con el cliente y ejecuta la acción (crear pedido y domicilio) → la API guarda, geocodifica, calcula ruta y tarifa, y emite el evento por Socket.io → el dashboard lo muestra en tiempo real.

> El antiguo `brain/` en Python (FastAPI + OpenAI) **fue retirado**: hoy hay un solo cerebro, en Node, dentro de `instance-manager/`.

### Un solo frontend

| Carpeta | Puerto | Para qué sirve |
|---|---|---|
| `agency-platform-react/` | **5173** | **Landing pública, dashboard del negocio, panel admin (`/admin/*`), portal del domiciliario (`/delivery/*`), tracking público (`/delivery/track/:token`) y formulario de interesados (`/info`).** Las pantallas de admin y domiciliario viven en `src/legacy/` (carga diferida). La carpeta `antigravity/frontend/` ya no existe. |

---

## Estructura del repositorio

```
Bot NOMA/
├── agency-platform-react/        # Landing + dashboard del negocio (React 19 + Vite + Tailwind 4)
│   └── src/
│       ├── pages/                # Dashboard, Pedidos, Productos, Domicilios, Ajustes, Suscripción…
│       ├── components/           # Landing, Toast, EmptyState, ActivationChecklist, EstadoNegocio, TipNova…
│       │   └── avatar/           # Editor y renderer por capas del avatar del dueño
│       ├── context/              # AuthContext, BrandingContext, HitosContext (logros)
│       ├── assets/illustrations/ # Personajes y escenas en SVG
│       └── services/             # api.js, socket.js
│
├── antigravity/                  # Backend + frontend admin/domicilios
│   ├── api/                      # API REST (Express :3002) + Socket.io
│   │   ├── middleware/           # auth, tenant, seguridad, rate limit
│   │   ├── routes/               # auth, business, whatsapp, bot-config, pedidos, productos,
│   │   │                         # domicilios, campañas, suscripción, stripe, voice, admin…
│   │   └── services/             # avatar, etc.
│   ├── instance-manager/         # Bots de WhatsApp (Baileys :3001)
│   │   ├── InstanceManager.js    # Crea y supervisa una instancia por negocio
│   │   ├── BotInstance.js        # Conexión Baileys de un negocio
│   │   ├── agents/               # gemini.js · orchestrator.js · salesTraining.js
│   │   └── services/             # geocoding.js · routing.js · domicilioTarifa.js
│   ├── queue/                    # Workers Bull (campañas masivas, requiere Redis)
│   ├── db/                       # schema.sql, seed.sql y migraciones (migrate_*.js)
│   ├── config/planConfig.js      # Fuente única de verdad de planes, precios y features
│   ├── infra/                    # docker-compose, PM2, nginx
│   └── start.bat                 # Arranque de todos los servicios en Windows
│
├── Clonar-voz/                   # Clonación de voz local usada por el bot de llamadas
├── docs/screenshots/             # Capturas que usa este README
├── design.md                     # Sistema de diseño NOMA (tokens, tipografía, personajes)
└── README.md
```

---

## Puesta en marcha

### Requisitos

| Herramienta | Versión | Notas |
|---|---|---|
| Node.js | 20+ | Backend y frontends |
| MySQL | 8.0+ | Base de datos multi-tenant |
| Redis | 7+ | **Opcional**: solo para campañas masivas |
| Cuenta de Google AI | — | `GEMINI_API_KEY` para el cerebro del bot |

### 1. Instalar dependencias

```bash
git clone https://github.com/Estebandev-ved/SAAS-Mocoa-medellin.git
cd "Bot NOMA"

npm install --prefix antigravity
npm install --prefix agency-platform-react
```

### 2. Configurar el entorno

```bash
cd antigravity
cp .env.example .env        # en Windows: copy .env.example .env
```

Completa `.env` (ver [Variables de entorno](#variables-de-entorno)). Para el dashboard crea `agency-platform-react/.env.local`:

```env
VITE_API_URL=http://localhost:3002
VITE_SOCKET_URL=http://localhost:3002
VITE_TRAVELTIME_APP_ID=tu_app_id      # tiles del mapa de domicilios
```

### 3. Crear la base de datos

```bash
mysql -u root -p -e "CREATE DATABASE antigravity CHARACTER SET utf8mb4;"
mysql -u root -p antigravity < antigravity/db/schema.sql
mysql -u root -p antigravity < antigravity/db/seed.sql     # opcional: datos demo

cd antigravity
node run-migrations.js                                      # módulos, domicilios y bot de llamadas
node db/migrate_plan_emprendedor.js                         # agrega el plan 'emprendedor' (idempotente)
node db/migrate_plan_pendiente.js                           # el resto son scripts sueltos db/migrate_*.js:
                                                            # córrelos según lo que tu base todavía no tenga
```

### 4. Arrancar

**Windows (todo en uno):**

```bash
cd antigravity
.\start.bat
```

**Manual / desarrollo** (con recarga automática vía nodemon):

```bash
cd antigravity
npm run dev:api        # API en :3002
npm run dev:bot        # Instance Manager en :3001
# o ambos:  npm run dev:all

cd ../agency-platform-react
npm run dev            # Landing + dashboard en :5173
```

> La API y el Instance Manager **no recargan solos** si los lanzas con `npm start` / `node`. Usa los scripts `dev:*` o reinícialos tras cambiar código en `api/` o `instance-manager/`.

### URLs

| Servicio | URL |
|---|---|
| Landing, dashboard, admin, portal domiciliario y tracking | http://localhost:5173 |
| API REST | http://localhost:3002 |
| Health check | http://localhost:3002/health |
| Instance Manager | http://localhost:3001 |

**Cuenta demo** (solo local, creada por `seed.sql`): `demo@antigravity.co` / `Demo2024#`. Cámbiala antes de cualquier despliegue.

### Tests

```bash
cd antigravity
npm test              # unitarios: planes, estado de suscripción, hitos — no necesitan nada corriendo
npm run test:smoke    # contra servidores reales: health, login, flujo completo de un pedido
                       # (necesita npm run dev:api / dev:bot arriba, y MySQL con la cuenta demo)
```

### Conectar tu WhatsApp

1. Inicia sesión en el dashboard → **WhatsApp** → **Conectar**.
2. Escanea el QR con el teléfono (WhatsApp → Dispositivos vinculados).
3. Listo: el bot responde y arranca tu prueba gratis de 7 días.

---

## Variables de entorno

Plantilla completa en [`antigravity/.env.example`](antigravity/.env.example). Nunca subas `.env` al repositorio.

| Grupo | Variables |
|---|---|
| **IA** | `GEMINI_API_KEY` |
| **MySQL** | `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` |
| **Redis** (opcional) | `REDIS_HOST`, `REDIS_PORT` |
| **Seguridad** | `JWT_SECRET`, `SOCKET_SECRET` — sin valor por defecto, defínelos siempre |
| **Caja** (planes Universitario y Emprendedor) | `CAJA_JWT_SECRET` (secreto con el que se firma el token que la caja valida; distinto de `JWT_SECRET`, sin valor por defecto) y `CAJA_URL` (URL pública de la caja, sin barra final). Sin ellas, `POST /api/caja/token` responde 503 |
| **Pagos** (opcional) | Efipay (pasarela real): `EFIPAY_ACCESS_TOKEN`, `EFIPAY_OFFICE_ID`, `EFIPAY_WEBHOOK_TOKEN`, `API_PUBLIC_URL`, `FRONTEND_URL` (+ `node db/migrate_efipay.js` una vez; webhook en `/api/webhook/efipay`). Alternativa: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Sin ninguna pasarela, los pagos son **de prueba** y solo funcionan fuera de producción; `PAGOS_EMULADOS=true` los habilita a propósito (nunca en un despliegue real) |
| **Correo** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `OWNER_EMAIL` |
| **Puertos / URLs** | `PORT_API` (3002), `PORT_INSTANCE_MANAGER` / `PORT_BOT` (3001), `FRONTEND_URL`, `FRONTEND_API_URL`, `FRONTEND_SOCKET_URL`, `NODE_ENV` |
| **Mapas** | `TRAVELTIME_APP_ID`, `TRAVELTIME_API_KEY` (geocoding y rutas; la key nunca va al frontend) |
| **Bot de llamadas** | `CLONAR_VOZ_URL`, `STT_PROVIDER`, `DEEPGRAM_API_KEY` / `WHISPER_API_KEY`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `VOICE_PUBLIC_URL`, `TWILIO_VALIDATE_SIGNATURE` |

---

## Planes

Definidos en un solo lugar: [`antigravity/config/planConfig.js`](antigravity/config/planConfig.js). Precios en COP por mes.

| | **Universitario** | **Emprendedor** | **Starter** | **Professional** | **Enterprise** |
|---|---|---|---|---|---|
| Precio | $20.000 | $30.000 | $89.000 | $189.000 | $449.000 |
| Números de WhatsApp | — | — | 1 | 3 | Ilimitados |
| Clientes | — | — | 100 | 500 | Ilimitados |
| Productos | — | — | 20 | Ilimitados | Ilimitados |
| Mensajes / mes | — | — | 1.000 | 5.000 | Ilimitados |
| Analytics avanzado y automatizaciones | — | — | — | ✅ | ✅ |
| Domicilios | — | — | — | ✅ | ✅ |
| Multi-sede, integraciones, OCR de pagos | — | — | — | — | ✅ |
| Bot de llamadas | — | — | — | — | ✅ |
| Caja (inventario, ventas y plata) | ✅ | ✅ | — | — | — |

**Universitario** es la misma Caja que Emprendedor para estudiantes: antes de pagar se verifica el correo de la universidad (`.edu.co`, `.edu`, `.ac.xx` o los dominios de `UNIVERSITARIO_DOMINIOS_EXTRA`) con un código de 6 dígitos que llega por correo (`api/services/universitario.js`, rutas `/api/suscripcion/universitario*`). La verificación vale 6 meses; un correo sirve a un solo negocio. Sin SMTP, en desarrollo el código se devuelve en la respuesta (`codigo_dev`).

---

## API

Todas las rutas cuelgan de `/api` y, salvo `auth` y el tracking público, requieren JWT. Cada consulta se filtra por `negocio_id` (multi-tenant).

| Prefijo | Qué maneja |
|---|---|
| `/api/auth` | Registro (con avatar y términos), login, verificación, recuperación de contraseña |
| `/api/business` | Perfil, plan y uso, onboarding, plantillas por tipo de negocio, `GET/PUT /avatar` |
| `/api/whatsapp` | Estado, conexión con QR y desconexión del bot |
| `/api/bot` | Configuración del bot (nombre, tono, mensajes, info de negocio, pagos, políticas) y prueba sin WhatsApp |
| `/api/conversaciones`, `/api/chat` | Historial y envío manual de mensajes |
| `/api/pedidos`, `/api/productos`, `/api/clientes` | Pedidos y estados de pago, catálogo, clientes |
| `/api/domicilios` | Despacho, domiciliarios, tarifas (`PUT /modulos/config`), portal del repartidor y tracking público (`/public/track/:token`) |
| `/api/automations`, `/api/campanas`, `/api/horarios` | Automatizaciones, campañas masivas y horarios |
| `/api/analytics`, `/api/agentes` | Métricas y uso del cerebro IA |
| `/api/suscripcion`, `/api/stripe` | Suscripción, upgrade/downgrade, facturas y pagos |
| `/api/caja` | `POST /token`: JWT de 12 h para entrar a la caja (planes Universitario y Emprendedor) |
| `/api/voice`, `/api/telegram`, `/api/instagram` | Bot de llamadas y canales adicionales |
| `/api/admin`, `/api/usuarios`, `/api/backup` | Superadmin, usuarios del negocio y respaldos |

Ejemplo:

```bash
curl -X POST http://localhost:3002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@antigravity.co","password":"Demo2024#"}'
```

---

## Seguridad

- JWT en usuarios y Socket.io; `JWT_SECRET` y `SOCKET_SECRET` sin valor por defecto.
- Aislamiento por negocio en cada query y en cada sala de socket (corregido el IDOR detectado en la auditoría; ver [`antigravity/SECURITY_AUDIT.md`](antigravity/SECURITY_AUDIT.md)).
- Helmet, CORS con lista de orígenes, rate limiting global y por plan, sanitización XSS y `express-validator`.
- Contraseñas con bcrypt, bloqueo por intentos fallidos y consentimiento de datos (Ley 1581).
- Avatar validado con lista blanca en el servidor.
- Firma de webhook de Twilio verificada en el bot de llamadas.
- Un plan solo cambia tras un pago: los pagos de prueba están deshabilitados en producción y las rutas de upgrade sin cobro se eliminaron.
- Sesiones de WhatsApp (`auth_info/`) y `.env` fuera del repositorio.

---

## Estado del proyecto

Rama de trabajo actual: **`redisenio-noma`** (rediseño visual completo con el sistema NOMA).

**Funcionalmente listo y probado de punta a punta** (bot de ventas, catálogo con categorías/fotos, domicilios con tarifa por km y portal del domiciliario (instalable como PWA), empresa de domicilios con varios restaurantes bajo un solo WhatsApp, paywall duro, bloqueo suave del bot sin catálogo, registro completo probado tecleando en la UI real, hitos y consejos de Nova persistidos en el servidor).

**Lo que falta antes de operar con clientes y dinero reales:**
- **Pagos reales**: el proveedor elegido es **Efipay** (no Stripe). La integración ya está escrita (`api/services/efipay.js`, checkout por redirección + webhook firmado + verificación de estado) y probada con tests, pero **falta activarla con credenciales reales y hacer un primer pago de prueba**. Cada plan existe también como **suscripción de Efipay** (`efipayPlanId` en `config/planConfig.js`, `api/services/efipaySuscripcion.js`): Efipay cobra solo cada mes con la tarjeta guardada y avisa por el mismo webhook (`/api/webhook/efipay`). Falta configurar el webhook y las URLs de retorno de cada plan en el panel de Efipay y hacer el primer cobro real.
- **`antigravity/infra/`** (`docker-compose.yml`, `nginx.conf`, `ecosystem.config.js`, `Dockerfile.*`) actualizados el 26 sept para la arquitectura real — agregado `agency-platform-react` como sitio servido (antes no existía en absoluto), quitado el proxy muerto a `/brain/`, corregidos los `Dockerfile` (copiaban `brain/` retirado y no copiaban `config/`, se habrían caído al desplegar). Sigue **sin probarse en un servidor real** (este entorno no tiene Docker) — falta esa primera prueba en una VPS antes de confiar en ellos del todo.
- **Tests automatizados**: suite mínima agregada el 26 sept con `node:test` (sin dependencias nuevas) — `npm test` corre unitarios (planes, estado de suscripción, hitos) y `npm run test:smoke` corre contra servidores reales (health, login, flujo completo de un pedido). Falta ampliarla con más casos y, más adelante, correrla en CI.
- Probar el bot de llamadas con una llamada real (ngrok + webhook de Twilio) — pospuesto a una actualización posterior a producción, decisión del socio.
- Limpieza menor: dos negocios distintos comparten el mismo `email_dueno` en la base de datos de pruebas (no es un bug de código, es dato de prueba sin limpiar).

El detalle día a día está en [`.claude/DAILY_LOG.md`](.claude/DAILY_LOG.md).

---

## Solución de problemas

<details>
<summary><b>No conecta a MySQL</b></summary>

Verifica las credenciales de `.env` y que el servicio esté activo (`net start mysql` en Windows). Comprueba con `mysql -u root -p -e "SHOW DATABASES;"`.
</details>

<details>
<summary><b>Cambié código del backend y sigo viendo el comportamiento viejo</b></summary>

`node api/index.js` no recarga en caliente. Reinicia el proceso o usa `npm run dev:api` / `npm run dev:bot`.
</details>

<details>
<summary><b>Error de CORS en el navegador</b></summary>

El origen del frontend debe estar permitido (`isAllowedOrigin()` en `api/middleware/security.js`) y `NODE_ENV=development` en local.
</details>

<details>
<summary><b>El bot de WhatsApp no conecta</b></summary>

Confirma que la API **y** el Instance Manager están corriendo. Si el QR queda en bucle, borra `antigravity/auth_info/auth_info_<negocioId>/` y vuelve a conectar desde el dashboard.
</details>

<details>
<summary><b>Las campañas masivas no se envían</b></summary>

Requieren Redis y el worker de `queue/`. `start.bat` avisa si Redis no responde en `localhost:6379`.
</details>

<details>
<summary><b>«Demasiadas peticiones» al iniciar sesión</b></summary>

El rate limit de autenticación se libera solo tras un minuto.
</details>

<details>
<summary><b>El mapa de domicilios sale sin calles</b></summary>

Falta `VITE_TRAVELTIME_APP_ID` en `agency-platform-react/.env.local`. Los tiles públicos de OpenStreetMap y Carto ya no sirven sin credenciales, por eso se usa TravelTime.
</details>

---

<div align="center">

**MIT** · Hecho en Colombia 🇨🇴

</div>
