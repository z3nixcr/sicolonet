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

**Aceptación de cupos M03/M05.** Probar una elección voluntaria de tarde cuando queda plaza de mañana y un curso completo. En un turno con orden A, B, dejar una plaza en A y dos en B. Confirmar dos matrículas en orden y comprobar que la primera ocupa A y la segunda B. Repetir con ambas secciones vacías y orden B, A para comprobar que el centro controla la prioridad. Sin preferencia declarada, verificar que se propone mañana si tiene cupo y que consultar esa propuesta conserva las plazas disponibles hasta la confirmación del personal autorizado. Para la última plaza de una misma oferta y turno, procesar dos peticiones de matrícula con orden de registro conocido y verificar que la primera obtiene la plaza aunque se reintente la segunda. Comprobar que un reenvío no consume otro cupo, que un traslado fallido conserva el origen y que otra institución con las mismas letras mantiene sus plazas.

**Ejemplo de aceptación de M06.** Una alumna de 4.º de ESBA está presente en Matemáticas y ausente en Lengua. El informe trimestral cuenta una falta en Lengua y cero en Matemáticas. Una sesión sin lista figura pendiente. Dos clases de Lengua del mismo día admiten marcas independientes. Un docente asignado solo a Matemáticas carece de permiso para modificar Lengua en el mismo grupo. Con el mismo usuario y un grupo ajeno, el servidor deniega la operación y no cambia marcas. Una segunda solicitud equivalente deja intacto el conteo.

**Revisión e integración.** Una rama y una intención por tarea. Revisar contratos, diff, permisos, accesibilidad, consistencia y migraciones. Adjuntar resultados de pruebas y estados pendientes. Registrar decisiones relevantes y actualizar estado. Un revisor comprueba criterios antes de proponer commit y PR. Commit y push requieren aprobación. Integración a main a través de PR.
