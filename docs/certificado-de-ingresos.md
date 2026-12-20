# Ficha de producto: Certificado de ingresos (certificado de ventas de Neto+)

Estado: **idea aprobada por el fundador (20 dic 2026), sin construir.** Este documento es la ficha para construirlo y para conversar con financieras.
Dónde encaja: dentro de las suscripciones de la caja (**Universitario** y **Emprendedor**), y es la base de todo lo financiero que viene después (adelanto de fiados, comparador de crédito, seguro).

---

## 1. En una frase

Neto+ le ofrece al dueño un **certificado verificable de sus ventas**, le explica que con él podemos ayudarle a conseguir **financiación con financieras y bancos seguros**, y le pide su **autorización clara y por separado** para usar y compartir sus datos con ese fin.

## 2. Por qué existe

- Un negocio pequeño e informal vende, pero **no puede demostrarlo**: para el banco no tiene historial. Por eso no accede a crédito, o paga muy caro por él.
- Nosotros sí tenemos ese historial: ventas, gastos y fiados día a día.
- El certificado convierte ese historial en un documento que el dueño puede **mostrar** (a una financiera, a un arrendador, para una visa) y que **quien lo recibe puede comprobar** que es auténtico.
- Para nosotros: es la razón para quedarse en la suscripción, y el primer escalón de ingresos nuevos (comisión por crédito, adelanto de fiados).

## 3. Para quién y en qué plan

| Plan | ¿Incluye certificado? | Nota |
|---|---|---|
| Universitario ($20.000) | Sí | Mayores de 18 años. Muchos estudiantes recién empiezan: pueden no tener historial suficiente todavía. |
| Emprendedor ($30.000) | Sí | El público principal. |
| Neto+ Crece (plan nuevo, por definir) | Sí, más ofertas | Aquí van después el adelanto de fiados, el seguro y el ahorro. |
| Planes del bot (Inicial, Profesional, Empresarial) | No por ahora | Sus ventas de mostrador viven en Antigravity, no en la caja. Se puede abrir más adelante. |

Se marca como característica del plan (`certificadoIngresos` en `config/planConfig.js`) y **solo se anuncia en la portada cuando ya funcione** (regla del proyecto: aquí solo va lo que el sistema ya hace).

## 4. La experiencia, paso a paso

### 4.1 Cuándo se ofrece
- Tarjeta en el inicio de Neto+ cuando el negocio lleva **al menos 30 días con ventas registradas** y todavía no ha generado un certificado.
- También disponible siempre en el menú ("Certificado").
- No es un aviso que estorbe: se puede cerrar y vuelve a salir una sola vez más, 30 días después.

### 4.2 Paso 1 · La pregunta
> **¿Quieres un certificado de tus ventas?**
> Es un documento con lo que vendiste, sacado de tu propia caja. Sirve para demostrar cuánto vende tu negocio.
> Con él podemos ayudarte a **pedir financiación** a financieras y bancos seguros, si tú quieres.
> [Sí, quiero verlo] [Ahora no]

### 4.3 Paso 2 · Lo que ganas (y lo que NO prometemos)
- Muestras cuánto vende tu negocio con un documento serio, sin pedirle nada a un contador.
- Puedes recibir **ofertas de financiación** de aliados, solo si lo autorizas.
- Cualquiera que reciba el certificado puede **comprobar que es auténtico** con un código o QR.
- **No** prometemos que te aprueben un crédito: eso lo decide cada financiera. **No** te cobramos nada por conseguirte ofertas.

### 4.4 Paso 3 · Elegir el período
Últimos **3, 6 o 12 meses** (mínimo 1 mes completo registrado). Vista previa con las cifras antes de generar.

### 4.5 Paso 4 · Autorización (el centro de todo)
Una sola pantalla, con **cada permiso en su propia casilla, sin marcar de antemano**, y un botón **«Aceptar todo»** que las marca todas cuando el dueño lo pulsa (así es rápido, pero sigue siendo una decisión suya y se ve qué acepta).

1. ☐ **(Obligatoria para generar el certificado)** Autorizo a Antigravity a usar los datos de ventas y gastos que registré en Neto+ para generar mi certificado.
2. ☐ **(Opcional)** Autorizo a Antigravity a **compartir mi certificado y los datos que contiene** con financieras y bancos aliados, para que me hagan ofertas de financiación.
3. ☐ **(Opcional)** Autorizo que esas entidades y Antigravity me **contacten** por WhatsApp o correo sobre esas ofertas.

