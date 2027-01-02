# ADR 009 · Acceso institucional persistente

**Aceptado para ensayos · M01-020 · 2 de enero de 2027.** El promotor de SicoloNet confirmó la aceptación tras revisar la [PR #40](https://github.com/z3nixcr/sicolonet/pull/40), verificar la integración en `80480d0` y autorizar el primer ensayo M01-021. El diseño se limita a pruebas en PostgreSQL desechable. Con el centro piloto quedan por acordar el aislamiento, los responsables de auditoría y la conservación de datos.

## Problema y evidencia

Una docente puede corregir las faltas de Matemáticas en A y consultar un resumen en B. Si pierde su asignación en A mientras tiene la lista abierta, el sistema debe proteger el siguiente guardado, conservar su acceso legítimo a B y poder explicar qué cambio llegó a confirmarse.

Se mantienen los contratos de [aislamiento](002-aislamiento-institucional.md), [autenticación](006-autenticacion-del-piloto.md) y [membresía](008-identidad-institucion-membresia.md). La [PR #38](https://github.com/z3nixcr/sicolonet/pull/38) probó la resolución por operación. La [PR #39](https://github.com/z3nixcr/sicolonet/pull/39) cubrió veinte combinaciones de revocación y escritura en PostgreSQL desechable. El recurso de prueba carece de las relaciones académicas de una lista real.

En la [base examinada](https://github.com/z3nixcr/sicolonet/tree/9114908e27ef77f2c9ad734ab0df3893bc0f146b) las seis tablas institucionales tienen RLS habilitada y el acceso directo de la aplicación está cerrado. El rol de acceso, la [función de resolución](../../scripts/auth-probe/institution/resolve.sql) y las tablas de ensayo solo se instalan en el contenedor temporal. Queda descartado copiar ese SQL a una migración.

## 1. Separar las credenciales

| Principal propuesto | Trabajo permitido | Límite comprobable |
|---|---|---|
| `sicolonet_app` | Better Auth y los permisos de identidad vigentes | Puede leer sesiones. Sin permiso para ejecutar la función de resolución, acceder a datos escolares o asumir el rol de acceso. |
| `sicolonet_access` | Resolver una operación con una sesión válida y usar únicamente las interfaces permitidas del recurso | Sin lectura directa de sesiones, cuentas, membresías, permisos o registro de ámbito. Sin modificación directa de recursos críticos o auditoría. |
| Propietario interno de la función de resolución | Rol sin inicio de sesión con permisos explícitos para consultar, bloquear filas y crear el ámbito | Separado del propietario de tablas y del migrador. Sin administración de roles, acceso a expedientes ni concesión a los clientes. |
| `sicolonet_migrator` | Cambios de esquema revisados en una ejecución independiente | Credencial ausente de la aplicación, las tareas ordinarias y el servicio de autenticación. |

Aprovisionar los roles fuera de las migraciones de aplicación mediante un operador autorizado. Inyectar secretos distintos por entorno desde un almacén restringido, fuera del repositorio y de las imágenes. Mantener dos clientes de ejecución con pools independientes y validar destino y rol al abrirlos. Denegar si falta una credencial, se intercambian o el principal efectivo no coincide con el previsto. Ambos carecen de propiedad de tablas, privilegios de creación en esquemas de confianza, superusuario y `BYPASSRLS`. Revisar también permisos heredados, `PUBLIC` y posibilidad de asumir otro rol. Separar el acceso de copias y mantenimiento.

**Límite de confianza.** Los dos clientes viven en el mismo proceso. La separación limita los permisos de cada conexión. Un proceso comprometido todavía podría usar ambas. Si el piloto exige aislamiento de procesos, revisar el despliegue antes de alojar datos reales.

**Rotación propuesta.** Para el piloto, preferir una breve pausa controlada por credencial. El operador detiene nuevas operaciones afectadas, espera las transacciones activas con límite, cierra el pool, cambia el secreto en PostgreSQL y actualiza su referencia privada en el entorno. Reabre el pool y comprueba el principal, una acción permitida, una denegada, el rechazo del secreto anterior en una conexión nueva y el cierre de conexiones antiguas. Si falla, mantener la función afectada cerrada y emitir otra credencial verificada. Ante exposición, cortar las conexiones afectadas y revisar el alcance del incidente. La rotación de acceso a la base y la revocación de sesiones de usuarios son procedimientos independientes.

## 2. Autorizar una sola operación

1. Validar el selector de centro. El caso de uso elige un permiso de un catálogo cerrado. Better Auth valida la sesión actual en el servidor. Ignorar como fuente de autoridad cualquier identidad, rol o permiso del cliente y rechazar entradas ambiguas.
2. Dentro de una transacción corta del cliente de acceso, la función restringida comprueba la prueba de sesión parametrizada, su vigencia, el correo verificado, el centro, la membresía activa y los permisos locales. Contrastar la identidad resuelta con la de Better Auth. Una discrepancia revierte todo.
3. Mantener bloqueadas las filas que justifican la decisión. Tras una espera, reevaluar la autorización y la caducidad antes de actuar. Si la revocación se confirmó primero, denegar. Si la operación obtuvo primero los bloqueos, la revocación espera a que termine. Aplicar el mismo criterio a la asignación específica que protege el recurso. Probar por separado su vigencia temporal.
4. La función de resolución crea en una tabla privada una sola autorización por transacción después de validar sesión, vínculo y permiso. Usar el identificador superior `xid8` como clave única y vincularlo al principal de conexión, actor, centro, membresía y operación. Conservar solo las referencias necesarias. El adaptador fija el selector local de centro tras validar la respuesta tipada. Debe coincidir con ese registro. Una segunda apertura, incluso para otro centro, aborta el caso de uso. El adaptador controla la transacción completa y rechaza el uso de puntos de guardado para volver a abrir el ámbito. La unicidad por sí sola no detecta una inserción ya revertida.
5. Comprobar el recurso con el mismo cliente transaccional. Entregar al llamador un resultado mínimo tras confirmar. Una denegación devuelve la respuesta uniforme de M01-001. Distinguir internamente el fallo técnico sin exponer detalles. Si el resultado de una confirmación es incierto, conciliar por identificador de operación antes de reintentar.

**Duración.** La política consulta una función restringida que devuelve un booleano. Denegar si falta el registro de la transacción actual, es inválido o el principal, centro u operación difieren. Un valor de configuración local por sí solo nunca habilita acceso. La reversión descarta el registro. Tras confirmar, la fila ya no concede acceso a otra transacción, incluso en la misma conexión. Desechar el cliente transaccional y los resultados de autorización al terminar. Cada petición o tarea posterior resuelve de nuevo su autoridad.

**Eliminación.** Mantener el registro de ámbito fuera del alcance directo de los clientes. Ensayar una limpieza por lotes desde una conexión de mantenimiento independiente, limitada a filas ya confirmadas y visibles. Impedir su invocación desde los roles de ejecución. Excluir los registros de ámbito de la restauración lógica y exigir una tabla vacía antes de habilitar tráfico en una copia recuperada. Mantener separados estos registros y el historial de auditoría. Medir el coste de escribir incluso al leer, la antigüedad de filas pendientes, el espacio y la latencia. Fijar límites operativos y alertas con esas medidas antes de decidir el despliegue.

## 3. Proteger cada recurso

El módulo propietario exige permiso, vínculo vigente y correspondencia de centro en sus claves y consultas. RLS filtra las filas existentes y comprueba los valores nuevos. Conceder solo las columnas y acciones necesarias. Revisar el efecto combinado de políticas. Una consulta de identificación inicial nunca devuelve datos escolares.

| Operación futura | Regla adicional | Caso que debe denegarse |
|---|---|---|
| M06 · Corregir asistencia | Asignación docente vigente de M05 para la materia y el grupo de la clase, matrícula aplicable y versión actual | Docente de Matemáticas que intenta modificar Lengua en su propio grupo |
| M04 · Consulta familiar | Relación vigente con el estudiante y campos permitidos por finalidad | Familiar con vínculo vencido que conserva un enlace anterior |
| M15 · Resumen o exportación | Filtrar antes de contar y volver a autorizar al entregar el archivo | Un total, una caché o una descarga que incluya filas de otro centro |
| Soporte SaaS | Concesión específica, temporal, limitada y auditada | Administrador de plataforma con privilegio global y sin concesión escolar |

Para una escritura crítica, proponer una función específica con autoridad limitada, sujeta a RLS, que compruebe el ámbito, el vínculo y la versión e inserte el evento de auditoría junto con el cambio. Su propietario interno carece de propiedad sobre las tablas escolares y de privilegios para eludir RLS. La aplicación solo puede invocar la operación autorizada. Evitar una función genérica que acepte nombres de tablas, expresiones o destinos arbitrarios.

## 4. Conservar la evidencia necesaria

Cada cambio crítico confirmado deja un evento con identificador de operación independiente de la sesión, instante UTC, actor y membresía resueltos, centro, acción, referencia mínima del recurso, resultado y, cuando corresponda, versión y motivo codificado. Derivar el actor del ámbito protegido. Si falla la auditoría, revertir el cambio. Una reversión nunca deja un evento de éxito. Evitar duplicados al conciliar un reintento.

Registrar denegaciones y fallos técnicos por un canal separado con categoría, instante e identificador de correlación, sin tratar un selector rechazado como centro verificado. Excluir credenciales, tokens, cabeceras, parámetros SQL, enlaces, correos y expedientes de las trazas. Revisar también el adaptador, PostgreSQL y los sistemas de observabilidad.

Restringir la consulta del historial por centro y permiso específico. Auditar su consulta y exportación. Impedir edición o borrado por los roles de ejecución. Antes del piloto, acordar por finalidad quién consulta, durante cuánto tiempo, cómo se elimina y cómo se verifica esa eliminación en las copias. El historial de eventos y los registros técnicos requieren criterios de conservación independientes.

## Alternativas y condiciones de revisión

| Alternativa | Ventaja | Criterio de decisión |
|---|---|---|
| Una credencial para autenticación y datos escolares | Menos conexiones | Reuniría lectura de sesiones y ejecución de la función de resolución. Se descarta para el piloto. |
| Confiar solo en el centro fijado en la conexión | Menor coste de escritura | Un selector manipulable carece de prueba de identidad. Se descarta. |
| Encapsular toda lectura y escritura en funciones por recurso, sin registro de ámbito | Evita guardar una fila por lectura | Aumenta el SQL específico y cambia la composición con Prisma. Comparar si el coste del registro supera los objetivos del piloto. |
| Dos credenciales alternas para rotación sin pausa | Mantiene el servicio disponible | Requiere comprobar privilegios equivalentes, retirar conexiones y limitar la coexistencia. Evaluar si la pausa resulta inaceptable. |

## Revisión y evidencia pendiente

La [matriz de ensayos](../DATABASE.md#pruebas-propuestas-para-m01-020) define resultados observables. Si una credencial permite asumir el otro rol, falta trazabilidad, se conserva acceso tras cambiar de transacción o la limpieza interfiere con operaciones activas, detener el avance y revisar esta propuesta. La verificación de M01-019 sigue siendo la referencia para concurrencia.

El [primer ensayo](../DATABASE.md#credenciales-y-privilegios-de-m01-021) cubre P1 y P2. El resto de la matriz, las políticas de recursos reales, la recuperación selectiva y la revisión del centro piloto siguen pendientes. Cada implementación, publicación y actuación sobre la base persistente requiere autorización independiente.

## Referencias técnicas

- PostgreSQL 17 · [Identificadores de transacción](https://www.postgresql.org/docs/17/functions-info.html) y [aislamiento](https://www.postgresql.org/docs/17/transaction-iso.html).
- PostgreSQL 17 · [Seguridad por filas](https://www.postgresql.org/docs/17/ddl-rowsecurity.html), [políticas](https://www.postgresql.org/docs/17/sql-createpolicy.html) y [funciones con derechos del propietario](https://www.postgresql.org/docs/17/sql-createfunction.html).
- OWASP · [Gestión de secretos](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html) y [registros de aplicación](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).
