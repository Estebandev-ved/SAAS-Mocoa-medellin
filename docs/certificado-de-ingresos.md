# Ficha de producto: Certificado de ingresos (certificado de ventas de Neto+)

Estado: **idea aprobada por el fundador (20 dic 2026), sin construir.** Este documento es la ficha para construirlo y para conversar con financieras.
Seguridad contra alteración de las ventas (no solo del PDF): **sección 16**, agregada el 20 dic 2026.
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
- Los controles exactos, el libro que no se edita y cómo se muestra el respaldo de cada cifra están en la **sección 16**.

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
- **Ojo:** estas tres capas protegen el **documento**, no los **datos de origen**. Alguien puede meter ventas falsas y obtener un documento perfectamente firmado. Eso se ataca en la **sección 16**.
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
| Cifras inventadas por el dueño | Niveles de confianza, controles de consistencia, porcentaje verificado, aviso legal. Detalle y límites en la sección 16 (libro que no se edita, sello diario, procedencia de cada peso, declaración de veracidad). |
| Alguien (de afuera o nosotros) reescribe el libro o roba la llave de firma | Libro de solo agregar, sello diario fuera de nuestra base, llave en KMS, registro público de certificados (16.2, D1, D2, D9). |
| Cuentas creadas solo para sacar un certificado | Identidad validada, antigüedad y primera venta a la vista, vínculo entre cuentas de una misma persona (D7). |
| Confundirlo con un certificado de contador | Llamarlo «de ventas», aviso en el PDF. |
| Prometer un crédito que no llega | Texto claro: no garantiza; no cobramos por conseguir ofertas. |
| Fuga o mal uso de datos | Compartir solo con aliados contratados, solo con permiso, solo totales; revocación y registro. |
| Aliados que cobren abusivamente | Reglas de la sección 8 en el contrato; seguimiento de quejas; sacar al que incumpla. |
| Pocos negocios con historial suficiente | Empezar con quienes llevan 30+ días; mostrarlo como meta («te faltan 12 días»). |

## 13. Orden y tamaño

| Paso | Qué | Tamaño |
|---|---|---|
| 0 | Revisar el esquema de la caja; conversar con 3–4 financieras; abogado revisa textos y modelo. | Pequeño, en paralelo |
| 1 | Certificado + verificación + autorización (permiso 1) en Universitario y Emprendedor. **Incluye la fase 1 de seguridad (16.5): el libro de solo agregar es lo que más pesa y va en la caja.** | Mediano–grande |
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
8. Las decisiones de seguridad de la sección 16.7.

---

## 16. Que no se pueda alterar: seguridad del certificado

> Agregado el 20 dic 2026 a pedido del fundador: el certificado se le va a presentar a entidades, y algunos dueños podrían alterar las ventas desde el software. **Diseño, nada construido.** Lo que dice de la caja (Spring Boot) está sin verificar: ver 16.6.

### 16.1 El problema real, sin rodeos

La firma y el sello de la sección 7 protegen **el documento**. Pero el que hace trampa no necesita tocar el PDF: le basta con **meter datos falsos antes de que lo emitamos**. Y ahí la firma no ayuda: firmaríamos una mentira muy bien firmada.

| # | Trampa | Quién | ¿La sección 7 la frena? |
|---|---|---|---|
| A | Cambiar una cifra del PDF | Dueño o un tercero | **Sí** |
| B | Alterar los datos de origen: inventar ventas, editar o borrar ventas viejas, anotar ventas atrasadas, esconder anulaciones | Dueño o su empleado | **No** |
| C | Alterar la base de datos o la llave de firma | Un intruso, o nosotros mismos | **No** |
| D | Fabricar cuentas «para el crédito»: negocio nuevo con ventas altas desde el día 1, o varias cuentas de la misma persona | Cualquiera | **No** |

**Lo que sí podemos lograr:**
1. Lo que se registra **no se puede cambiar sin dejar huella** (ni el dueño ni nosotros).
2. El que lee el certificado **ve de dónde sale cada peso** (efectivo anotado por el dueño, pago digital comprobado, factura electrónica).
3. Hay **respaldos que el dueño no controla** (pasarelas de pago, bancos, DIAN).
4. **Mentir cuesta**: tiempo (hay que sostener la mentira meses), riesgo legal y perder la cuenta.