Debajo, siempre visible:
- Qué datos se comparten (lista exacta, ver sección 5) y **cuáles no** (nada de tus clientes).
- Con quién (lista de aliados vigente) y para qué (solo ofertas de financiación).
- Cómo **revocar**: Ajustes → Mis autorizaciones. Revocar detiene los envíos futuros.
- Enlace a la política de datos.

> El permiso 1 es suficiente para tener el PDF. Sin el 2 y el 3 el dueño igual obtiene su certificado, pero no recibe ofertas.

### 4.6 Paso 5 · Resultado
- **Descargar PDF** (con código y QR de verificación).
- **Compartir** por WhatsApp (enlace de verificación).
- Si aceptó el permiso 2: **«Ver mis ofertas»** (fase 2).
- Se guarda en «Mis certificados» con su fecha y estado.

## 5. Qué contiene el certificado

**Sí:**
- Nombre del negocio, tipo, ciudad, nombre del titular y, si lo da, su cédula o NIT.
- Período certificado y fecha de emisión; vigencia (**30 días**).
- **Ventas por mes** (total en pesos), número de ventas y ticket promedio.
- **Gastos registrados** por mes y **utilidad estimada** (ventas − costos − gastos, como ya la calcula Neto+).
- Días con ventas del período y **antigüedad** del negocio en Neto+.
- **Nivel de confianza** (ver sección 6).
- Código único, QR, huella de integridad y aviso legal.

**No:**
- Nombres, teléfonos ni datos de **clientes** (ni de quienes deben fiado): solo totales.
- Detalle producto por producto, ni listas de ventas.
- Contraseñas, medios de pago, ni nada de la cuenta.

**Aviso legal (en el PDF):** «Este documento resume las ventas y gastos que el titular registró en Neto+. Antigravity no audita esas cifras ni reemplaza a un contador público. No constituye una garantía de crédito.»

> **Nombre.** En Colombia un «certificado de ingresos» suele firmarlo un contador público. El nuestro es un reporte emitido por el sistema. Para no confundir a nadie, propongo llamarlo **«Certificado de ventas»** en el PDF y dejar «de ingresos» solo en el uso interno. Decisión del fundador.

## 6. Qué tan creíble es: niveles de confianza

Las ventas las anota el propio dueño, y una financiera lo sabe. Por eso el certificado dice **qué tan comprobable es**, sin inflar nada:

| Nivel | Cuándo | Qué muestra |
|---|---|---|
| **Declarado** | Todas las ventas las anotó el dueño. | «Cifras registradas por el titular.» |
| **Consistente** | Además cumple controles: registra casi todos los días, pocas anulaciones, no hay ventas editadas después de cerrar el mes ni picos raros, y lleva al menos 3 meses. | «Registro constante y sin alteraciones sospechosas.» |
| **Con pagos verificados** | Parte de las ventas entró por medios digitales que se pueden comprobar (Efipay, QR, transferencia verificada). | «X % de las ventas con pago digital verificado.» |

Reglas:
- El nivel se calcula con datos, no se escoge.
- Se muestra el **porcentaje verificado**, nunca una cifra inflada.
- **Por verificar en la caja (Spring Boot):** que guarde método de pago por venta, que registre anulaciones y ediciones con fecha, y que cierre meses. Si algo de eso no existe, hay que agregarlo antes de prometer «Consistente».

## 7. Verificación: cualquiera puede comprobarlo

- Cada certificado tiene un **código único** y un **QR** que lleva a una página pública: `antigravity.co/verificar/<código>`.
- La página dice: **válido / vencido / revocado**, fecha de emisión, negocio, período y **solo los totales** (no el detalle).
- La integridad se asegura con **tres capas de confianza**, de la más básica a la más fuerte (idea del fundador: sellar con blockchain para dar más credibilidad):
  1. **Firma del sistema (fase 1).** Huella SHA-256 del contenido firmada por el servidor. Mejor con **firma asimétrica (Ed25519)** que con HMAC: la llave pública se publica y cualquiera puede comprobar el documento **sin depender de nuestro servidor**. Si alguien cambia una cifra del PDF, la firma no coincide.
  2. **Sello de tiempo en blockchain (fase 2).** Se publica la huella del certificado en una cadena pública (propuesta: **OpenTimestamps sobre Bitcoin**, gratis, o una cadena barata como Polygon). Demuestra que **este documento exacto existía en esta fecha y no se ha tocado desde entonces**, aunque Antigravity desapareciera o quisiera alterarlo. En el PDF y en la página de verificación va el identificador de la transacción.
  3. **Firma digital con validez legal (fase 3, si una financiera la pide).** Contratar una **Entidad de Certificación Digital acreditada por ONAC** (Ley 527 de 1999) para firmar el PDF con certificado de firma digital y estampado cronológico. Es lo que un banco colombiano reconoce con más facilidad; cuesta (certificado anual).

  **Qué prueba y qué NO prueba el blockchain** (decirlo así en los textos, para no engañar a nadie):
  - Prueba: el documento **no fue alterado** y **existía en esa fecha**.
  - **No prueba que las ventas sean ciertas**: eso lo dicen los niveles de confianza (sección 6). Un certificado con datos falsos también se puede sellar. Por eso **jamás** escribir «ventas verificadas con blockchain»; escribir «documento sellado con fecha comprobable».
  - No sustituye la firma de un contador ni la firma digital de una ECD.
  - Nunca se escribe en la cadena nada personal: solo la huella (un código sin datos del negocio).
