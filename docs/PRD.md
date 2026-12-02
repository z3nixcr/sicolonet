# Producto y alcance
**Confirmado por el promotor.** SicoloNet será un SaaS para instituciones educativas, con mercado inicial en Guinea Ecuatorial, interfaz inicial en español y operación institucional independiente. Identidad, calendario, estructura, evaluación, idioma y moneda deben admitir configuración. Los 18 módulos del roadmap forman la visión de producto.

**Problema que se busca resolver.** Cuando admisión, listas de clase y asistencia se mantienen por separado, una corrección en secretaría puede tardar en llegar al docente. La hipótesis del piloto es que una matrícula única y trazable reducirá esa conciliación. Medir la situación inicial con el centro antes de atribuir ahorros.

**Primer resultado.** Secretaría da de alta a un alumno, lo matricula y lo asigna a un grupo. El docente ve la lista actualizada, registra asistencia y dirección consulta las ausencias del día. Un segundo centro puede usar sus propios cursos, calendario y códigos en la misma instalación.

| Persona | Necesidad y acción principal |
|---|---|
| Administración SaaS | Provisionar el centro y designar su administrador mediante una operación restringida |
| Propietario y administrador escolar | Configurar el centro, delegar permisos y supervisar actividad según atribuciones |
| Secretaría | Identificar al alumno, vincular tutores, tramitar solicitudes y formalizar matrícula |
| Dirección académica | Organizar grupos, asignar docencia y consultar asistencia. En la ampliación aprueba actas y boletines |
| Docente | Registrar y corregir asistencia en los grupos asignados |
| Estudiante y tutor | En una entrega posterior, consultar datos propios o del menor cuyo vínculo esté autorizado |
| Finanzas y RR. HH. | En entregas posteriores, gestionar cobros del centro y expedientes laborales dentro de sus respectivos permisos |

**MVP propuesto.** Alta asistida del centro y primer administrador, sesión y revocación, membresías, sedes, año y periodo, curso, turno y grupo, asignatura y asignación docente, ficha mínima del alumno y contacto del tutor, solicitud interna sencilla y matrícula anual, lista de clase, asistencia por sesión de asignatura, corrección auditada y resumen por materia y trimestre. Portales mínimos de secretaría, docente y dirección. Acceso por invitación y recuperación con un canal aprobado antes del piloto. Una admisión puede referenciar a una persona sin cuenta de usuario.

**Después del piloto.** Autoservicio familiar y estudiantil, listas de espera, documentos de identidad digitalizados, boletines, cobros y recibos, mensajería externa e importaciones masivas. Un centro que requiera alguno de estos elementos para sustituir su proceso actual obligará a revisar el alcance del piloto.

**Requisitos de uso.** Formularios en español, mensajes accionables, navegación por teclado, etiquetas explícitas, estados de guardado y reintento, visualización móvil y fechas según el centro. Reducir los datos cargados en el listado de clase. Probar una desconexión durante el guardado y una sesión expirada. Acordar qué datos personales son imprescindibles antes de recogerlos.

**Criterios propuestos de éxito.** Ejecutar el recorrido completo con dos centros de estructuras distintas. Un reenvío de matrícula o asistencia tiene un único efecto. Cero lecturas o escrituras cruzadas en la matriz de aislamiento. Un docente puede pasar lista a 30 alumnos en tres minutos en el móvil de prueba. Medir tiempo desde la apertura hasta la confirmación y registrar dispositivo y red. Dirección reconcilia el resumen con la lista nominal. Secretaría y un docente del piloto completan el recorrido sin intervención técnica. Estos son objetivos de aceptación, pendientes de validación con el colegio.

**Preguntas de descubrimiento.** ¿Qué personas recibirán en el centro el permiso para formalizar altas y traslados? ¿Cómo se verifica quién puede consultar el expediente de un menor? ¿Qué periodos de conservación, documentos y formatos exige el centro? ¿Qué conexión, dispositivo, tamaño de clase y volumen de alumnado representan al piloto? Recoger formularios anonimizados y ejemplos de excepciones. Confirmar obligaciones aplicables y lugar de alojamiento antes de utilizar datos reales.

## F0-002 · Ciclo escolar del piloto

Requisitos indicados por el promotor para el MVP. El centro podrá configurar su calendario. Los casos son ficticios y quedan pendientes de contraste con secretaría.

