# Registro de decisiones arquitectónicas
Las decisiones registradas distinguen el diseño aprobado de la implementación disponible.

| ADR | Estado | Decisión, alternativas y consecuencias |
|---|---|---|
| 001 · Arquitectura | Directriz confirmada | Monolito modular inicial. Las transacciones locales simplifican matrícula y asistencia. Los contratos de módulo y revisiones de importaciones controlan el acoplamiento. Un despliegue independiente necesita una razón operativa verificable |
| [002 · Tenencia](adr/002-aislamiento-institucional.md) | Aprobado para el diseño inicial, sujeto a requisitos del piloto | Tablas compartidas con identificador, claves compuestas y seguridad por filas. Comparación detallada en ARCHITECTURE. Requiere pruebas con el pool real y ensayo de recuperación selectiva |
| 003 · Modelo escolar | Propuesto | Separar persona, cuenta, matrícula anual y colocación en grupo. Permite menores sin usuario, un tutor con varios menores y cambios de grupo sin perder historial. El colegio valida excepciones |
| 004 · Piloto | Propuesto | Priorizar matrícula → grupo → asistencia → resumen. Calificaciones y cobros se planifican después del piloto. Si el colegio condiciona su participación a uno de esos procesos, redefinir el corte antes de estimar |
| 005 · Libros financieros | Directriz confirmada | M08 representa cobros de la escuela. M16 representa la suscripción del centro a SicoloNet. Emisores, deudores, numeración, permisos, informes y ciclos de vida independientes |
| [006 · Autenticación del piloto](adr/006-autenticacion-del-piloto.md) | Aprobado para el piloto el 14 de diciembre de 2026 | Better Auth con Prisma y sesiones en PostgreSQL. M01-008 integró la configuración del servidor. Siguen pendientes las rutas públicas, las invitaciones y el envío real. El acceso institucional corresponde a M01-001. |
| [007 · Correo transaccional](adr/007-correo-transaccional.md) | Estrategia aprobada el 15 de diciembre de 2026 | Buzón en memoria para CI y Mailpit opcional para desarrollo local en M01-010. Presupuesto inicial de 0 USD de gasto adicional. La elección y activación del canal real requieren revisión. |
| [008 · Identidad, institución y membresía](adr/008-identidad-institucion-membresia.md) | Diseño aprobado el 28 de diciembre de 2026 en M01-014 | Cuenta global, persona por centro, membresía única con roles locales y autorización por operación. La consulta de identidad precede al contexto institucional dentro de una transacción. M01-017 integró el modelo y M01-001 y M01-019 probaron el acceso en PostgreSQL desechable. |
| [009 · Acceso institucional persistente](adr/009-acceso-institucional-persistente.md) | Aceptado para ensayos el 2 de enero de 2027 en M01-020 | Separar credenciales, limitar la autorización a una transacción y exigir alcance por recurso y auditoría atómica. M01-021 ensaya P1 y P2 en PostgreSQL desechable. Despliegue pendiente. |

Cada ADR aceptado registrará fecha, responsables, contexto, alternativas, decisión, consecuencias y evidencia de revisión. Reemplazar decisiones mediante un nuevo ADR y conservar el vínculo.