**Lo que no podemos lograr:** probar que una venta **en efectivo** ocurrió. Nadie puede, tampoco un contador: certifica lo que le muestran. Por eso el certificado nunca dice «ventas verificadas», dice **qué respaldo tiene cada parte**.

### 16.2 Las 9 defensas

| # | Defensa | Frena | Fase |
|---|---|---|---|
| D1 | Libro de movimientos que no se edita (cadena de huellas) | B, C | 1 |
| D2 | Sello diario del libro (fuera de nuestra base) + copia al dueño | B, C | 2 |
| D3 | Cierre de mes | B | 1 |
| D4 | Procedencia: cada peso con su origen | B | 1 |
| D5 | Respaldos que el dueño no controla (conciliación) | B | 2–3 |
| D6 | Controles de consistencia y observaciones | B, D | 1–2 |
| D7 | Identidad del titular y de las cuentas | D | 1–3 |
| D8 | Entrega directa, verificación contra clones y declaración de veracidad | A, B | 1–2 |
| D9 | Nuestro lado: llaves, auditoría y registro público | C | 1–2 |

#### D1 · Libro de movimientos que no se edita

Hoy una venta se puede modificar o borrar (en el lado de Antigravity, `ventasMostrador.js` ya hace `UPDATE ... estado = 'anulada'`; **de la caja no sé**). Para el certificado, ventas, gastos y anulaciones deben vivir en un **libro de solo agregar**:

- **Nada se actualiza ni se borra.** Corregir una venta crea un movimiento nuevo de tipo `correccion` o `anulacion` que apunta al original. El original sigue ahí.
- **Cada movimiento lleva una huella encadenada**: `hash = SHA-256(campos del movimiento + hash del movimiento anterior del mismo negocio)`. Si alguien toca el movimiento 400, todos los siguientes dejan de cuadrar.
- **La hora de registro la pone el servidor**, nunca el celular ni el navegador. La fecha en que la venta ocurrió la dice el dueño, y se guarda aparte; la diferencia entre las dos es una señal (D6).
- Se guarda **quién** lo registró (dueño o trabajador), **desde qué dispositivo** y **por qué canal** (a mano, pasarela, importado de Excel, sincronizado desde modo sin conexión).
- A nivel de base de datos: el usuario con el que corre la aplicación **solo tiene permiso de INSERT y SELECT** sobre esa tabla, y un disparador rechaza cualquier UPDATE o DELETE. Así ni un error de programación ni un intruso con las credenciales de la app puede reescribir.
- Un proceso nocturno **recalcula la cadena**; si no cuadra, salta una alarma y ese negocio no puede emitir certificados hasta revisarse.

Boceto (sin verificar contra la caja; el motor de base de datos puede variar):

```
libro_movimientos
  id, negocio_id
  tipo            venta | gasto | anulacion | correccion
  ref_id          movimiento al que corrige o anula (vacío si es nuevo)
  fecha_hecho     cuándo ocurrió (lo dice el titular)
  creado_en       cuándo se registró (lo pone el servidor)
  monto, metodo_pago, origen    manual | pasarela | importado | sincronizado
  registrado_por, dispositivo
  hash_anterior, hash
```

**Límite honesto:** quien pueda escribir en la base podría recalcular **toda** la cadena. Por eso existe D2.

#### D2 · Sello diario del libro, fuera de nuestra base

Cada noche se calcula **una sola huella de todos los libros** (la raíz de un árbol de huellas con la última huella de cada negocio) y se **sella con fecha en una cadena pública** (OpenTimestamps, gratis; es la misma herramienta de la sección 7). Además, **cada semana el dueño recibe por correo la huella de su libro**: una copia que está fuera de nuestro control.

Con eso, para reescribir el pasado habría que romper un sello **ya publicado**. Y le quita al fraude más común su gracia: **«fabricar seis meses de historial en una semana»**. El certificado dirá desde qué fecha el historial está sellado, y cualquier venta anotada con fecha anterior al sello aparece como **registrada con retraso**.

