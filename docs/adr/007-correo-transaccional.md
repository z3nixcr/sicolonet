# ADR 007 · Correo transaccional del piloto

**Decisión del 15 de diciembre de 2026.** El responsable de SicoloNet aprobó la estrategia de M01-009 con un presupuesto inicial de **0 USD de gasto adicional en correo**. La selección del canal real y su activación quedan pendientes.

## Contexto y alcance

El personal del piloto necesita verificar su correo individual y recuperar su contraseña. SicoloNet aún carece de dominio propio. El [ADR 006](006-autenticacion-del-piloto.md) mantiene cerrado el registro público y separa identidad y membresía. Las invitaciones requieren un flujo posterior con emisor autorizado, centro y rol definidos.

El servidor recibe una función [`SendAuthMail`](../../src/lib/auth/server.ts) para verificación (`verify`) y recuperación (`reset`). Se conserva este contrato para que el transporte pueda cambiar sin modificar las reglas de autenticación.

## Decisión por entorno

| Entorno | Canal | Qué permite comprobar |
|---|---|---|
| Pruebas automatizadas | [Buzón en memoria](../../scripts/auth-probe/probe-auth.ts.in) existente, con datos sintéticos y sin red de correo | Flujos de identidad, sesiones y recuperación reproducibles en CI |
| Desarrollo local | [Mailpit local opcional](../../compose.mailpit.yaml) en Docker desde M01-010 | Inspección de mensajes HTML y texto plano, destinatario y enlaces de prueba |
| Piloto con personal real | Canal pendiente de validación y aprobación | Entrega a buzones individuales, recuperación y gestión de incidencias |

Mailpit publica los puertos en la interfaz local y usa almacenamiento efímero. El [ensayo de infraestructura](../../scripts/mailpit/check.mjs) comprueba su configuración sin reenvío ni retransmisión externa. Si falta o falla el transporte seleccionado, la entrega debe fallar de forma controlada. Queda prohibido cambiar automáticamente de entorno o dirigir correo real a un buzón de pruebas.

Las [plantillas en español](../../src/lib/auth/mail.ts) de M01-011 generan texto plano y HTML con una marca tipográfica provisional. Cada formato contiene una sola acción. Se conserva el enlace generado por Better Auth, con el escape necesario en HTML. Antes de renderizar se comprueban el origen configurado, la ruta de la acción y el destino de retorno. Al actualizar Better Auth, repetir las [pruebas](../../scripts/auth-probe/mail.test.mjs) y el ensayo con los enlaces de la versión instalada.

El enlace contiene información sensible. Se excluyen los datos académicos, los recursos externos de seguimiento y el token como campo adicional del mensaje. Evitar registrar el resultado renderizado. La validación del enlace en la plantilla comprueba su estructura. Better Auth sigue siendo responsable de comprobar la validez del token y su caducidad.

### Transporte local de M01-012

El [adaptador de Mailpit](../../src/lib/auth/mailpit.ts) se pasa explícitamente a `createAuth` como `SendAuthMail`. Reutiliza curl y las plantillas de M01-011. Envía las dos partes MIME por la entrada estándar del proceso, limita el destino SMTP a la interfaz local y descarta las respuestas del proceso. Solo admite direcciones sintéticas de `example.test` en desarrollo o pruebas. Ante un fallo devuelve un error genérico sin reintentar.

El [ensayo SMTP](../../scripts/mailpit/auth.mjs) usa enlaces ficticios y comprueba ambos mensajes en la API de Mailpit. El ensayo de Better Auth sigue usando el buzón en memoria y enlaces generados por la biblioteca. La entrega externa y la apertura de rutas siguen pendientes de autorización.

### Ensayo de recuperación de M01-013

La [prueba en memoria](../../scripts/auth-probe/recovery.mjs) devuelve siempre el mismo acuse simulado (202) para solicitudes sintéticas válidas. Aplaza la consulta de la cuenta y la entrega hasta el siguiente turno del bucle de eventos. El ensayo comprueba por separado la respuesta interna de Better Auth (200), la vigencia de la sesión y la caducidad registrada en PostgreSQL temporal. No cambia el comportamiento de `createAuth`.

Los siguientes valores son parámetros del ensayo, pendientes de calibración para el piloto.

