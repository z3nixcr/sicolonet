# Diseño lógico inicial
El [ADR 008](adr/008-identidad-institucion-membresia.md) aprueba el contrato lógico de identidad y membresía. El [esquema actual](../prisma/schema.prisma) contiene cuatro modelos de autenticación y seis de acceso institucional. El resto de las entidades escolares siguen en diseño. En una relación entre dos registros institucionales, ambos extremos deben compartir `tenantId`. Las referencias a la cuenta global usan `userId`.

| Dominio | Entidades y cardinalidad principal | Regla |
|---|---|---|
| Plataforma | User 1:N Membership N:1 Tenant. User puede tener sesiones e invitaciones según el proveedor | Única membresía por (tenant_id, user_id). Suspenderla interrumpe el acceso a ese centro |
| Autorización | Membership N:M TenantRole vía MembershipRole. TenantRole N:M Permission vía RolePermission. PlatformGrant referencia a User | Varios roles institucionales por membresía. Privilegios SaaS separados |
| Institución | Tenant 1:N Campus, AcademicYear y EducationLevel. AcademicYear 1:N Period | Periodos dentro del año. Política de solapamiento según el tipo. Zona horaria y región por centro |
| Personas | Person tiene, según funciones, StudentProfile, GuardianProfile o TeacherProfile. GuardianLink une estudiante y tutor N:M | Person por centro. Un vínculo opcional Person–Membership permite acceso personal. Vigencia y alcance del vínculo familiar son explícitos |
| Admisión y matrícula | Application → Person y AcademicYear. Enrollment → StudentProfile, AcademicYear, programa y curso. Solicitud origen opcional | Formalizar la misma solicitud una sola vez. Conservar fechas de ingreso, baja y corrección |
| Docencia | ClassGroup → Campus, AcademicYear, curso y turno ofrecido. GroupPlacement → Enrollment y ClassGroup. TeachingAssignment → TeacherProfile, Subject y ClassGroup | Vigencia por intervalo. Comprobar mismo año en colocaciones. Cada sección identifica su letra, turno y cupo dentro de la oferta del curso y año. Una colocación activa en el turno elegido. Un traslado cierra la anterior y conserva la historia |
| Asistencia | AttendanceSession → TeachingAssignment. AttendanceMark → AttendanceSession y GroupPlacement | Una sesión por clase impartida, identificada por la asignación y la ocurrencia de la clase (fecha y franja o inicio). Una marca por sesión y colocación. La fecha debe caer durante la vigencia de la matrícula, colocación y asignación docente |
| Trazabilidad | AuditEvent → Tenant y actor. Conservar operación, referencia de recurso, fecha, resultado y correlación | Acceso restringido. Escritura transaccional en cambios críticos. Minimizar datos personales |

## Vinculación institucional y autorización

La pareja `(tenantId, userId)` es única. La membresía conserva su identificador al recibir una nueva concesión. Las invitaciones pendientes se gestionan por separado. El historial de cambios de estado y de roles se conserva en la auditoría.

| Campo lógico de Membership | Finalidad |
|---|---|
| `id` | Identificador estable de la membresía |
| `tenantId`, `userId` | Centro y cuenta global a los que pertenece |
| `status` | `ACTIVE` permite evaluar permisos, `SUSPENDED` interrumpe el acceso y `REVOKED` requiere nueva concesión explícita |
| `createdAt`, `updatedAt` | Creación y última modificación |
| `suspendedAt`, `revokedAt` | Instantes de suspensión y revocación cuando corresponda |

Cada fila de `MembershipRole` debe referenciar la membresía y el rol mediante claves que incluyan el mismo `tenantId`. La asignación de un rol a una membresía es única en ese centro. El vínculo opcional entre `Person` y `Membership` aplica el mismo aislamiento. El diseño físico deberá concretar las restricciones de estado y fechas y probar las transiciones, incluidas las altas concurrentes.

```mermaid
erDiagram
  USER ||--o{ MEMBERSHIP : participa
  TENANT ||--o{ MEMBERSHIP : admite
  MEMBERSHIP ||--o{ MEMBERSHIP_ROLE : recibe
  TENANT ||--o{ TENANT_ROLE : define
  TENANT_ROLE ||--o{ MEMBERSHIP_ROLE : asigna
  TENANT_ROLE ||--o{ ROLE_PERMISSION : concede
  PERMISSION ||--o{ ROLE_PERMISSION : integra
  MEMBERSHIP o|--o| PERSON : identifica
  TENANT ||--o{ PERSON : registra
```

## Candidato institucional de M01-015

