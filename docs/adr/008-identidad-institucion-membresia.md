# ADR 008 · Identidad, institución y membresía

**Estado.** Diseño aprobado por el responsable de SicoloNet el 28 de diciembre de 2026 en M01-014. La aprobación cubre las siete decisiones siguientes. El esquema institucional, las políticas de acceso y su implementación quedan pendientes.

## Problema y base de la decisión

Una docente trabaja en A y dirige B. Con la misma sesión puede pasar lista en su grupo de A y consultar un informe autorizado de B. Si A suspende su membresía mientras tiene abierta la lista, el siguiente guardado debe fallar y su acceso a B debe seguir vigente.

El [ADR 002](002-aislamiento-institucional.md) define el aislamiento entre centros y el [ADR 006](006-autenticacion-del-piloto.md) deja abierta la primera consulta de membresía. En [main@609f285](https://github.com/z3nixcr/sicolonet/tree/609f2850439c8d5530c8a703c71c471285f102b3), el [esquema](../../prisma/schema.prisma) contiene `User`, `Session`, `Account` y `Verification`. El [ensayo de M01-002](../../scripts/postgres/prisma-probe/tenant-isolation.mjs) comprueba el aislamiento de filas una vez elegido el centro. Falta demostrar qué centros puede elegir cada cuenta.

## Siete decisiones

1. **Identidad global.** Una persona utiliza la misma cuenta `User` en sus centros. Better Auth valida la sesión. Revocar esa sesión impide utilizarla en todos los centros.
2. **Institución y sede.** `Tenant` delimita los datos de una institución. Cada `Campus` pertenece a una sola institución. Una operación puede tener restricciones adicionales por sede.
3. **Membresía única.** Cada par de cuenta y centro admite como máximo una `Membership`. Solo `ACTIVE` permite evaluar permisos. `SUSPENDED` interrumpe el acceso y `REVOKED` exige una nueva concesión explícita y auditada. Las invitaciones tienen su propio ciclo de vida. Una invitación pendiente nunca concede acceso.
4. **Roles locales combinables.** `MembershipRole` vincula una membresía con uno o más roles cuando se le asignan funciones. Solo cuentan roles vigentes del mismo centro. Sin permiso aplicable se deniega la operación. Un privilegio SaaS por sí solo no da acceso a expedientes.
5. **Persona institucional.** El centro puede registrar una `Person` sin cuenta. El vínculo con una membresía es opcional y queda dentro del centro. Los perfiles de estudiante, docente y tutor describen a la persona. El acceso familiar requiere además un vínculo vigente con cada estudiante.
6. **Autorización por operación.** El servidor comprueba identidad, membresía, permiso y alcance del recurso en cada operación protegida. El centro solicitado es un selector. El servidor deriva el usuario de la sesión y los permisos de las asignaciones vigentes.
7. **Dos etapas en una transacción.** Con la sesión validada, el caso de uso abre una transacción. Primero limita la consulta a la identidad autenticada y al centro solicitado. Después de comprobar la membresía y el permiso de la operación, establece el ámbito institucional en esa misma transacción y comprueba el recurso antes de actuar.

## Contrato para M01-001

| Momento | Datos y resultado esperado |
|---|---|
| Entrada | El servidor obtiene `userId` de la sesión vigente. Valida el formato de `tenantId` recibido. El caso de uso determina la operación requerida. |
| Consulta inicial | Leer únicamente el vínculo propio para ese centro y las asignaciones necesarias para evaluar el permiso. Mantener inaccesibles las filas escolares durante esta etapa. |
| Resolución | Si la membresía está activa, entregar al caso de uso un resultado tipado con `userId`, `tenantId`, `membershipId` y los roles locales vigentes. Su validez termina con la operación. |
| Operación escolar | Tras verificar el permiso, usar el centro resuelto y el mismo cliente transaccional para revisar el alcance del recurso, ejecutar la operación y registrar los cambios críticos. |
| Denegación | Interrumpir el flujo sin cambios escolares. Para una sesión válida, dar la misma respuesta externa ante centro inexistente, membresía ausente, suspendida o revocada. Una consulta fallida tampoco concede acceso. |
| Fin | Confirmar o revertir y comprobar que la conexión reutilizada carece del contexto anterior. |

El resultado de la resolución es interno. La interfaz puede recordar el centro preferido. Cada petición vuelve a resolver la autorización, incluso al guardar desde una pantalla abierta. El [modelo lógico](../DATABASE.md) recoge las restricciones de integridad y la [arquitectura](../ARCHITECTURE.md) distribuye las responsabilidades.

## Alternativas y consecuencias

| Alternativa considerada | Motivo de la elección |
|---|---|
| Crear credenciales por centro | Separaría los accesos, pero duplicaría la recuperación y la gestión de credenciales para personal compartido. Las membresías permiten revocar un centro de forma independiente. |
| Guardar un rol único en la cuenta o en la sesión | Simplificaría la lectura, pero impediría combinar funciones locales o podría conservar permisos obsoletos. La consulta por operación añade trabajo de base de datos que se medirá en el ensayo. |
| Elegir primero el contexto escolar a partir de la ruta | Obligaría a confiar en la selección del cliente antes de comprobar su vínculo. Las dos etapas requieren una consulta inicial restringida y pruebas específicas de esa frontera. |

La selección concreta del mecanismo de lectura inicial queda para M01-016. Un parámetro local de PostgreSQL limita la duración del contexto. Su valor por sí solo no demuestra la identidad. Probar con el rol de aplicación sin propiedad de las tablas ni privilegio `BYPASSRLS`. Si el mecanismo permite leer vínculos ajenos o conservar un contexto anterior, revisar el diseño antes de migrar.

## Criterios de aceptación pendientes

| Escenario con datos sintéticos | Evidencia exigida |
|---|---|
| Misma cuenta en A y B, con dos roles en A y otro en B | Cada operación obtiene solo los roles del centro elegido. Un permiso concedido en A no se puede utilizar en B. |
| Cuenta ajena, invitación pendiente, identificador manipulado o privilegio exclusivo de plataforma | Ninguna lectura escolar ni modificación. La consulta inicial tampoco devuelve vínculos de terceros. |
| Suspensión o revocación confirmada en A antes del siguiente guardado | Guardado rechazado incluso desde una pantalla abierta. B sigue accesible. Una nueva concesión en A conserva la historia y requiere asignar expresamente los roles vigentes. |
| Sesión revocada | Se rechaza el uso de esa sesión en A y B. |
| Rol docente válido, grupo ajeno o vínculo familiar vencido | La operación sobre el recurso queda denegada aunque la membresía esté activa. |
| Dos altas simultáneas del mismo vínculo o rol de otro centro | Una única membresía persistida y rechazo de asociaciones entre centros. |
| Conexión física reutilizada tras confirmación y reversión | Alternar A, B y ausencia de contexto con el mismo identificador de conexión. Ninguna lectura o escritura hereda permisos. |

Antes de habilitar escrituras, definir y probar también el orden entre una revocación concurrente y una operación ya iniciada. La [secuencia de trabajo](../PRODUCT_BACKLOG.md) separa modelo, ensayo, migración, contratos y resolución. El piloto mantiene las condiciones del ADR 002 y del [ADR 007](007-correo-transaccional.md).

## Referencias técnicas

- [PostgreSQL 17 · Políticas de seguridad por filas](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) y [alcance de la configuración](https://www.postgresql.org/docs/17/functions-admin.html).
- [OWASP · Comprobación de permisos en cada petición](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request).
