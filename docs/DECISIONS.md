# Registro de decisiones arquitectónicas
Estado inicial de los ADR. La selección de versiones, costes, proveedor de identidad, almacenamiento y alojamiento requiere evidencia posterior al inventario.

| ADR | Estado | Decisión, alternativas y consecuencias |
|---|---|---|
| 001 · Arquitectura | Directriz confirmada | Monolito modular inicial. Las transacciones locales simplifican matrícula y asistencia. Los contratos de módulo y revisiones de importaciones controlan el acoplamiento. Un despliegue independiente necesita una razón operativa verificable |
| [002 · Tenencia](adr/002-aislamiento-institucional.md) | Aprobado para el diseño inicial, sujeto a requisitos del piloto | Tablas compartidas con identificador, claves compuestas y seguridad por filas. Comparación detallada en ARCHITECTURE. Requiere pruebas con el pool real y ensayo de recuperación selectiva |
| 003 · Modelo escolar | Propuesto | Separar persona, cuenta, matrícula anual y colocación en grupo. Permite menores sin usuario, un tutor con varios menores y cambios de grupo sin perder historial. El colegio valida excepciones |
| 004 · Piloto | Propuesto | Priorizar matrícula → grupo → asistencia → resumen. Calificaciones y cobros se planifican después del piloto. Si el colegio condiciona su participación a uno de esos procesos, redefinir el corte antes de estimar |
| 005 · Libros financieros | Directriz confirmada | M08 representa cobros de la escuela. M16 representa la suscripción del centro a SicoloNet. Emisores, deudores, numeración, permisos, informes y ciclos de vida independientes |
| [006 · Autenticación del piloto](adr/006-autenticacion-del-piloto.md) | Evaluación autorizada, adopción pendiente | Better Auth 1.7.30 con Prisma y sesiones en PostgreSQL. Comprobar en un entorno desechable las sesiones, la revocación y el alta por invitación antes de adoptar. El acceso institucional se resuelve en M01-001. |

Cada ADR aceptado registrará fecha, responsables, contexto, alternativas, decisión, consecuencias y evidencia de revisión. Reemplazar decisiones mediante un nuevo ADR y conservar el vínculo.