M01-017 incorpora el modelo ensayado a [Prisma](../prisma/schema.prisma), incluida la relación inversa `User.memberships`. La [segunda migración](../prisma/migrations/20270101000000_institution/migration.sql) únicamente añade objetos institucionales. La cuenta global conserva su clave y sus permisos de autenticación.

| Decisión | Razón y límite |
|---|---|
| UUID generados por PostgreSQL para las nuevas entidades | Permiten crear identificadores en la base. `Membership.userId` conserva el tipo de texto de `User.id` de Better Auth. |
| Clave primaria `(tenantId, id)` en Membership y TenantRole | Obliga a incluir el centro en la referencia. La pareja `(tenantId, userId)` identifica una sola membresía y `(tenantId, code)` identifica un rol local. |
| Permission global y RolePermission por centro | Compartir el código de la operación evita duplicar el catálogo. El rol local es el que recibe la concesión. El permiso por sí solo carece de efecto sobre un recurso. |
| Claves primarias compuestas en ambas tablas de asignación | Impiden repetir un vínculo. Las dos claves foráneas de MembershipRole comparten el mismo `tenantId`. |
| Referencias con `Restrict` | Impiden eliminar o cambiar una clave referenciada. Una cuenta con membresías requiere un procedimiento explícito de baja. Esto no constituye un historial de auditoría. |

Los índices adicionales cubren la búsqueda de membresías por cuenta y estado y las consultas inversas de asignaciones por rol o permiso. Revisar su coste con datos representativos. Los roles desactivados se excluirán al resolver los permisos. La integridad referencial por sí sola no autoriza una operación.

### Estado y fechas

El alta exige elegir un estado. Las [restricciones SQL](../prisma/migrations/20270101000000_institution/migration.sql) comprueban el estado actual. Las marcas temporales se almacenan como instantes con precisión de milisegundos. La última modificación debe ser igual o posterior a la creación.

| Estado | suspendedAt | revokedAt |
|---|---|---|
| ACTIVE | Vacío | Vacío |
| SUSPENDED | Entre creación y última modificación | Vacío |
| REVOKED | Vacío | Entre creación y última modificación |

El ensayo retira explícitamente las asignaciones en la transacción de revocación. Las fechas reflejan el estado vigente. Las transiciones autorizadas, la concesión posterior sin recuperar roles antiguos y el historial de auditoría requieren lógica adicional. La autorización con credenciales sintéticas se limita al ensayo de M01-016.

### Reproducción del ensayo

Con las dependencias instaladas, ejecutar desde la raíz `node --import tsx scripts/auth-probe/institution/prepare.ts`. El [preparador](../scripts/auth-probe/institution/prepare.ts) valida el esquema, genera un cliente temporal y comprueba los tipos sin conexión de base de datos. Al terminar elimina su directorio temporal.

Si Windows devuelve `EPERM` durante la limpieza, la validación del modelo puede haber terminado correctamente. El [gestor del directorio temporal](../scripts/auth-probe/institution/workspace.ts) comprueba el destino de `node_modules`, retira el enlace y espera a que `fs.promises.rm` elimine el directorio con un máximo de cinco reintentos. Si encuentra una carpeta en lugar del enlace o un destino diferente, detiene la limpieza. Si también falló la validación, conserva ambas causas en un `AggregateError`.

Ejecutar `node --import tsx --test scripts/auth-probe/institution/workspace.test.ts` para probar la limpieza con dependencias simuladas en directorios temporales. El mensaje `PASS M01-015` del preparador solo aparece tras verificar que desapareció el directorio.

En Linux o WSL, ejecutar `bash scripts/auth-probe/run.sh` con los cambios confirmados en HEAD. El ensayo ejecuta las [pruebas con dos centros](../scripts/auth-probe/institution/test.sql) sobre el esquema migrado y revierte sus datos antes de comenzar las pruebas de autenticación.

## Migración institucional de M01-017

El rol `sicolonet_migrator` crea las seis tablas en una transacción con un límite de espera de cinco segundos por bloqueo. Se activa RLS sin políticas de acceso y se retiran los privilegios directos de `PUBLIC` y `sicolonet_app`. Esto incluye el catálogo global de permisos. El propietario conserva acceso para administrar las tablas. La generación del cliente no otorga privilegios a la aplicación.

La [comprobación de privilegios](../scripts/auth-probe/institution/privileges.sql) se ejecuta con la cuenta de aplicación antes de instalar cualquier función experimental. Verifica propiedad, RLS efectiva, ausencia de políticas y permisos, y el rechazo de lecturas directas aun con un centro seleccionado. Comprueba también que las credenciales y funciones del ensayo estén ausentes.

