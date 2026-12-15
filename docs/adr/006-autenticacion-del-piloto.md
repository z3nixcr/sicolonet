# ADR 006 · Autenticación del personal del piloto

**Aceptado para el piloto por el responsable de SicoloNet el 14 de diciembre de 2026.** M01-003 evaluó la compatibilidad declarada. M01-004 aporta evidencia de ejecución con datos sintéticos. El personal de administración, secretaría y docencia tendrá correo individual verificable.

## Decisión

Adoptar Better Auth con el adaptador de Prisma, sesiones en PostgreSQL y el App Router de Next.js. La versión ensayada es 1.7.30. Mantener el registro público cerrado, exigir correo verificado y contraseña y reservar las altas para invitaciones autorizadas. Desactivar la caché de sesión en cookie para consultar la sesión persistida en la siguiente petición.

La publicación de rutas, el envío real de correo y las invitaciones siguen pendientes. Antes del envío real hay que acordar canal, coste, tratamiento de datos y recuperación.

| Alternativa | Beneficio | Coste o límite |
|---|---|---|
| Better Auth en el monolito | Permite probar sesiones y revocación en la base existente | SicoloNet mantiene el esquema, las actualizaciones, el correo y la recuperación |
| Servicio de identidad gestionado | Puede delegar parte de la operación de cuentas | Requiere evaluar proveedor, tarifas, ubicación de datos y salida del servicio |
| Autenticación propia | Control directo de cada flujo | Aumenta la responsabilidad sobre credenciales, sesiones y recuperación. Descartada para el piloto |

## Evidencia estática

