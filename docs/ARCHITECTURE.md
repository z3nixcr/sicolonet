# Arquitectura de software propuesta
**Unidad de despliegue.** Un monolito modular Next.js y React con TypeScript estricto y PostgreSQL mediante Prisma. Mantener el stack de referencia como objetivo hasta auditar el existente. Las rutas componen UI y adaptan peticiones. Los casos de uso poseen transacciones, validaciones y permisos. Los repositorios internos de cada módulo poseen las consultas. Las lecturas entre módulos usan funciones públicas con contexto y DTO mínimos. Prohibir importaciones de internals ajenos. Mantener domain/ solo donde haya reglas que lo justifiquen.

**Recorrido de una operación.** Al guardar asistencia desde la lista, la acción de servidor valida el formulario, comprueba la sesión del usuario, su membresía y la asignación docente a la materia y grupo de esa clase. Entrega al caso de uso el identificador de la sesión lectiva y sus marcas. Este comprueba la matrícula vigente, guarda marcas y auditoría en una transacción, y devuelve versión y resultado. La UI conserva el borrador en memoria ante un fallo y distingue guardado, conflicto y reintento. Respuestas autenticadas y cachés de expedientes quedan privadas. Cualquier caché compartida futura necesita clave con tenant y alcance de autorización.

**Límites de escritura.** M01 gobierna cuentas y membresías. M02 posee configuración. M04 posee personas y relaciones familiares. M03 posee solicitudes, matrícula anual y transiciones. M05 posee grupos, asignación del alumno al grupo y asignación docente. M06 posee asistencia. M10 consume estos contratos. M15 define informes y métricas por encima de consultas autorizadas. Una corrección de nombre se hace en M04 y se refleja en futuras listas. Un acta publicada conserva una instantánea de la información relevante.

**Comunicación.** Llamadas locales tipadas entre módulos en el mismo proceso. Una transacción puede coordinar casos de uso con un único contexto. Una notificación externa futura se registra como trabajo duradero junto al cambio y se entrega con reintentos e identificador idempotente. Introducir ese mecanismo al habilitar el primer canal asíncrono.

| Aislamiento | Ventaja | Coste y riesgo | Cuándo reconsiderarlo |
|---|---|---|---|
| Tablas compartidas, tenant_id, claves compuestas y RLS | Un esquema migrable y menor coste operativo inicial | Disciplina obligatoria en consultas, conexiones, exportaciones y restauración selectiva | Recomendado para probar el piloto |
| Esquema por centro | Separación de nombres y exportación por esquema | Migraciones multiplicadas, selección de esquema y mayor trabajo con herramientas | Centros con ciclo de datos o mantenimiento distinto |
| Base por centro | Unidad de restauración y credenciales independientes | Más conexiones, aprovisionamiento y mantenimiento | Requisitos contractuales de segregación o restauración |

## Acceso institucional