Qué prueba: que ese historial **existía así en esa fecha**. Qué no prueba: que lo anotado fuera cierto cuando se anotó (sección 7: nunca «verificado con blockchain»).

Choque con la ley de datos: el derecho a pedir que se borre. En la cadena solo van **huellas, sin datos personales ni del negocio**; si el dueño pide eliminar su cuenta, se borran sus movimientos y las huellas sueltas quedan sin significado. **Abogado: confirmar.**

#### D3 · Cierre de mes

El día 5 del mes siguiente el mes **se cierra** y su huella queda sellada (D2). Después de eso todavía se puede corregir (la gente se equivoca), pero la corrección queda marcada como **posterior al cierre** y el certificado muestra cuántas hubo. Pocas = normal. Muchas, o grandes y a favor del dueño = observación.

#### D4 · Procedencia: cada peso con su origen

En vez de un solo total «confiable», el certificado muestra de dónde viene el dinero. Ejemplo:

| Origen de las ventas | Parte |
|---|---|
| Pago digital comprobado (pasarela) | 30 % |
| Con factura electrónica (si aplica) | 8 % |
| Efectivo anotado por el titular | 62 % |

Reglas: **no se suman en una cifra «verificada»**; el lector decide cuánto pesa cada fila. Es lo más honesto y lo que mejor se defiende ante una financiera.

#### D5 · Respaldos que el dueño no controla

De más fuerte a más débil (la fuerza depende de quién crea el dato):

| Respaldo | Fuerza | Cómo | Estado |
|---|---|---|---|
| Venta que **nace de un aviso de la pasarela** (Efipay u otra), firmado por ellos | Fuerte | El dueño no la teclea: el webhook la crea | Efipay ya manda avisos; falta crear la venta de la caja desde ahí |
| Factura electrónica | Fuerte | Cada factura tiene un CUFE que la DIAN permite consultar | Por verificar con la DIAN si hay forma automática; muchos informales no facturan |
| Conexión de solo lectura al banco (finanzas abiertas) | Fuerte | El banco entrega movimientos con permiso del dueño | Marco legal en implementación en Colombia: **por verificar** estado y cobertura |
| Compras e inventario coherentes con las ventas | Media | Vender 1.000 y haber comprado 100 de insumos no cuadra | La caja debe tener compras y costos: ver 16.6 |
| Extracto o reporte de banco/billetera subido por el dueño | **Débil** | Un PDF también se edita | Solo útil si se lee un archivo que el banco entrega directo, no una foto |
| Muestreo con clientes finales: la financiera pide confirmar 3 ventas al azar | Media | El dueño pide al cliente que confirme | Opcional, fase 3, cuidando que el certificado no revele clientes |

#### D6 · Controles de consistencia y observaciones

El sistema revisa estas señales (los umbrales se **calibran con datos reales**, no se inventan hoy):

1. **Constancia:** días con ventas frente a los días que el negocio abre.
2. **Retraso de registro:** % de movimientos anotados más de 48 h después de ocurrir.
3. **Correcciones y anulaciones:** % del total, y cuántas después del cierre.
4. **Ráfagas:** muchas ventas en pocos minutos; ventas a horas imposibles para ese tipo de negocio.
5. **Maquillaje previo:** subida brusca de ventas en las 4–6 semanas antes de pedir el certificado frente a los meses anteriores.
6. **Montos sospechosos:** exceso de montos redondos; precios que no existen en el catálogo; ventas sin producto.
7. **Coherencia con compras e inventario.**
8. **Repeticiones** mecánicas (mismo monto exacto una y otra vez).
9. **Dispositivos y trabajadores:** cambios bruscos de quién registra o desde dónde.

Cómo se muestran:
- Resultado en **nivel** (sección 6) y, si hay algo, una **observación en palabras**: «El 12 % de las ventas se anotó con más de 2 días de retraso».
- **Sin puntaje numérico** ni la palabra «score» (Ley 1266, ver sección 9).
- Cuidado con los falsos positivos: un negocio de temporada (diciembre) no es un tramposo. El dueño puede **agregar una nota** que sale junto a la observación, y las comparaciones usan su propio historial, no un promedio ajeno.
- Al dueño se le avisa **antes de generar**: «Esto aparecerá en tu certificado».