- El dueño puede **revocar** un certificado cuando quiera; la página lo muestra como revocado.
- Vigencia de 30 días por defecto; la financiera ve qué tan reciente es.

## 8. Cómo se conecta con la financiación

El certificado no presta plata: **abre la puerta** a quien sí. Se construye por fases, de menor a mayor riesgo.

| Fase | Qué es | Cómo ganamos | Riesgo |
|---|---|---|---|
| **0 · Conversar** | Hablar con 3 o 4 financieras: qué necesitan ver, en qué formato, cómo pagarían por traerles clientes. | — | Ninguno |
| **1 · Solo certificado** | El dueño genera y muestra su certificado él mismo. | Valor para la suscripción (retención). | Bajo |
| **2 · Ofertas de aliados** | Con permiso 2 y 3, enviamos el certificado a aliados y el dueño ve sus ofertas. | **Comisión por crédito desembolsado** de la financiera. No ponemos capital. | Bajo/medio |
| **3 · Adelanto de fiados** (piloto) | Adelanto pequeño y corto con capital propio o de un fondeador, respaldado por los fiados registrados. | Tarifa del adelanto. | **Alto**: morosidad, tasa de usura, cobranza, datos. Piloto con 5–10 negocios y abogado. |

**Reglas para elegir aliados** (ninguna se negocia):
- Entidades **vigiladas** (Superintendencia Financiera) o cooperativas/fondos formales vigilados, con contrato escrito.
- Muestran **tasa y costo total** al dueño antes de aceptar.
- **Jamás** cobran por adelantado «para aprobar» el crédito.
- Cumplen la ley de datos y usan el certificado solo para ofertas.
- **Nosotros no le cobramos nada al dueño** por conseguirle ofertas.

## 9. Datos y ley (Ley 1581 de 2012, y consultar la Ley 1266 de 2008)

- La autorización debe ser **previa, expresa e informada, y por finalidad**. Por eso no es una sola casilla gigante: son tres permisos separados.
- Nuestra política actual (`LegalPage.jsx`, sección 6) dice que **no usamos los datos para otros fines sin pedir una nueva autorización**. Esto es una finalidad nueva: hay que **actualizar la política** (nueva finalidad + lista de aliados) y guardar la **versión del texto** que aceptó cada dueño.
- Se registra cada autorización: quién, cuál permiso, texto exacto, fecha, IP; y cada revocación.
- **Revocar** funciona hacia adelante: dejamos de compartir y avisamos a los aliados que borren lo recibido cuando no tengan otro deber legal.
- **No usar la palabra «score crediticio»** ni generar un puntaje: los datos financieros y crediticios tienen reglas propias (Ley 1266). Que un abogado confirme qué cae ahí.
- Datos de clientes del negocio: **nunca** salen en el certificado (el dueño es responsable de ellos, no nosotros).
- Menores de edad: el certificado y el permiso de compartir solo para **mayores de 18**.

## 10. Cómo se construye (técnico)

**Dónde están los datos.** Las ventas, gastos y fiados de Neto+ viven en la **caja** (app aparte, Spring Boot, con su propia base). Antigravity solo vende el plan y emite el token de acceso (`api/routes/caja.js`). Por eso:

**En la caja (Neto+):**
- `POST /api/certificados`: valida permisos y período, calcula totales y nivel de confianza, emite código y huella, guarda y devuelve el PDF.
- `GET /api/certificados/{codigo}/verificar` (público, sin sesión): estado y totales.
- `POST /api/certificados/{id}/revocar`.
- Tablas: `certificados` (código, negocio, período, totales JSON, nivel, huella, emitido_en, vence_en, revocado_en) y `consentimientos_datos` (negocio, finalidad, versión del texto, aceptado_en, ip, revocado_en).
- PDF: generar en el servidor (OpenPDF, PDFBox o similar) con QR.

