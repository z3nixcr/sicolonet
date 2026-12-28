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

El [ADR 008](adr/008-identidad-institucion-membresia.md) concreta los [límites de aislamiento](adr/002-aislamiento-institucional.md) y la [identidad de sesión](adr/006-autenticacion-del-piloto.md). El contrato está aprobado y su implementación queda pendiente.

1. La ruta valida el selector de centro. El servidor obtiene la identidad de la sesión y el caso de uso determina el permiso necesario.
2. El caso de uso abre una transacción y resuelve la membresía activa y los roles locales mediante una lectura restringida a esa identidad y ese centro. Si falta contexto válido o permiso, detiene la operación.
3. Solo entonces establece el contexto institucional local a la transacción. Comprueba las restricciones del recurso, como la asignación docente, usando el mismo cliente transaccional. La escritura y su auditoría crítica se confirman juntas.
4. Al confirmar o revertir, la siguiente operación vuelve a establecer ambos contextos. Comprobar el aislamiento al reutilizar la conexión. Separar las credenciales de migración de las de ejecución.

Las tablas institucionales usarán seguridad por filas (RLS) y claves foráneas compuestas para impedir referencias cruzadas. El rol de aplicación carecerá de propiedad sobre las tablas y de privilegios de superusuario o `BYPASSRLS`.

### Responsabilidades previstas en `src/modules/identity/`

| Componente | Responsabilidad |
|---|---|
| `contracts/` e `index.ts` | Exponer identificadores de usuario, centro y membresía distinguibles en TypeScript, resultados discriminados y la interfaz mínima del módulo. |
| `application/` | Coordinar la resolución para una sola operación y respetar la transacción del caso de uso que la solicita. |
| `domain/` | Expresar estados, transiciones y reglas de acceso independientes de Prisma y Next.js. |
| `infrastructure/` | Adaptar la sesión de Better Auth y las consultas de Prisma. Mantener los registros de persistencia dentro del módulo. |

Crear cada componente cuando tenga una responsabilidad concreta. Validar las entradas externas en ejecución. El módulo propietario del recurso decide el alcance de la acción. Por ejemplo, M01 resuelve el vínculo y M06 verifica la asignación para la lista solicitada.

## Operación y referencias

**Operación.** Desarrollo reproducible con Docker y datos ficticios. CI comprueba compilación, tipos, pruebas y migraciones sobre una instancia temporal. Staging tiene secretos y base propios. La promoción de un artefacto versionado requiere verificación y aprobación de producción. Migraciones compatibles con dos versiones de la aplicación permiten revertir la aplicación. Registrar salud, latencia, errores, fallos de guardado y fallos en backups sin nombres ni documentos. Elegir alojamiento, monitorización externa y entrega de correo tras conocer presupuesto, conectividad y condiciones del centro.

**Fuentes técnicas.** [Autorización de acciones y handlers en Next.js](https://nextjs.org/docs/app/guides/authentication) · [Políticas de seguridad por filas en PostgreSQL](https://www.postgresql.org/docs/18/ddl-rowsecurity.html). Las fuentes justifican los mecanismos. Las versiones de producción quedan por seleccionar tras el inventario.