| Aspecto | Regla inicial o decisión pendiente | Consecuencia para el producto |
|---|---|---|
| Año escolar y periodos | Tres trimestres por defecto. Cada centro define sus fechas y puede utilizar otra estructura | Determina qué matrícula y lista corresponden a la fecha consultada |
| Alta y corrección de matrícula | El administrador puede delegar en secretaría el permiso para formalizar altas. Se registra quién confirma y la fecha efectiva | Determina los permisos y el momento en que el alumno aparece en la lista |
| Unidad de asistencia | El docente pasa lista por sesión impartida de su asignatura. Dos clases de la misma materia el mismo día pueden tener listas distintas | Determina cuántas marcas puede recibir un alumno al día y cómo se calcula una ausencia |
| Cambio de grupo | Una persona con permiso delegado confirma el traslado a una sección con plaza y registra la fecha efectiva | Permite reconstruir la asistencia histórica y evitar contar dos veces al alumno |
| Matrícula simultánea | Un programa por alumno, centro y año académico en el MVP. Ejemplo: ESBA, curso 4.º, con un turno elegido entre mañana, tarde y noche. Confirmar qué turnos ofrece cada curso | Determina el criterio de duplicado y si la matrícula debe distinguir programa |

### Secciones, turnos y orden de matrícula

Cada centro configura las secciones de cada curso para el año académico, el turno de cada sección y su cupo. Por ejemplo, en 4.º de ESBA el centro podría ofrecer A y B por la mañana, C y D por la tarde y E por la noche. Las letras identifican al grupo de alumnos. El aula física se podrá gestionar por separado.

La familia elige un turno con plazas. La disponibilidad del turno es la suma de las plazas libres de sus secciones. Si A está llena y B conserva una plaza, mañana sigue disponible. Elegir tarde consume una plaza de tarde aunque mañana tenga huecos. Cuando todas las secciones de un turno están llenas, se ofrecen únicamente los demás turnos con disponibilidad. Si se agotan todos, secretaría ve el estado «sin plazas» y la matrícula queda sin asignar hasta que haya una opción aceptada.

Si la familia no indica preferencia y hay plazas, el sistema propone mañana. Secretaría o el personal autorizado confirma el turno al registrar la matrícula. Si la familia elige tarde o noche, se confirma ese turno si tiene cupo.

El FIFO se aplica al registrar la matrícula para una misma oferta de curso o programa y turno. Cada petición de matrícula recibe un orden estable en ese momento. Si dos alumnos compiten por la última plaza, la obtiene el primero registrado. Una consulta de disponibilidad o un borrador no reserva plaza.

El centro configura el orden de llenado de las secciones para cada curso y turno del año académico. Al confirmar una matrícula, se asigna la primera sección con plaza en ese orden. Si 4.º de ESBA de mañana tiene el orden A, B, la última plaza de A se ocupa antes de asignar la siguiente matrícula a B.

### Casos para recorrer con secretaría

| Caso | Recorrido con datos ficticios | Evidencia que se pide al centro |
|---|---|---|
| 1. Alta ordinaria | Matricular a A-01 en 4.º de ESBA, turno de mañana, grupo A. Registrar presencia en Matemáticas y ausencia en Lengua el mismo día. Consultar el resumen del trimestre | Comprobar que solo Lengua acumula una falta y que una sesión aún sin registrar queda pendiente |
| 2. Traslado con una ausencia previa | A-01 faltó a Lengua el día 10 en A (mañana) y pasa a C (tarde) el día 11. Consultar las listas de ambos grupos en las dos fechas | Verificar qué grupo conserva la falta del día 10, desde cuándo puede marcar el nuevo docente y quién corrige un traslado mal fechado |
| 3. Segunda inscripción en el mismo año | Reenviar la misma solicitud y después presentar otra para un segundo programa. Comprobar los dos resultados por separado | El reenvío recupera la matrícula vigente. La segunda solicitud no genera otra matrícula activa. Un traslado se tramita sobre la existente |

**Comprobación de cupos.** Partir de una plaza libre en B de mañana, dos en C de tarde y una en E de noche, con las demás secciones llenas. La primera familia elige tarde: quedan 1, 1 y 1 plazas respectivamente. La segunda elige mañana: quedan 0, 1 y 1. Para la tercera solo están disponibles tarde y noche. Si dos solicitudes válidas compiten por la última plaza del mismo turno, solo la primera en el orden registrado la obtiene. La otra familia puede elegir entre los turnos disponibles.

**Cierre de la validación.** Registrar el centro o su alias, el cargo del representante, la fecha, las respuestas y el resultado de cada caso (aceptado, corregido o pendiente). Incorporar las correcciones antes de cerrar F0-002. Se pueden usar formularios anonimizados o una descripción del procedimiento. La validación institucional sigue pendiente.
