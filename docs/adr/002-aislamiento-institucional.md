# ADR 002 · Aislamiento entre instituciones

**Estado:** aprobado por el promotor como diseño inicial, condicionado a los requisitos del centro piloto. **Fecha:** 2 de diciembre de 2026. **Tarea:** F0-003. El inventario de F0-001 identifica una aplicación sin persistencia institucional implementada. Las comprobaciones de este documento están planificadas.

## Decisión aprobada

Usar PostgreSQL con tablas compartidas para el piloto. Cada dato escolar pertenece a una institución. La cuenta puede ser global y tener membresías independientes en varios centros. Un mismo usuario puede tener responsabilidades distintas en cada uno. Las sedes, turnos y secciones pertenecen al centro.

| Alternativa | Beneficio | Coste o condición para elegirla |
|---|---|---|
| Tablas compartidas con identificador institucional y seguridad por filas (RLS) | Un esquema y una secuencia de migraciones. Los dos centros pueden usar códigos de curso idénticos | Una avería de la base puede afectar a varios centros. Recuperar solo uno requiere restaurar una copia aparte y reconciliar sus datos |
| Un esquema por centro | Espacios de nombres distintos | Cada cambio exige coordinar múltiples esquemas. Comparten motor y recursos. Evaluar si un centro necesita administrar su esquema por separado |
| Una base por centro | Credenciales, copia y restauración independientes por base | Aprovisionamiento, conexiones y migraciones por base. Preferible si el piloto exige restauración independiente. Si exige infraestructura física dedicada, evaluar también instancia y alojamiento |

**Supuesto por confirmar.** Antes del piloto, confirmar con el centro si acepta aislamiento lógico y qué condiciones exige para base dedicada, claves de cifrado, alojamiento y restauración. Reabrir la decisión si alguna condición impide el modelo compartido.

## Contrato de acceso

1. El servidor autentica al usuario, comprueba su membresía activa en el centro solicitado y su permiso sobre la operación y el recurso. El ámbito de una tarea en segundo plano también se establece explícitamente.
2. Cada operación sobre datos escolares usa el cliente de la transacción de Prisma. Se establece el contexto institucional con alcance local a esa transacción. Un contexto ausente o inválido debe impedir el acceso. El rol de ejecución carece de privilegios de propietario, superusuario y BYPASSRLS. Las migraciones usan otra credencial.
3. Las políticas RLS controlan lectura y modificación, incluida la pertenencia institucional del nuevo valor. Las relaciones institucionales y restricciones de unicidad incluyen el centro donde corresponda. Por ejemplo, una matrícula del centro A solo puede ocupar una sección del propio centro. El servidor también comprueba qué docente puede actuar dentro de A.
4. Los informes, búsquedas, cachés, exportaciones y documentos privados respetan el mismo ámbito. El acceso del soporte SaaS a expedientes requiere una concesión explícita y auditable. Una cuenta con permisos de plataforma no adquiere por ello una membresía escolar.

## Verificación prevista para M01

Usar PostgreSQL real, el rol de aplicación y el adaptador y pool que se elijan. Preparar dos centros ficticios con los mismos códigos internos y una persona con diferentes roles en ambos. Registrar versiones, configuración y resultados.

| Comprobación | Criterio observable |
|---|---|
| Listar, consultar, editar y exportar | Un actor de A solo obtiene filas y totales autorizados de A. Una operación sobre B queda denegada y conserva los datos de B |
| Integridad | La base rechaza vincular una matrícula de A a una sección de B aunque coincidan sus códigos |
| Reutilización de conexión | En la misma conexión física, alternar A, B y ausencia de contexto después de confirmación y de reversión. Ninguna operación hereda el centro anterior |
| Membresía y permisos | El docente autorizado puede guardar asistencia de su grupo. Tras revocar su membresía, el siguiente guardado se deniega tanto con una pantalla abierta como con una petición nueva |
| Recuperación selectiva | Restaurar una copia en un entorno aislado, reconstruir A y conciliar conteos y relaciones. Verificar que B y las cuentas compartidas conservan su estado previo. Registrar duración y pérdida de datos frente a los objetivos acordados |

## Consecuencias y revisión

RLS protege las tablas en las que se ha habilitado y configurado correctamente. Un contexto institucional incorrecto establecido por el servidor sigue siendo un riesgo. Revisar las políticas con cada tabla nueva y ejecutar la matriz con el rol de producción antes del piloto. Reabrir el ADR si aparecen exigencias de segregación dedicada, si el pool no permite demostrar el aislamiento o si la recuperación selectiva no cumple el objetivo acordado.

Documentación de referencia: [políticas RLS de PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), [ámbito de configuración de la sesión y transacción](https://www.postgresql.org/docs/current/functions-admin.html) y [transacciones en Prisma](https://www.prisma.io/docs/orm/fundamentals/transactions).