#### D7 · Identidad del titular y de las cuentas

- **Validar la identidad** antes del primer certificado: cédula y prueba de vida (selfie) con un proveedor de validación de identidad (por cotizar). Sin esto, cualquiera emite un certificado a nombre de otro.
- **Una persona, una identidad:** puede tener varios negocios, pero quedan **vinculados y visibles**, y se detectan cuentas repetidas (misma cédula, mismo dispositivo).
- **Antigüedad a la vista:** el certificado imprime la fecha de creación de la cuenta y de la **primera venta**. Una cuenta nueva con ventas altas desde el día 1 es observación.
- **Quién puede qué:** solo el **titular** (con segundo factor) emite certificados, cierra o corrige meses. Los trabajadores con PIN solo registran. Cada emisión **avisa al titular** por correo y WhatsApp.
- Solo mayores de 18 (sección 9).

#### D8 · Entrega directa, verificación contra clones y declaración de veracidad

- **Entrega directa:** si el dueño aceptó el permiso 2, la financiera recibe el certificado por **un enlace de solo lectura enviado por nosotros**. El PDF nunca pasa por manos del dueño. Él igual puede descargar el suyo para mostrarlo.
- **Verificación en la página pública:** muestra los **mismos números** que el PDF y permite **arrastrar el PDF**; el navegador calcula la huella y la compara **sin subir el archivo**. Para aliados, una **API con llave**.
- **Contra páginas clonadas** (alguien arma una copia de `/verificar` que siempre dice «válido»): dominio único, HTTPS forzado, y una hoja «Cómo verificar en 3 pasos» que dice **escribir la dirección a mano, no seguir el enlace**.
- **Firma dentro del PDF (PAdES):** con certificado propio, Adobe mostrará «firma no confiable». Se hace igual, pero **no se vende como «firma digital con validez legal»** hasta contratar una ECD acreditada por ONAC (sección 7, capa 3).
- **El aspecto del PDF no es seguridad:** marcas de agua y microtextos no frenan a nadie decidido. Lo que vale es la verificación en línea.
- **Declaración de veracidad** al generar: casilla separada, con código por WhatsApp o correo, que dice: *«Declaro que las cifras son las que registré de buena fe, y entiendo que alterarlas puede constituir delito y causar la revocación del certificado y el cierre de mi cuenta.»* Se guarda con fecha, IP y versión del texto. En los términos: si se comprueba alteración, **se revoca, se cierra la cuenta y se avisa a los aliados que lo recibieron**. Este es el disuasivo con más dientes. **Abogado: confirmar el texto y qué tipo penal aplica** (la falsedad en documento privado, art. 289 del Código Penal, es la referencia a revisar).

#### D9 · Nuestro lado: que nosotros tampoco podamos (ni nos hackeen)

- **Llave de firma en un servicio de llaves gestionado (KMS)**, no en variables sueltas ni en el repositorio. Recordatorio: el repositorio es público y ya tuvo una fuga de respaldo (ver `DAILY_LOG.md`, 20 dic). **Verificar** qué curva soporta el KMS elegido: si no soporta Ed25519, se usa ECDSA P-256, que todos soportan.
- **Llave pública publicada** en nuestro dominio, con un `key_id` dentro de cada firma y fecha de rotación.
- **Servicio de firma aparte** de la aplicación: solo firma a partir de un libro cuya cadena acaba de verificarse.
- **Registro público de certificados** (códigos, huellas y estado, sin datos del negocio), sellado junto con D2. Así no se puede emitir un certificado «retroactivo» ni esconder una revocación.
- **Nadie edita el libro a mano, ni soporte.** Un arreglo pedido por el cliente se hace como corrección con motivo.
- 2FA obligatorio en cuentas de administrador, acceso a producción con registro, respaldos cifrados y fuera del repositorio.
- **Si se compromete una llave:** se revoca todo lo firmado con ese `key_id` desde la fecha del incidente y se avisa.

### 16.3 Qué cambia en el certificado

Un bloque nuevo, «**Respaldo de las cifras**», que reemplaza el nivel único como lo importante:

