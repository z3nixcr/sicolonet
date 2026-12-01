# Estrategia de calidad
Cada historia define actor, precondición, acción y resultado observable. Cada prueba se vincula a una tarea y registra revisión, comando o procedimiento, entorno y resultado: superada, fallida, bloqueada u omitida con causa.

| Nivel | Casos y evidencia |
|---|---|
| Unitario | Vigencia de matrícula, fechas de periodo, resolución de permisos, transición de estados y cálculo de faltas sobre datos deterministas |
| Integración | PostgreSQL real, Prisma y rol de aplicación. Crear dos instituciones con iguales códigos internos, probar altas válidas, duplicados, FK compuestas, rollback, RLS, contexto ausente y conexión reutilizada |
| Concurrencia | Dos envíos equivalentes producen un registro. Dos correcciones distintas no se sobrescriben silenciosamente. Revocar membresía entre apertura de una pantalla y guardado |
| E2E | Secretaría configura y matricula, docente pasa lista en móvil, dirección consulta. Incluir cambio de institución por un usuario con roles distintos, sesión caducada y corrección auditada |
| Autorización y seguridad | Positivo y denegado por actor, operación, institución y relación. Probar lectura/lista/mutación/exportación, acceso familiar revocado, validación de entrada y respuestas sin datos sensibles |
| UX y accesibilidad | Teclado, foco visible, etiquetas y errores anunciados, contraste y estados que no dependen solo del color. Medir lista de 30 alumnos en dispositivo y red del piloto |
| Recuperación | Migrar desde una versión anterior sobre datos representativos, restaurar copia y conciliar conteos y relaciones tras recuperación |
| Regresión | Por cada fallo corregido, añadir o ampliar la prueba más cercana que lo detecte. Ejecutar flujo crítico antes del despliegue |

**Ejemplo de aceptación de M06.** Dado un docente asignado al grupo A y una alumna matriculada ese día, al marcar ausencia y recibir confirmación debe aparecer una única ausencia en el resumen. Con el mismo usuario y un grupo ajeno, el servidor deniega la operación y no cambia marcas. Una segunda solicitud equivalente deja intacto el conteo.

**Revisión e integración.** Una rama y una intención por tarea. Revisar contratos, diff, permisos, accesibilidad, consistencia y migraciones. Adjuntar resultados de pruebas y estados pendientes. Registrar decisiones relevantes y actualizar estado. Un revisor comprueba criterios antes de proponer commit y PR. Commit y push requieren aprobación. Integración a main a través de PR.