| Comprobación en el contenedor desechable | Evidencia |
|---|---|
| Actualización desde identidad | Aplicar el historial anterior e insertar una cuenta ficticia. Ensayar la reversión del DDL y verificar que desaparecen las tablas y el enumerado. |
| Despliegue versionado | Aplicar el archivo intacto y conservar la cuenta, la fila de historial anterior y su suma de comprobación. Repetir el despliegue y comparar el esquema y la reproducción en la base auxiliar. |
| Altas concurrentes | Dos conexiones intentan crear el mismo vínculo. Solo una inserta y el recuento final es uno. |
| Escritura antes de suspensión | La autorización bloquea la membresía en modo compartido hasta confirmar la escritura. La suspensión espera y el siguiente acceso en A se deniega. |
| Revocación antes de escritura | La apertura espera mientras se revoca la membresía y se eliminan las asignaciones. Tras confirmar la revocación, no se concede acceso ni se modifica el recurso. B conserva su lectura. |

El [ensayo concurrente](../scripts/auth-probe/institution/concurrency.ts) comprueba la espera con `pg_blocking_pids` y dos PID distintos bajo `READ COMMITTED`. Solo el proceso de prueba recibe ambas conexiones. La función temporal vuelve a comprobar los permisos tras adquirir el bloqueo. Este orden cubre cambios de estado de la membresía. Quedan por probar cambios concurrentes de roles, sesión y asignaciones independientes.

**Operación y recuperación.** La aplicación persistente exige aprobación independiente, copia de seguridad y restauración ensayada. Si una prueba falla, conservar la etapa y revisar el error antes de repetir el ensayo en un contenedor nuevo. La reversión ensayada actúa antes de confirmar. Tras una confirmación, detener el despliegue y evaluar una migración correctiva o una restauración verificada. Conservar intactos los archivos aplicados y el historial de Prisma.

## Ensayo de acceso institucional de M01-016

El [ejecutor](../scripts/auth-probe/run.sh) instala las funciones y los datos sintéticos al terminar las pruebas de autenticación. Comprueba el identificador del clúster, la base y el rol migrador. Las tablas `m16_session`, `m16_scope` y `m16_resource` solo existen en el contenedor desechable. Se compara de nuevo el historial de Prisma antes de destruirlo.

### Identidad y operación

1. El migrador crea [dos cuentas y dos centros ficticios](../scripts/auth-probe/institution/access-fixtures.sql). Entrega al proceso de prueba credenciales opacas aleatorias por variables de entorno. La identidad se obtiene de la credencial en la tabla privada. Esta simulación sustituye a la validación de sesión de Better Auth solo en el ensayo.
2. El [cliente transaccional](../scripts/auth-probe/institution/access.ts) resuelve la membresía activa en el centro elegido. La función devuelve únicamente el vínculo propio y sus roles y permisos vigentes. Una membresía sin roles carece de permisos. La aplicación no recibe acceso directo a las seis tablas institucionales ni a las dos tablas privadas del ensayo.
3. El caso de uso elige lectura o edición. La edición incluye leer el recurso asignado y exige ambos permisos. La [función de apertura](../scripts/auth-probe/institution/access.sql) vuelve a comprobarlos antes de registrar una única autorización por transacción. Las funciones privilegiadas fijan la ruta de búsqueda, califican las tablas y limitan la ejecución al rol de aplicación y al propietario.
4. El selector local de centro debe coincidir con la autorización privada de la transacción y la membresía asignada al recurso. RLS comprueba la fila visible y el resultado de una actualización. El permiso de modificar la columna de centro existe exclusivamente para probar el rechazo de un traslado mediante `WITH CHECK`.

### Verificación y límites

En Linux o WSL, ejecutar `bash scripts/auth-probe/run.sh` desde la raíz con los cambios confirmados. El [ensayo](../scripts/auth-probe/institution/access-probe.ts) debe emitir `PASS M01-016` para cada fase y un último mensaje sobre el historial de migraciones.

| Fase | Resultado exigido |
|---|---|
| `active` | A admite edición del recurso propio. B solo permite lectura. Se rechazan el selector manipulado, la segunda apertura, el cambio de centro de una fila y el acceso al recurso ajeno. |
| `suspended` y `revoked` | Un guardado posterior en A queda bloqueado. B conserva la lectura. |
| `regranted` | La membresía vuelve a estar activa en A sin recuperar los roles anteriores. |
| `restored` | Tras reasignar solo lectura, A conserva el cambio confirmado. B sigue accesible. |
| `expired` | Al eliminar la credencial sintética, ambos centros quedan inaccesibles con esa credencial. |

Cada fase abre su propio pool de una conexión como `sicolonet_app`. Comprueba el PID físico y la ausencia de contexto, lecturas y escrituras al inicio de cada transacción. La fase activa incluye confirmación y reversión deliberada. Los identificadores locales repetidos en los dos centros obligan a distinguir las claves compuestas.

