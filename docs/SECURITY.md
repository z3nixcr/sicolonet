# Seguridad y operación

El [ADR 006](adr/006-autenticacion-del-piloto.md) recoge la elección de Better Auth para el piloto. El módulo de servidor exige un origen explícito, un secreto privado y una función de entrega de correo. Las rutas públicas y el canal de correo real siguen pendientes. Los controles siguientes son criterios de aceptación para la aplicación.

Antes del piloto, acordar costes y un canal verificado de invitación y recuperación para los correos individuales del personal. Invitaciones de un solo uso, con expiración, centro y rol fijados por el emisor autorizado. Limitar intentos y auditar concesión y revocación de privilegios. Exigir autenticación reforzada para administradores privilegiados antes de producción.

| Superficie | Control y comprobación de aceptación |
|---|---|
| Sesión | Cookies seguras y HttpOnly en producción, caducidad, revocación, rotación y comprobación de membresía vigente en cada operación sensible |
| Acción o endpoint | Validación de estructura en el servidor y permiso por operación y por recurso. Un docente está limitado a su asignación vigente y un tutor al vínculo autorizado |
| IDOR y datos cruzados | Filtrar listados y agregados, proteger también búsquedas, descargas, exportaciones y jobs. Un identificador válido de otro centro devuelve una respuesta sin datos identificables |
| CSRF, XSS e inyección | Mutaciones con comprobación de origen/token según transporte y sesión. Mostrar entradas como texto, sanear HTML enriquecido si se habilita y usar consultas parametrizadas. Revisar usos de SQL directo |
| Documentos | Almacenamiento privado, acceso mediado por autorización, enlaces breves solo después del control y registro de descargas críticas. Probar pérdida del permiso |
| Auditoría y observabilidad | Registrar cambios de rol, matrícula, correcciones, exportaciones y accesos de soporte con actor, objeto, momento y resultado. Restringir edición y lectura del registro y no guardar secretos ni contenido del expediente en logs |
| Administración SaaS | Privilegio global independiente. La operación de alta asigna un administrador institucional. Cualquier acceso de soporte a datos escolares requiere concesión explícita, limitada y auditable |
| Entornos y secretos | Inyectar secretos por entorno, rotarlos y separar credenciales de aplicación, copia y migración. Datos ficticios o anonimizados fuera de producción |
| Continuidad | Copias cifradas, acceso separado y restauración ensayada en un entorno aislado. Objetivos provisionales de pérdida ≤24 h y recuperación ≤8 h sujetos a coste y aceptación del centro. Verificar integridad y reconstrucción de un centro en presencia del segundo |
| Datos de menores | Inventariar finalidad, campos mínimos, autorización del tutor, retención y acceso a salud. Validar requisitos jurisdiccionales y contractuales antes del piloto real |

El [ADR 002](adr/002-aislamiento-institucional.md) recoge la decisión de aislamiento aprobada para el diseño inicial y las verificaciones pendientes de lectura, escritura, reutilización de conexión y recuperación selectiva.

Referencias de diseño: [Next.js, Authentication](https://nextjs.org/docs/app/guides/authentication) y [PostgreSQL, Row Security Policies](https://www.postgresql.org/docs/18/ddl-rowsecurity.html).