El [ADR 008](adr/008-identidad-institucion-membresia.md) concreta los [límites de aislamiento](adr/002-aislamiento-institucional.md) y la [identidad de sesión](adr/006-autenticacion-del-piloto.md). M01-018 define los tipos y las reglas de transición. M01-001 conecta la sesión con la resolución por operación en un [ensayo aislado](DATABASE.md#resolución-de-membresía-de-m01-001).

1. La ruta valida el selector de centro. El servidor obtiene la identidad de la sesión y el caso de uso determina el permiso necesario.
2. El caso de uso abre una transacción y resuelve la membresía activa y los roles locales mediante una lectura restringida a esa identidad y ese centro. Si falta contexto válido o permiso, detiene la operación.
3. Solo entonces establece el contexto institucional local a la transacción. Comprueba las restricciones del recurso, como la asignación docente, usando el mismo cliente transaccional. La escritura y su auditoría crítica se confirman juntas.
4. Al confirmar o revertir, la siguiente operación vuelve a establecer ambos contextos. Comprobar el aislamiento al reutilizar la conexión. Separar las credenciales de migración de las de ejecución.

Las seis tablas institucionales tienen seguridad por filas (RLS) activa. Las referencias locales compuestas impiden asociaciones entre centros. El rol de aplicación carece de propiedad sobre las tablas y de privilegios de superusuario o `BYPASSRLS`.

### Responsabilidades en `src/modules/identity/`

| Componente | Responsabilidad |
|---|---|
| `contracts/` e `index.ts` | Exponer identificadores de usuario, centro y membresía distinguibles en TypeScript, resultados discriminados y la interfaz mínima del módulo. |
| `application/` | Coordinar la resolución para una sola operación y respetar la transacción del caso de uso que la solicita. |
| `domain/` | Expresar estados, transiciones y reglas de acceso independientes de Prisma y Next.js. |
| `infrastructure/` | Adaptar la sesión de Better Auth y las consultas de Prisma. Mantener los registros de persistencia dentro del módulo. |

**Contratos de M01-018.** La [interfaz del módulo](../src/modules/identity/index.ts) expone los tipos y la función que valida el identificador del centro solicitado. Los UUID se reciben con guiones, variante estándar y versión 1 a 8, y se comparan en minúsculas. La cuenta tiene un identificador de texto opaco. Validar su formato no demuestra la identidad. La cuenta procede de la sesión del servidor. La resolución interna devuelve una denegación sin detalles o una membresía activa con la lista de roles locales vigentes. Esta lista puede estar vacía. Cada operación exige comprobar el permiso.

**Resolución de M01-001.** La [entrada de servidor](../src/modules/identity/server.ts) vincula un permiso definido por el caso de uso con Better Auth y un cliente de acceso restringido. En cada llamada, el [caso de uso](../src/modules/identity/application/with-membership.ts) recibe las cabeceras de la petición y un único selector de centro. El [adaptador](../src/modules/identity/infrastructure/membership.ts) solicita una sesión actual y abre una transacción corta. La consulta SQL vuelve a comprobar la sesión y obtiene la membresía y los roles vigentes si el permiso corresponde al centro. Un resultado ambiguo, un fallo de lectura o un permiso ausente producen la misma denegación y no invocan la operación.

Tras validar la respuesta se establece el centro con alcance de transacción. La operación recibe el cliente transaccional y la identidad resuelta, sin la credencial de sesión. Debe validar el recurso y devolver un DTO mínimo. El cliente y la identidad se usan únicamente durante esa llamada. Los errores de escritura o confirmación se propagan al caso de uso para evitar un reintento indebido. La interfaz de servidor permanece separada del punto de entrada de tipos y validación.

**Cambios de membresía.** El [dominio](../src/modules/identity/domain/membership.ts) recibe el estado actual y el instante del servidor en milisegundos. Admite suspender una membresía activa, reanudar una suspendida y revocar cualquiera de las dos. Reanudar conserva las asignaciones y exige volver a evaluar los roles vigentes. Una membresía revocada solo admite una nueva concesión explícita. Tanto la revocación como la nueva concesión requieren retirar las asignaciones anteriores. El caso de uso futuro deberá autorizar al actor y guardar el cambio, las asignaciones y su auditoría en una misma transacción.

Crear cada componente cuando tenga una responsabilidad concreta. Validar las entradas externas en ejecución. El módulo propietario del recurso decide el alcance de la acción. Por ejemplo, M01 resuelve el vínculo y M06 verifica la asignación para la lista solicitada.

### Diseño de acceso persistente aceptado para ensayos

El [ADR 009](adr/009-acceso-institucional-persistente.md) define para los ensayos cómo conservar la interfaz de servidor de M01-001 y separar las credenciales de autenticación y de acceso escolar. M01 resolvería una sola autorización por transacción. El módulo dueño del recurso comprobaría su alcance y coordinaría el cambio y el evento de auditoría con el mismo cliente. El ámbito de la transacción termina al confirmar o revertir.

Por ejemplo, M01 comprobaría que la docente tiene permiso de corrección en A. M05 aportaría el vínculo vigente con materia y grupo. M06 verificaría la sesión lectiva, la matrícula y la versión de la marca antes de confirmar la corrección. La [matriz de verificación](DATABASE.md#pruebas-propuestas-para-m01-020) distingue las comprobaciones posibles en un ensayo aislado de las que requieren esos módulos.

## Operación y referencias

**Operación.** Desarrollo reproducible con Docker y datos ficticios. CI comprueba compilación, tipos, pruebas y migraciones sobre una instancia temporal. Staging tiene secretos y base propios. La promoción de un artefacto versionado requiere verificación y aprobación de producción. Migraciones compatibles con dos versiones de la aplicación permiten revertir la aplicación. Registrar salud, latencia, errores, fallos de guardado y fallos en backups sin nombres ni documentos. Elegir alojamiento, monitorización externa y entrega de correo tras conocer presupuesto, conectividad y condiciones del centro.

**Fuentes técnicas.** [Autorización de acciones y handlers en Next.js](https://nextjs.org/docs/app/guides/authentication) · [Políticas de seguridad por filas en PostgreSQL](https://www.postgresql.org/docs/18/ddl-rowsecurity.html). Las fuentes justifican los mecanismos. Las versiones de producción quedan por seleccionar tras el inventario.