Los registros de ámbito confirmados quedan inertes hasta destruir el contenedor. Cada apertura aceptada escribe una fila, incluso para leer. Mantener ese registro exigiría medir el coste y definir su eliminación. M01-017 lo mantiene fuera del historial versionado. La auditoría de cambios, las invitaciones, los vínculos familiares y la integración de sesiones reales siguen pendientes según el [ADR 008](adr/008-identidad-institucion-membresia.md).

## Resolución de membresía de M01-001

El [ensayo](../scripts/auth-probe/institution/resolution.ts) se ejecuta al final de [run.sh](../scripts/auth-probe/run.sh), sobre el contenedor temporal de M01-004. Comprueba el puerto local alternativo, el identificador de clúster y el rol de cada conexión. Usa Better Auth con peticiones en memoria, dos cuentas ficticias verificadas y los centros de M01-016. No hay envío de correo ni ruta de aplicación.

### Credenciales y lectura inicial

- `sicolonet_app` sigue siendo el cliente de Better Auth. Puede leer sesiones, por lo que se le impide ejecutar la nueva función.
- El rol de prueba `sicolonet_access` carece de lectura directa de las tablas de identidad e institución. El servidor le entrega la prueba de sesión mediante un parámetro SQL. Esta credencial es sensible. Evitar registrar parámetros, cabeceras o errores de base de datos sin filtrar.
- El migrador crea la [función de consulta](../scripts/auth-probe/institution/resolve.sql). Desde M01-021 el operador transfiere su propiedad a un rol interno. El controlador de pruebas utiliza una conexión aparte para modificar las asignaciones ficticias. Ninguno de los dos clientes de ejecución recibe esa conexión.

La función se ejecuta con derechos del propietario, referencias explícitas y un `search_path` fijo. Obtiene la cuenta de la sesión vigente y comprueba el correo verificado. Selecciona una membresía activa en el centro solicitado y une las asignaciones mediante claves compuestas. Bloquea en modo compartido las filas que sustentan la decisión y vuelve a comprobar el vencimiento antes de autorizar. Los permisos de otro centro o de roles desactivados no cuentan.

### Criterios y límites del ensayo

El recurso ficticio conserva la protección de M01-016 por transacción, centro, asignación y operación. El selector de PostgreSQL por sí solo no abre el acceso. Se comprueban una escritura autorizada, una reversión, la reutilización del mismo proceso de PostgreSQL, un recurso ajeno, el cambio de rol con una pantalla abierta, la suspensión, la revocación, la nueva concesión sin roles, la reasignación explícita, el cierre de sesión en ambos centros y la caducidad.

El registro `m16_scope` y los permisos `resource.read` y `resource.write` son exclusivos del ensayo. El registro genera una fila incluso al leer. No se debe trasladar este SQL a una base persistente. La separación de roles reduce los permisos de cada conexión, pero ambas credenciales residen en el mismo servidor. Antes de desplegar hay que acordar su provisión y rotación, evaluar la retención del ámbito y probar las carreras de sesión y roles. Las invitaciones, privilegios de plataforma y relaciones familiares aún no tienen modelos implementados. El ensayo cubre el rechazo de una cuenta sin vínculo y el alcance de un recurso sintético.

## Revocación concurrente de M01-019

El [ensayo](../scripts/auth-probe/institution/revocation.ts) se ejecuta dentro de M01-001 después de comprobar las tres conexiones del contenedor desechable. Better Auth emite las sesiones. El cliente de acceso ejecuta la operación de escritura normal. El controlador del ensayo modifica solo los datos ficticios. En el caso de sesión elimina por ID y cuenta la fila de una sesión recién emitida. El cierre mediante la API de Better Auth se comprueba por separado en M01-001.

**Orden de decisión.** El orden depende de quién obtiene primero los bloqueos sobre las filas que justifican el permiso. El instante de llegada de la petición no decide el resultado. El servidor mantiene la autorización y la escritura en una misma transacción. Si la revocación ya bloqueó la fila, la consulta debe comprobar su vigencia tras la espera. Véanse [bloqueos por fila](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS) y [Read Committed](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED).

| Primer participante | Fin del primero | Escritura de A | Siguiente guardado en A |
|---|---|---|---|
| Operación ya autorizada | Confirma | Persiste antes de la revocación | Denegado |
| Operación ya autorizada | Revierte | Se conserva el valor previo | Denegado |
| Revocación | Confirma | Se deniega antes de ejecutar el cambio | Denegado |
| Revocación | Revierte | Se permite y persiste | Permitido |