- En una ventana móvil de 15 minutos, admitir hasta tres trabajos por dirección normalizada y diez solicitudes por origen sintético. Contar duplicados en el límite del origen. Agrupar solicitudes de la misma dirección durante 60 segundos y mientras el trabajo siga pendiente.
- Mantener como máximo 16 trabajos simultáneos y 256 claves por contador. Los límites solo se aplican a la solicitud de recuperación. No suspender la cuenta.
- Descartar trabajos antes de iniciar un intento si han pasado 30 segundos desde la solicitud o si el enlace ya ha vencido. El transporte conserva su propio tiempo máximo. Solo la confirmación explícita de que el mensaje no se envió permite un segundo intento tras 250 ms, con el mismo mensaje. Una excepción de curl deja el resultado incierto y detiene los intentos.
- Registrar únicamente identificador aleatorio de la operación, resultado y duración. Los registros del ensayo carecen de direcciones, tokens, enlaces y errores del proveedor.

Las [pruebas](../../scripts/auth-probe/recovery.test.mjs) alternan el orden de 21 pares por condición. Las medianas de admisión deben quedar por debajo de 25 ms y su diferencia por debajo de 5 ms. Son umbrales de regresión para detectar esperas accidentales. La comprobación principal exige que ambas solicitudes reciban respuesta antes de consultar cuentas. Antes de abrir rutas se requiere validar el origen, los límites entre procesos, la persistencia de los trabajos y la distribución de los tiempos HTTP reales.

## Alternativas para el envío real

| Alternativa | Condición para considerarla |
|---|---|
| Canal institucional existente o subdominio cedido por el centro | Obtener autorización, verificar remitente y control del canal, y acordar quién gestiona incidencias y la retirada del acceso. Un subdominio por sí solo no envía correo. |
| Brevo | Comprobar activación, remitente visible, cuotas y tratamiento de datos. El plan gratuito indica 300 envíos diarios y puede encolar mensajes al agotarlos. La sustitución temporal del dominio del remitente no garantiza la entrega. |
| Resend | Reconsiderar al disponer de un dominio autorizado verificable. El dominio de pruebas limita el envío a la dirección de la propia cuenta. |

Estas condiciones se consultaron el 15 de diciembre de 2026. Se revisarán al seleccionar el canal. Ningún proveedor queda contratado. Si las opciones gratuitas incumplen los criterios, se mantiene la prueba con identidades sintéticas y se presenta el coste al responsable antes de asumirlo.

## Condiciones para incorporar al personal

1. El responsable del piloto y el centro revisan remitente, volumen previsto en el día de mayor demanda, margen para recuperaciones, cuotas y posibles cobros. Cualquier gasto requiere aprobación previa.
2. Se revisan acceso a mensajes y enlaces, retención, ubicación, eliminación, seguimiento de clics y tratamiento de incidencias. Los enlaces apuntan al origen HTTPS autorizado y se conservan sin reescritura.
3. Tras autorizar una prueba externa, se verifica con buzones controlados la recepción, la vigencia y el uso único de los enlaces, así como el comportamiento ante demora, rechazo, cuota agotada y caída del canal. Se comprueba que la recuperación revoca las sesiones y que el fallo de entrega no concede acceso.
4. Se demuestra el cumplimiento de los [controles de correo](../SECURITY.md#correo-de-autenticación) y se documentan resultados sin datos sensibles. El responsable aprueba por separado la activación. Hasta entonces las rutas públicas siguen cerradas.

## Evidencia y consecuencias

La [PR #23](https://github.com/z3nixcr/sicolonet/pull/23) integró la configuración del servidor y el ensayo en memoria. Los [14 escenarios](../../scripts/auth-probe/check.mjs) cubren autenticación, sesiones y recuperación. La entrega a un buzón externo, la latencia y el comportamiento en navegador requieren pruebas propias. El [backlog](../PRODUCT_BACKLOG.md) separa M01-010 a M01-013 de esta decisión documental.

## Fuentes

- Mailpit · [Docker](https://mailpit.axllent.org/docs/install/docker/) y [opciones de reenvío y almacenamiento](https://mailpit.axllent.org/docs/configuration/runtime-options/).
- Brevo · [límites del plan gratuito](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) y [dominio del remitente](https://help.brevo.com/hc/en-us/articles/16045394674066-Troubleshooting-Domain-authentication).
- Resend · [restricciones del dominio de prueba](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).
- OWASP · [recuperación de contraseñas](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
