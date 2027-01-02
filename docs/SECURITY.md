# Seguridad y operación

El [ADR 006](adr/006-autenticacion-del-piloto.md) recoge la elección de Better Auth para el piloto. El módulo de servidor exige un origen explícito, un secreto privado y una función de entrega de correo. Las rutas públicas y el canal de correo real siguen pendientes. Los controles siguientes son criterios de aceptación para la aplicación.

Antes de incorporar personal, verificar el canal de correo individual y el presupuesto según el [ADR 007](adr/007-correo-transaccional.md). Invitaciones de un solo uso, con expiración, centro y rol fijados por el emisor autorizado. Limitar intentos y auditar concesión y revocación de privilegios. Exigir autenticación reforzada para administradores privilegiados antes de producción.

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

## Correo de autenticación

Criterios de aceptación previos a la apertura de rutas públicas.

- Separar credenciales y destinatarios por entorno. Usar únicamente datos sintéticos en desarrollo y CI. Restringir el buzón local al equipo de desarrollo y desactivar todo reenvío.
- Comprobar que el origen del enlace coincide con el configurado. Exigir caducidad y uso único. Probar enlaces vencidos y reutilizados, incluido el caso de entrega tardía.
- En recuperación, evitar que el estado, cuerpo o tiempo de respuesta revelen si una cuenta existe. Medir las diferencias con el canal lento o caído. Limitar solicitudes por cuenta y origen sin bloquear el acceso legítimo.
- Acotar intentos y espera ante fallos transitorios. Evitar duplicados y detener los reintentos al caducar el enlace. Ante un resultado incierto, comprobar el estado antes de reenviar. Si el canal carece de esa capacidad y de deduplicación, evitar el reenvío automático.
- Registrar solo identificadores de operación independientes del token, resultado y tiempos. Excluir direcciones, enlaces, tokens, credenciales, cuerpos y respuestas sin filtrar del proveedor. Revisar también los registros de acceso y las trazas de errores.

## Revisión del acceso institucional

El [ADR 009](adr/009-acceso-institucional-persistente.md) se aceptó para ensayos en PostgreSQL desechable. Para revisar la separación de roles y la auditoría, aplicar la [matriz P1 a P10](DATABASE.md#pruebas-propuestas-para-m01-020). Registrar los resultados sin copiar secretos ni datos personales.

- **Operación.** Identificar quién puede aprovisionar cada credencial y quién puede solicitar su retirada. Revisar permisos efectivos con conexiones nuevas y comprobar qué ocurre con las ya abiertas. El control de salud del contenedor no demuestra que un cliente pueda autenticarse.
- **Observabilidad.** Revisar las trazas de consultas lentas y errores, incluidos los [parámetros de PostgreSQL](https://www.postgresql.org/docs/17/runtime-config-logging.html) `log_parameter_max_length` y `log_parameter_max_length_on_error`. Una prueba solo pasa si los marcadores sintéticos quedan fuera de todos los destinos de registro.
- **Responsabilidad.** Separar la autorización de una operación, la evidencia duradera del cambio confirmado y el diagnóstico técnico. Restringir quién consulta cada registro. La limpieza del ámbito temporal nunca debe eliminar el historial de auditoría.

## Referencias

El [ADR 002](adr/002-aislamiento-institucional.md) recoge la decisión de aislamiento aprobada para el diseño inicial y las verificaciones pendientes de lectura, escritura, reutilización de conexión y recuperación selectiva.

Referencias de diseño: [Next.js, Authentication](https://nextjs.org/docs/app/guides/authentication) y [PostgreSQL, Row Security Policies](https://www.postgresql.org/docs/18/ddl-rowsecurity.html).