El segundo participante intenta confirmar en todos los casos. La [barrera](../scripts/auth-probe/institution/lock-wait.ts) comprueba con [pg_blocking_pids](https://www.postgresql.org/docs/17/functions-info.html) que el proceso del primero bloquea al segundo. Una espera de tres segundos sin encontrar ese bloqueo o una finalización anticipada hacen fallar el caso. El controlador espera a que terminen ambas transacciones incluso cuando una falla.

Se repiten los cuatro órdenes para cinco cambios. Revocar la membresía retira sus dos asignaciones de A. Retirar el rol de escritura, desactivarlo o retirar su permiso conserva la lectura en A. Los cuatro cambios locales conservan la lectura en B. Eliminar la sesión afecta a ambos centros solo para esa sesión. Se comprueban también la otra cuenta, el valor guardado y la ausencia de ámbito al reutilizar la conexión. El controlador repone explícitamente las asignaciones de ensayo entre casos. Nunca reconstruye una sesión eliminada.

El contador de eventos de error de Prisma en los clientes de acceso y control permite detectar errores de consulta aunque el llamador reciba una denegación. El ensayo imprime únicamente identificadores de casos y resultados. No se mueve SQL al esquema permanente ni se modifica la política de acceso de la aplicación.

## Pruebas propuestas para M01-020

El [ADR 009](adr/009-acceso-institucional-persistente.md) propone separar el acceso institucional de Better Auth y del migrador. Lo siguiente es un plan de pruebas. M01-019 verificó el comportamiento concurrente del recurso sintético con el propietario de función del ensayo. Falta repetirlo con las restricciones propuestas.

### Privilegios que condicionan el ensayo

La [función experimental](../scripts/auth-probe/institution/resolve.sql) se instala como migrador. Al separarla de ese propietario, comprobar que su rol interno sin inicio de sesión dispone de las lecturas estrictamente necesarias. PostgreSQL 17 requiere además [permiso de actualización sobre al menos una columna](https://www.postgresql.org/docs/17/sql-select.html) de cada tabla bloqueada con `FOR SHARE`. Revisar `Session`, `User`, `Membership`, `MembershipRole`, `TenantRole`, `RolePermission` y `Permission`. Documentar la columna elegida y el riesgo residual por tabla. Estos permisos internos no se extienden a los dos clientes de ejecución.

En las tablas con RLS, [las políticas de actualización](https://www.postgresql.org/docs/17/sql-createpolicy.html) también intervienen en esa lectura con bloqueo. Ensayar para el rol interno una política de selección y una de actualización que permita localizar las filas necesarias y rechace la escritura de valores nuevos mediante `WITH CHECK`. Verificar el resultado efectivo de todas las políticas juntas. En las tablas de identidad sin RLS, la protección depende de los permisos, el aislamiento del propietario y el código fijo de la función. Rechazar el diseño si los permisos residuales resultan inaceptables.

Para cada función con derechos del propietario, usar referencias calificadas, ruta de búsqueda fija con esquemas de confianza y `pg_temp` al final. Revocar ejecución de `PUBLIC` y concederla por firma al llamador previsto en la misma transacción de creación. Comprobar la identidad de conexión al entrar y distinguirla de la identidad efectiva dentro de la función. Evitar que el rol de ejecución pueda crear objetos de confianza, modificar las funciones o asumir su propietario.

### Matriz de aceptación futura

Trabajar en un clúster desechable con credenciales independientes, datos sintéticos de A y B e identificadores locales repetidos. Usar la versión de PostgreSQL del proyecto, Prisma y los clientes reales de cada rol. Registrar versiones, caso, resultado y mediciones sin valores sensibles.

| Caso | Prueba | Evidencia exigida |
|---|---|---|
| P1 · Credenciales | Intercambiar clientes, omitir un secreto, comprobar permisos efectivos y rotar cada credencial por separado | Fallo cerrado, sin recurrir al migrador. Se rechaza el secreto anterior en una conexión nueva y se comprueba el cierre de las conexiones anteriores. |
| P2 · Función | Probar una sesión válida y otra revocada, una firma no concedida y una modificación directa desde cada cliente | Solo el cliente de acceso con prueba vigente obtiene el vínculo solicitado. La aplicación carece de acceso directo a las seis tablas institucionales. El rol de acceso tampoco enumera sesiones. |
| P3 · Contexto | Alternar A, B y ausencia de ámbito con el mismo PID. Cambiar solo el selector, repetir la apertura, probar confirmación, reversión y cancelación | Un único ámbito por transacción. El adaptador rechaza tanto la segunda apertura como el intento de reabrir tras un punto de guardado. El selector por sí solo y los registros anteriores permiten cero lecturas y cero escrituras. |
| P4 · Concurrencia | Repetir los [veinte casos](#revocación-concurrente-de-m01-019) y añadir la retirada de una asignación docente mientras se guarda | Identificar al proceso bloqueante, verificar la fila final y el siguiente intento. Comprobar también caducidad durante la espera, reversión y ausencia de efectos en B. |
| P5 · Limpieza | Mantener abierta una operación, confirmar otra y revertir una tercera. Interrumpir y reanudar la limpieza desde una conexión independiente | La operación activa conserva su autorización, la confirmada queda inerte y se elimina, la revertida no deja fila. Un segundo barrido no altera recursos ni auditoría. |
| P6 · Coste | Comparar con la misma carga de lectura y escritura sin registro en una referencia aislada. Medir latencia p50 y p95, esperas, filas por operación, bytes, antigüedad máxima y recuperación tras una pausa | Definir con el responsable del piloto los umbrales y la respuesta ante acumulación. Si no se recupera la capacidad, comparar la alternativa sin registro antes de migrar. |
| P7 · Recursos | Asignación válida, asignatura ajena, vínculo familiar vencido, referencias cruzadas, cambio de centro en una fila, totales y exportación | Solo se observan filas y totales autorizados. Verificar estado anterior y propuesto, ausencia de escrituras parciales y nueva autorización al descargar. |
| P8 · Auditoría | Forzar fallo del evento, reintentar tras confirmación incierta y consultar el historial desde B | Cambio y evento se confirman juntos o se revierten. Al conciliar queda a lo sumo un éxito por operación. Sin acceso cruzado ni alteración del historial por el cliente. |
| P9 · Recuperación | Restaurar una copia sintética fuera del origen y reconstruir A conforme al ADR 002 | Ámbitos vacíos antes de abrir tráfico. Comprobar que sesiones revocadas no recobran vigencia y que B, la identidad compartida y la auditoría se conservan. |
| P10 · Registros | Provocar errores con marcadores ficticios reconocibles en parámetros, cookies y credenciales | Ausencia de marcadores en aplicación, cliente, PostgreSQL y CI. Se distinguen una denegación y un fallo técnico mediante categorías internas. |

P1 a P5 admiten un primer ensayo sobre recursos ficticios. Las pruebas de negocio de P4 y P7 requieren las relaciones de los módulos implicados. P8 y P9 necesitan el diseño de eventos y recuperación. Registrar expresamente los casos bloqueados por dependencias y verificar P10 desde el primer ensayo.

## Credenciales y privilegios de M01-021

El [ejecutor](../scripts/auth-probe/run.sh) ensaya P1 y P2 después de M01-016 en el contenedor efímero. No ejecutar los fragmentos sueltos. El administrador del contenedor solo interviene para aprovisionar los roles, comprobar conexiones y rotar secretos sintéticos. La prueba utiliza el identificador de contenedor recién creado, el nombre aleatorio de clúster, la base `sicolonet` y el puerto alternativo publicado en la interfaz local.

**Cambio de fase.** El migrador retira a `sicolonet_app` los permisos sobre el recurso y las funciones del ensayo anterior. Crea la función de resolución sin conceder todavía su ejecución al cliente escolar. El operador [separa los propietarios](../scripts/auth-probe/institution/owners.sql) y [comprueba los permisos](../scripts/auth-probe/institution/owner-checks.sql) en una sola transacción. Ambos propietarios internos carecen de inicio de sesión, propiedad de tablas y privilegios para omitir RLS.

| Rol | Alcance durante el ensayo |
|---|---|
| `sicolonet_app` | Mantiene el acceso de Better Auth. No puede resolver membresías ni usar el recurso sintético. |
| `sicolonet_access` | Ejecuta la firma autorizada y usa la política del recurso ficticio. Solo puede modificar su columna de prueba `note` dentro del ámbito concedido. |
| `sicolonet_resolver` | Comprueba la sesión y los permisos con las columnas declaradas. Inserta el ámbito y puede leer la clave de conflicto `tx`. |
| `sicolonet_scope_reader` | Es propietario de la función booleana de RLS y lee la clave, el principal, el centro, la membresía y la operación. Carece de lectura del actor, de las sesiones y del recurso. |

**Permiso residual.** Para bloquear filas se concede al propietario de la resolución una sola columna actualizable por tabla. Se usa `updatedAt` en `Session`, `User` y `Membership`, `roleId` en `MembershipRole`, `name` en `TenantRole`, `permissionId` en `RolePermission` e `id` en `Permission`. En las cinco tablas institucionales implicadas se prueba la denegación efectiva del cambio mediante RLS. La selección interna abarca las filas necesarias de todos los centros y la función restringe identidad y centro. Las tablas de identidad carecen de RLS. El propietario interno conserva capacidad técnica de cambiar esas dos marcas temporales. Revisar este riesgo antes de considerar un despliegue. La función utiliza SQL fijo y ningún cliente puede asumir al propietario.

**Rotación.** El [controlador de clientes](../scripts/auth-probe/institution/credentials.mjs) comprueba las configuraciones ausentes e intercambiadas y abre dos pools de prueba. Tras cerrar ambos, el operador verifica la ausencia de conexiones de ejecución y rota primero la contraseña de autenticación y después la de acceso. Cada ciclo prueba ambos roles en conexiones nuevas. La contraseña retirada debe producir `28P01` y las consultas sin permiso deben devolver `42501`. Un fallo de red o de consulta distinto hace fallar la fase. El ensayo simula la pausa sin tráfico de usuarios. Quedan pendientes el gestor de secretos y el drenaje de tráfico en un servicio real.

**Revisión de CI.** En cada versión de Node.js buscar seis mensajes `PASS M01-021` correspondientes a propietarios, conexión inicial, dos rotaciones, cierre de pools y regresión final. Revisar también los resultados de M01-001 con sesión válida y revocada, los veinte casos de M01-019 y el historial de migraciones. Los clientes de rotación no reciben la credencial del migrador. El controlador de datos ficticios de M01-001 conserva su conexión de preparación separada. La limpieza de registros de ámbito y la auditoría de recursos reales quedan fuera de esta tarea.

## De matrícula a asistencia

```mermaid
erDiagram
  STUDENT_PROFILE ||--o{ ENROLLMENT : formaliza
  ACADEMIC_YEAR ||--o{ ENROLLMENT : abarca
  ENROLLMENT ||--o{ GROUP_PLACEMENT : conserva
  CLASS_GROUP ||--o{ GROUP_PLACEMENT : agrupa
  CLASS_GROUP ||--o{ TEACHING_ASSIGNMENT : recibe
  SUBJECT ||--o{ TEACHING_ASSIGNMENT : identifica
  TEACHING_ASSIGNMENT ||--o{ ATTENDANCE_SESSION : imparte
  ATTENDANCE_SESSION ||--o{ ATTENDANCE_MARK : contiene
  GROUP_PLACEMENT ||--o{ ATTENDANCE_MARK : recibe
```

**Claves e índices.** Identificador estable por registro. Restricción UNIQUE (tenant_id, id) en padres referenciados y FK (tenant_id, parent_id) en tablas hijas. En asistencia, propagar group_id en ambas referencias o aplicar una restricción equivalente para impedir asociar una sesión y una colocación de grupos distintos. Índices iniciales de búsqueda por (tenant_id, academic_year_id, estado), por (tenant_id, group_id, fecha) y por (tenant_id, actor_id, instante). Revisar planes con datos representativos. Fechas escolares como fechas locales y marcas de auditoría como instantes UTC. La unicidad del número de expediente se define por centro. No usar nombre o email de un familiar como clave del alumno.

**Concurrencia.** Clave de idempotencia vinculada a la operación y al centro o restricción natural equivalente. Controlar edición concurrente con versión y conflicto explícito. En el MVP se admite una matrícula activa por alumno, centro y año escolar. Verificar esa política también ante solicitudes concurrentes y conservar el historial de las matrículas cerradas.

**Adjudicación de plazas propuesta.** Al recibir la petición de registro de matrícula del personal autorizado, guardar el turno confirmado y su orden de registro para la oferta correspondiente. La propuesta inicial de turno en pantalla no consume cupo. Atender las solicitudes de un mismo centro, sede, curso, año y turno en ese orden, incluso si dos operadores confirman a la vez. Cada sección tiene una posición única dentro de la oferta y turno del año académico. La adjudicación selecciona la primera sección con cupo en el orden configurado, comprueba su vigencia y confirma matrícula, colocación y auditoría en una transacción. Un reintento recupera el resultado anterior. Si un traslado no consigue plaza de destino, se conserva la colocación de origen. La fecha efectiva determina la ocupación de ambas secciones.

**Ampliaciones.** M07 AssessmentPolicyVersion, Assessment, Score, PublishedReport. M08 SchoolInvoice, SchoolInvoiceLine, SchoolPayment y PaymentAllocation para pagos parciales. Guardar importe decimal exacto y moneda; las asignaciones deben respetar saldo, centro y moneda. M16 SaaSPlan, Subscription, Entitlement y SaaSInvoice tienen libro, permisos y numeración propios. La institución es cliente en M16 y emisor escolar en M08. Un informe financiero escolar solo agrega movimientos M08.

**Documentos y migraciones.** Cuando se incorporen adjuntos, registrar propietario, centro, tipo, clasificación, tamaño y referencia privada al objeto. Conservar acceso controlado y revocable. Inventariar historial Prisma y diferencias reales antes de construir una línea base. Revisar SQL, crear estructura aditiva, rellenar por lotes, verificar conteos e integridad, activar restricciones y retirar campos antiguos únicamente tras aprobación y prueba de restauración. Ensayar contra una copia anonimizada o datos sintéticos representativos; nunca ejecutar migraciones desde una petición web.

## Ciclo del ámbito de M01-022

El [ensayo de P3 y P5](../scripts/auth-probe/institution/scope-probe.ts) se ejecuta después de los veinte casos de M01-019. Reutiliza la sesión ficticia validada por Better Auth. El [controlador](../scripts/auth-probe/institution/scope-clients.ts) comprueba nombre de clúster, puerto alternativo, base, principal y PID. Ejecutar únicamente el flujo completo con el contenedor desechable. Las dos migraciones permanecen intactas.

### P3 · Apertura y cierre

El registro sintético vincula la transacción superior con el principal de la conexión, el actor resuelto, el centro, la membresía y la operación. El principal se toma de `session_user`. La función de resolución carece de permiso para elegirlo. La política contrasta el principal y el selector local con la fila de la transacción y verifica la asignación del recurso. Ninguna prueba de sesión se guarda en esa fila.

| Caso en una conexión de acceso | Comprobación exigida |
|---|---|
| Sin ámbito, lectura de A, lectura de B y vuelta al estado inicial | El PID se mantiene. Al cambiar solo el selector o iniciar otra transacción se observan cero filas y se modifican cero notas. Las filas confirmadas siguen visibles para el controlador de pruebas. |
| Segundo permiso válido en el mismo centro o en otro | La función emite `P2201`. Se revierte la primera escritura junto con el ámbito. |
| Reversión hasta un punto anterior al permiso | Se mantiene el [identificador superior](https://www.postgresql.org/docs/17/functions-info.html#FUNCTIONS-PG-SNAPSHOT) y se pierde el ámbito. El [adaptador experimental](../scripts/auth-probe/institution/scope.ts) recuerda el intento fuera de SQL y exige la reversión completa aunque el llamador capture el error de reapertura. |
| Cancelación tras escribir | Se exige `57014` al agotar el tiempo de una sentencia controlada. La nota y los registros confirmados se conservan. El siguiente uso del mismo PID comienza sin autorización. |

**Límite.** El adaptador pertenece al ensayo. Un [retorno al punto de guardado](https://www.postgresql.org/docs/17/sql-rollback-to.html) deshace la inserción. La unicidad de la clave deja entonces de impedir otra inserción directa. Antes de desplegar se requiere que el adaptador controle la transacción completa y que los casos de uso carezcan de acceso arbitrario a SQL y al comprobante de sesión.

### P5 · Limpieza independiente

El [operador](../scripts/auth-probe/institution/sweep.sql) limita `sicolonet_maintenance` a ejecutar la función de limpieza en el esquema de pruebas. Su propietario `sicolonet_sweeper` carece de inicio de sesión y solo recibe lectura de la clave y borrado del registro. La función comprueba el principal, tiene ruta de búsqueda fija y elimina como máximo ocho filas visibles por llamada. Se prueba la denegación a ambos clientes de ejecución. El tamaño del lote es un parámetro de ensayo.

1. Mantener abierto un permiso de escritura en A mientras Prisma confirma una lectura en B y revierte otra escritura en A. Comparar las claves visibles con las esperadas.
2. Confirmar un lote, revertir el siguiente y comprobar que las claves pendientes son idénticas. Reanudar desde otra transacción de mantenimiento hasta vaciar las filas visibles. Se prueba un solo trabajador con [lectura confirmada](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED).
3. Verificar lectura y escritura en la operación que sigue activa. Tras confirmarla, comprobar que solo queda su fila, que ya es inerte y que el siguiente lote la elimina. Repetir con resultado cero. Comparar los recursos y el marcador privado `m22_audit_fixture`. Este marcador detecta cambios accidentales en una tabla independiente. La auditoría funcional sigue pendiente de P8.

**Revisión de CI.** En cada versión de Node.js se esperan seis pruebas nuevas del adaptador y seis mensajes `PASS M01-022` sobre reutilización, segunda apertura, cancelación, visibilidad, reanudación y cierre de conexiones con historial intacto. Comprobar las regresiones de M01-001, M01-019 y M01-021. Los mensajes de la prueba emplean etapas fijas. No imprimir argumentos, credenciales o filas. Las operaciones de regresión posteriores pueden crear más registros, que se descartan con el contenedor. Quedan pendientes la medición de P6 y la recuperación de P9.