- Historial sellado desde: *fecha*.
- Movimientos registrados el mismo día: *94 %*.
- Correcciones posteriores al cierre: *0,2 %*.
- Origen de las ventas: tabla de D4.
- Identidad del titular validada: *sí / no*.
- Observaciones (si las hay) y nota del titular.

Los niveles de la sección 6 se **calculan con estos datos**: «Declarado» (todo anotado por el titular), «Consistente» (cadena íntegra y sellada, 3+ meses, sin observaciones graves) y «Con pagos verificados» (según el % comprobado; **el mínimo lo definimos con las financieras**).

### 16.4 Lo que decimos y lo que NO decimos

- **No decir:** «a prueba de fraude», «ventas verificadas», «inalterable» (para las cifras), «garantizado».
- **Sí decir:** «el documento no se puede cambiar sin que se note», «historial sellado con fecha comprobable», «cada cifra muestra de dónde viene».
- **Límite que debe quedar claro internamente:** un dueño decidido que anote ventas falsas **todos los días, durante 6 meses, desde hoy**, puede pasar los controles y llegar a «Consistente». Se verá en la tabla de origen (100 % efectivo anotado, sin respaldo) y el tiempo que tuvo que sostener la mentira es costo real. Por eso **el certificado es una pieza de la decisión de crédito, no la decisión**. Las financieras lo saben y piden más (extractos, RUT, visitas).
- La tarjeta «Beta» de la portada ya promete poco; **no ampliar esa promesa** hasta que D1, D3 y D4 existan.

### 16.5 Orden de construcción

| Fase | Qué entra | Tamaño |
|---|---|---|
| **1 · Para poder lanzar sin vergüenza** | D1 (libro de solo agregar y hora del servidor), D3 (cierre), D4 (procedencia), controles 1–3 y 5 de D6, identidad básica (cédula + código por WhatsApp/correo) y avisos al titular, firma con KMS, verificación pública con comparación del PDF, entrega directa, declaración de veracidad | Mediano–grande (lo grande es D1 en la caja) |
| **2 · Credibilidad** | D2 (sello diario + registro público), ventas que nacen de la pasarela, PAdES, controles 4 y 6–9 | Mediano |
| **3 · Nivel banco** | ECD acreditada, factura electrónica (DIAN), finanzas abiertas, prueba de vida con proveedor, muestreo con clientes | Grande, solo si las financieras lo piden |

### 16.6 Qué hay que revisar en la caja antes de construir

Sigue sin poderse ver desde este repositorio. Preguntas concretas:

1. ¿Hoy **editar o borrar una venta sobrescribe** el registro? (Si sí, D1 cambia hábitos: «editar» pasa a «corregir» y deja rastro.)
2. ¿Guarda el **método de pago** por venta, **quién** la anotó y desde **qué dispositivo**?
3. ¿Se puede **importar ventas** desde Excel? (Debe quedar como origen `importado`, con peso bajo.)
4. ¿Funciona **sin conexión**? La hora del celular se puede mover: hay que registrar la hora del servidor al sincronizar y contar la diferencia como retraso.
5. ¿Qué motor de base de datos usa y puede **quitarle UPDATE/DELETE** al usuario de la aplicación?
6. ¿Guarda **compras e inventario**, para el control de coherencia?
7. ¿Un trabajador con PIN puede editar o cerrar meses hoy?

### 16.7 Decisiones nuevas para el fundador

1. **¿Validar identidad con selfie desde el primer certificado?** Recomendado: sí (cotizar proveedor).
2. **¿La entrega directa a la financiera es el único canal para «compartir»** (el PDF queda para uso personal del dueño)? Recomendado: sí.
3. **¿Qué % de pago digital comprobado hace falta para «Con pagos verificados»?** Preguntárselo a las 3–4 financieras.
4. **¿Se acepta que «editar venta» pase a ser «corregir»?** Es la decisión más sensible para el uso diario; hay que probarlo con dueños reales.
5. **¿Se le dice al dueño en pantalla que sus registros quedan sellados y no se borran?** Recomendado: sí, es transparencia y disuasión, y debe ir en la política de datos.
6. **¿Hasta dónde llega el cierre de cuenta por alteración?** Redactarlo con el abogado antes de poner el texto de D8 en producción.
