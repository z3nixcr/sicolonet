# ADR 006 · Autenticación del personal del piloto

**Propuesta de M01-003 · 13 de diciembre de 2026.** El promotor confirmó que cada integrante de administración, secretaría y docencia tendrá un correo individual verificable. Autorizó evaluar Better Auth. La selección de la biblioteca y del canal de entrega sigue abierta.

## Decisión propuesta

Probar Better Auth 1.7.30 con el adaptador de Prisma, sesiones en PostgreSQL y el App Router de Next.js. Empezar con cuentas de personal por invitación y probar correo verificado y contraseña. La prueba usará buzones simulados. El envío real exige acordar canal, coste, tratamiento de datos y recuperación antes del piloto.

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

Las ocho comparaciones coinciden. El paquete declara las exportaciones `better-auth/next-js` y `better-auth/adapters/prisma`. Quedan por demostrar la resolución transitiva, el cliente generado de SicoloNet, los permisos SQL y el funcionamiento en Node.js 24.22.3 y 26.14.0. El esquema actual carece de modelos de identidad.

## Límites entre sesión y centro

1. Un servicio exclusivo del servidor valida la sesión y obtiene un identificador de usuario estable. Los modelos de identidad previstos son User, Account, Session y Verification. La identidad pertenece a la plataforma. Una persona del expediente escolar puede existir sin cuenta.
2. El centro de la ruta sirve para solicitar acceso. M01-001 resolverá la membresía activa por usuario y centro, con sus roles locales vigentes. La consulta inicial necesita un acceso restringido por identidad antes de fijar el contexto institucional. El diseño de ese acceso queda pendiente. Una invitación debe fijar destinatario, centro y roles, caducar y consumirse una sola vez.
3. Tras autorizar la acción, el servidor fija el contexto local de la transacción y aplica los permisos del recurso. Véase [ADR 002](002-aislamiento-institucional.md). Suspender la membresía en A debe impedir la siguiente operación en A y conservar el acceso válido en B. Revocar la sesión debe bloquear ambos centros para esa sesión.

## Prueba necesaria antes de adoptar la biblioteca

Usar un proyecto desechable y datos sintéticos, sin copiar archivos de entorno ni acceder a bases persistentes. Mantener el cliente de la aplicación y sus migraciones intactos. Registrar versiones, resultados y errores saneados. Omitir cookies, tokens, contraseñas y enlaces de recuperación.

| Prueba | Criterio para avanzar |
|---|---|
| Dependencias | Resolver la versión exacta con pnpm 12.25.1 y peers estrictos. Revisar cambios transitivos, scripts y [avisos de seguridad](https://github.com/better-auth/better-auth/security/advisories). Mantener las políticas de instalación. |
| Next.js y Prisma | Compilar el manejador GET y POST con el cliente generado, comprobar tipos, lint y build sin secretos de producción. Probar PostgreSQL con las dos versiones de Node. El migrador crea los objetos de prueba y la aplicación usa permisos explícitos sin DDL. |
| Alta y sesión | Denegar registro público y acceso con correo sin verificar. Probar el alta autorizada sin reabrir el registro público. Validar sesión legítima, caducidad, cierre y revocación en la siguiente petición sin caché de sesión en cookie. |
| Recuperación | Simular entrega, rechazar enlaces caducados y reutilizados, evitar revelar cuentas existentes y comprobar que el cambio de contraseña invalida las sesiones previas. Ante un fallo simulado al guardar la contraseña, comprobar que el enlace no se consume, la contraseña anterior sigue vigente y las sesiones conservan su estado previo. |
| Separación institucional | La sesión identifica a la persona. Las pruebas de M01-001 deberán denegar una membresía ausente o revocada aunque la sesión siga vigente. M01-002 cubre las filas de prueba tras elegir el contexto. |

El [adaptador de esta versión](https://github.com/better-auth/better-auth/blob/v1.7.30/packages/prisma-adapter/src/prisma-adapter.ts) desactiva las transacciones por defecto. La [rutina de recuperación](https://github.com/better-auth/better-auth/blob/v1.7.30/packages/better-auth/src/utils/password.ts) agrupa el consumo del enlace, la revocación opcional y la escritura de la contraseña. En la prueba se propone habilitar `transaction: true` y `revokeSessionsOnPasswordReset: true` y comprobar el resultado en PostgreSQL. Reconsiderar la elección si requiere privilegios amplios, excepciones de instalación o impide revocar de inmediato. El responsable del proyecto decidirá la adopción con los resultados.

Referencias de integración · [Next.js](https://better-auth.com/docs/integrations/next) · [Prisma](https://better-auth.com/docs/adapters/prisma) · [sesiones](https://better-auth.com/docs/concepts/session-management) · [opciones](https://better-auth.com/docs/reference/options).