**En Antigravity:**
- `certificadoIngresos` en `FEATURE_LABELS` y en los planes Universitario y Emprendedor (cuando esté listo).
- El token que ya emite `routes/caja.js` lleva la autorización de plan: añadir si el plan incluye certificado.
- Página pública de verificación en `agency-platform-react` (`/verificar/:codigo`), que consulta a la caja.
- Texto legal actualizado y pantalla «Mis autorizaciones».

**En la app de la caja (frontend de Neto+):** tarjeta de oferta, pasos 1–5, «Mis certificados».

**Antes de empezar:** revisar el esquema real de la caja (método de pago por venta, anulaciones, edición, cierre de mes). No pude verlo desde este repositorio.

## 11. Cómo sabremos si funciona

- % de negocios que ven la oferta y **generan** su certificado (meta inicial: 30 %).
- % de los que generan que aceptan **compartir con aliados** (permiso 2).
- Ofertas recibidas, ofertas aceptadas y créditos desembolsados.
- Retención a 90 días: los que generan certificado frente a los que no.
- Cuántos certificados se **verifican** (alguien escaneó el QR): prueba de que a alguien le sirvió.
- Quejas y revocaciones (deben ser pocas; si no, algo está mal explicado).

## 12. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Cifras inventadas por el dueño | Niveles de confianza, controles de consistencia, porcentaje verificado, aviso legal. |
| Confundirlo con un certificado de contador | Llamarlo «de ventas», aviso en el PDF. |
| Prometer un crédito que no llega | Texto claro: no garantiza; no cobramos por conseguir ofertas. |
| Fuga o mal uso de datos | Compartir solo con aliados contratados, solo con permiso, solo totales; revocación y registro. |
| Aliados que cobren abusivamente | Reglas de la sección 8 en el contrato; seguimiento de quejas; sacar al que incumpla. |
| Pocos negocios con historial suficiente | Empezar con quienes llevan 30+ días; mostrarlo como meta («te faltan 12 días»). |

## 13. Orden y tamaño

| Paso | Qué | Tamaño |
|---|---|---|
| 0 | Revisar el esquema de la caja; conversar con 3–4 financieras; abogado revisa textos y modelo. | Pequeño, en paralelo |
| 1 | Certificado + verificación + autorización (permiso 1) en Universitario y Emprendedor. | Mediano |
| 2 | Permisos 2 y 3 + envío a aliados + pantalla de ofertas + comisión. | Mediano |
| 3 | Plan «Crece» y adelanto de fiados (piloto). | Grande, después de aprender del 2 |

## 14. Textos propuestos

**Tarjeta de oferta**
> **Tus ventas, en un certificado.** Demuestra cuánto vende tu negocio y, si quieres, te ayudamos a pedir financiación con aliados seguros. Gratis en tu plan.

**Aviso en el PDF**
> Este documento resume las ventas y gastos que el titular registró en Neto+. Antigravity no audita esas cifras ni reemplaza a un contador público. No constituye una garantía de crédito. Compruébalo en antigravity.co/verificar/{código}.

**Permisos (paso 4)**
> 1. Autorizo a Antigravity a usar mis ventas y gastos de Neto+ para generar mi certificado.
> 2. Autorizo a Antigravity a compartir mi certificado y esos datos con financieras y bancos aliados, solo para que me hagan ofertas de financiación.
> 3. Autorizo que esas entidades y Antigravity me contacten por WhatsApp o correo sobre esas ofertas.
> Puedes cambiar de opinión cuando quieras en Ajustes → Mis autorizaciones. No compartimos nada de tus clientes.

## 15. Decisiones que le tocan al fundador

1. ¿«Certificado de ventas» o «de ingresos»? (recomendado: de ventas).
2. ¿Cuántos certificados incluye el plan? (propuesta: ilimitados en un mismo período, uno nuevo cada mes).
3. ¿Vigencia de 30 días o más?
4. ¿Con qué financieras se habla primero?
5. ¿Quién es el abogado que revisa textos y aliados?
6. ¿Se abre a los planes del bot más adelante?
7. ¿Con qué cadena se sella (OpenTimestamps/Bitcoin gratis, o una barata como Polygon) y si se contrata firma digital de una ECD cuando la pida una financiera? (Preguntarles a las 3–4 financieras si el sello blockchain les suma o solo les importa la firma digital.)