Base [SicoloNet b5a3710](https://github.com/z3nixcr/sicolonet/tree/b5a371048856079978e4277851c7f5952a5a96ef). Se compararon las versiones directas de `package.json` y del importador raíz de `pnpm-lock.yaml` con los rangos de [Better Auth](https://github.com/better-auth/better-auth/blob/v1.7.30/packages/better-auth/package.json) y de [su adaptador Prisma](https://github.com/better-auth/better-auth/blob/v1.7.30/packages/prisma-adapter/package.json) en la [versión publicada](https://github.com/better-auth/better-auth/releases/tag/v1.7.30).

| Dependencias resueltas | Rango que las admite | Manifiestos comprobados |
|---|---|---|
| Next.js 16.4.6 | `^16.0.0` | Biblioteca |
| React y React DOM 19.3.0 | `^19.0.0` | Biblioteca |
| pg 8.16.3 | `^8.0.0` | Biblioteca |
| Prisma y @prisma/client 7.10.1 | `^7.0.0` | Biblioteca y adaptador |

Las ocho comparaciones coinciden. El paquete declara las exportaciones `better-auth/next-js` y `better-auth/adapters/prisma`. La prueba de ejecución se documenta a continuación.

## Límites entre sesión y centro

1. Un servicio exclusivo del servidor valida la sesión y obtiene un identificador de usuario estable. Los modelos de identidad son `User`, `Account`, `Session` y `Verification`. La identidad pertenece a la plataforma. Una persona del expediente escolar puede existir sin cuenta.
2. El centro de la ruta sirve para solicitar acceso. M01-001 resolverá la membresía activa por usuario y centro, con sus roles locales vigentes. La consulta inicial necesita un acceso restringido por identidad antes de fijar el contexto institucional. El diseño de ese acceso queda pendiente. Una invitación debe fijar destinatario, centro y roles, caducar y consumirse una sola vez.
3. Tras autorizar la acción, el servidor fija el contexto local de la transacción y aplica los permisos del recurso. Véase [ADR 002](002-aislamiento-institucional.md). Suspender la membresía en A debe impedir la siguiente operación en A y conservar el acceso válido en B. Revocar la sesión debe bloquear ambos centros para esa sesión.

## Criterios de validación y alcance

Usar un proyecto desechable y datos sintéticos, sin copiar archivos de entorno ni acceder a bases persistentes. Mantener el cliente de la aplicación y sus migraciones intactos. Registrar versiones, resultados y errores saneados. Omitir cookies, tokens, contraseñas y enlaces de recuperación.

| Prueba | Criterio para avanzar |
|---|---|
| Dependencias | Resolver la versión exacta con pnpm 12.25.1 y peers estrictos. Revisar cambios transitivos, scripts y [avisos de seguridad](https://github.com/better-auth/better-auth/security/advisories). Mantener las políticas de instalación. |
| Next.js y Prisma | Compilar el manejador GET y POST con el cliente generado, comprobar tipos, lint y build sin secretos de producción. Probar PostgreSQL con las dos versiones de Node. El migrador crea los objetos de prueba y la aplicación usa permisos explícitos sin DDL. |
| Alta y sesión | Denegar registro público y acceso con correo sin verificar. Probar el alta autorizada sin reabrir el registro público. Validar sesión legítima, caducidad, cierre y revocación en la siguiente petición sin caché de sesión en cookie. |
| Recuperación | Simular entrega, rechazar enlaces caducados y reutilizados, evitar revelar cuentas existentes y comprobar que el cambio de contraseña invalida las sesiones previas. Ante un fallo simulado al guardar la contraseña, comprobar que el enlace no se consume, la contraseña anterior sigue vigente y las sesiones conservan su estado previo. |
| Separación institucional | La sesión identifica a la persona. Las pruebas de M01-001 deberán denegar una membresía ausente o revocada aunque la sesión siga vigente. M01-002 cubre las filas de prueba tras elegir el contexto. |

El [adaptador de esta versión](https://github.com/better-auth/better-auth/blob/v1.7.30/packages/prisma-adapter/src/prisma-adapter.ts) desactiva las transacciones por defecto. La [rutina de recuperación](https://github.com/better-auth/better-auth/blob/v1.7.30/packages/better-auth/src/utils/password.ts) agrupa el consumo del enlace, la revocación opcional y la escritura de la contraseña. Mantener `transaction: true` y `revokeSessionsOnPasswordReset: true` juntos. Reconsiderar la elección si requiere privilegios amplios, excepciones de instalación o impide revocar de inmediato.

## Evidencia y límites de M01-004

Sobre [fd4a516](https://github.com/z3nixcr/sicolonet/tree/fd4a516524edc5f82991e84166368b1d98bcedf5), el responsable ejecutó en Windows las ocho pruebas de autenticación y las seis de recuperación con Node.js 24.22.3 y 26.14.0, Prisma 7.10.1 y PostgreSQL 17.12. Las 28 comprobaciones pasaron. La instalación con pnpm 12.25.1 conservó las políticas de scripts y resolvió los peers estrictos. Se verificaron tipos, lint y compilación de Next.js 16.4.6 localmente con Node.js 26.14.0.

El [ensayo automatizado](../../scripts/auth-probe/run.sh) usa el cliente del proyecto en una copia temporal. Un trigger interrumpe la primera escritura de contraseña después de la revocación y el consumo del enlace. Una secuencia permite verificar que se alcanzó ese punto incluso tras revertir. La contraseña y la sesión originales sobreviven al fallo. El reintento con el mismo enlace cambia la contraseña y revoca las dos sesiones. Un tercer uso del enlace falla.

El alta se simula con una cuenta creada en la base de prueba y la entrega con un buzón en memoria. Se invocan GET y POST dentro del proceso. La coincidencia de estado y cuerpo públicos no evalúa diferencias de tiempo. Siguen pendientes la invitación real, las pruebas en navegador, el tratamiento de errores en producción y la autorización por membresía. Las tareas M00-012 y M00-013 del [backlog](../PRODUCT_BACKLOG.md) resolvieron las alertas de Effect y minimatch.

## M01-005 · Dependencia del proyecto

El proyecto fija `better-auth@1.7.30` y el lockfile incluye `@better-auth/prisma-adapter@1.7.30` como dependencia transitiva. El ensayo instala ese mismo árbol con `pnpm install --frozen-lockfile`. Al actualizar la biblioteca, revisar el cambio del lockfile y repetir las pruebas de sesión y recuperación en ambas versiones de Node.js.

## M01-006 · Esquema de identidad aprobado el 14 de diciembre de 2026

La aplicación y el ensayo comparten [un único esquema Prisma](../../prisma/schema.prisma). Se conservan los nombres de las cuatro tablas en `public` y los identificadores `String` del ensayo. Better Auth genera los identificadores en sus flujos. Quien inserte registros directamente con Prisma debe proporcionar el `id`.

| Modelo | Contrato |
|---|---|
| `User` | Cuenta global con correo único y `emailVerified` inicialmente falso. La membresía determina los roles en cada centro. |
| `Session` | Token único, fecha de caducidad e índice por usuario para localizar sus sesiones. |
| `Account` | La pareja `providerId` y `accountId` es única. El índice por usuario permite localizar sus credenciales. |
| `Verification` | El identificador está indexado y puede repetirse. La caducidad se registra en `expiresAt`. El modelo carece de clave foránea a `User`. |

**Correo.** Las altas y los cambios de correo deben eliminar espacios exteriores y convertir el valor a minúsculas antes de guardarlo. El esquema declara `email @unique`. Esta restricción por sí sola permite variantes de mayúsculas con la configuración habitual de PostgreSQL. M01-007 añade una restricción SQL que rechaza cadenas vacías, mayúsculas según `lower()` de PostgreSQL y espacios exteriores según el conjunto de caracteres que elimina `trim()` de JavaScript. La aplicación sigue siendo responsable de validar el formato y verificar la titularidad.

**Bajas.** Al borrar físicamente un usuario, las claves foráneas eliminan en cascada sus sesiones y cuentas de proveedor. La baja en un centro se gestiona mediante su membresía y conserva la identidad global, el acceso a otros centros y el historial escolar. La caducidad y la limpieza de verificaciones son independientes de estas cascadas.

Referencias de integración · [Next.js](https://better-auth.com/docs/integrations/next) · [Prisma](https://better-auth.com/docs/adapters/prisma) · [sesiones](https://better-auth.com/docs/concepts/session-management) · [opciones](https://better-auth.com/docs/reference/options).

## M01-007 · Permisos de la identidad global

La [migración](../../prisma/migrations/20261215000000_identity/migration.sql) exige que `sicolonet_migrator` cree las tablas en `public` dentro de una transacción. La aplicación puede leer e insertar filas en las cuatro tablas. Sus demás permisos se limitan a las operaciones del piloto.

| Tabla | Columnas actualizables | Borrado |
|---|---|---|
| User | emailVerified, updatedAt | Denegado |
| Account | password, updatedAt | Denegado |
| Session | expiresAt, updatedAt | Permitido |
| Verification | Ninguna | Permitido |

El historial de Prisma queda reservado al migrador y al administrador. El ensayo usa una secuencia y un trigger temporales para simular un fallo. Solo la secuencia de prueba requiere permisos adicionales. Para simular la caducidad de un enlace, el ensayo sustituye el registro en una transacción y conserva el identificador y el valor originales.

## M01-008 · Configuración del servidor

La [fábrica de autenticación](../../src/lib/auth/server.ts) se comparte con el ensayo. El servidor que la invoca conserva la instancia y proporciona la entrega de correo. Crear la instancia sin ese canal debe fallar antes de acceder a Prisma. El buzón en memoria, los usuarios sintéticos y la ruta de prueba solo existen en el ensayo. Nunca registrar los mensajes, enlaces ni tokens.

La [validación](../../src/lib/auth/config.ts) exige un origen canónico explícito y un secreto de 32 bytes representado por 64 dígitos hexadecimales. El formato permite detectar errores de configuración. La aleatoriedad depende del generador. Se rechazan listas adicionales de secretos y orígenes hasta acordar una política de rotación y confianza. Para HTTP local se exige desarrollo o pruebas. Sobre HTTPS se fuerza la marca Secure. Se conservan las comprobaciones de origen y CSRF de Better Auth.

El adaptador usa `getPrisma()` con transacciones y los permisos de M01-007. La recuperación revoca las sesiones al cambiar la contraseña. El ensayo comprueba los atributos de la cookie y la denegación de un cierre de sesión desde otro origen mediante solicitudes en memoria. Quedan pendientes las pruebas de navegador y transporte real.
