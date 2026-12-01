# Diseño lógico inicial
Modelo candidato. Contrastar con el esquema y el historial de migraciones reales. Cada relación institucional que se menciona a continuación incluye tenant_id en ambos extremos. Las identidades personales institucionales pueden existir sin cuenta de acceso.

| Dominio | Entidades y cardinalidad principal | Regla |
|---|---|---|
| Plataforma | User 1:N Membership N:1 Tenant. User puede tener sesiones e invitaciones según el proveedor | Única membresía por (tenant_id, user_id). Suspenderla revoca ese ámbito |
| Autorización | Membership N:M TenantRole vía MembershipRole. TenantRole N:M Permission. PlatformGrant referencia a User | Varios roles institucionales por membresía. Privilegios SaaS separados |
| Institución | Tenant 1:N Campus, AcademicYear y EducationLevel. AcademicYear 1:N Period | Periodos dentro del año. Política de solapamiento según el tipo. Zona horaria y región por centro |
| Personas | Person tiene, según funciones, StudentProfile, GuardianProfile o TeacherProfile. GuardianLink une estudiante y tutor N:M | Person por centro. Un vínculo opcional Person–Membership permite acceso personal. Vigencia y alcance del vínculo familiar son explícitos |
| Admisión y matrícula | Application → Person y AcademicYear. Enrollment → StudentProfile, AcademicYear, programa y curso. Solicitud origen opcional | Formalizar la misma solicitud una sola vez. Conservar fechas de ingreso, baja y corrección |
| Docencia | ClassGroup → Campus, AcademicYear, curso y turno ofrecido. GroupPlacement → Enrollment y ClassGroup. TeachingAssignment → TeacherProfile, Subject y ClassGroup | Vigencia por intervalo. Comprobar mismo año en colocaciones. Cada sección identifica su letra, turno y cupo dentro de la oferta del curso y año. Una colocación activa en el turno elegido. Un traslado cierra la anterior y conserva la historia |
| Asistencia | AttendanceSession → TeachingAssignment. AttendanceMark → AttendanceSession y GroupPlacement | Una sesión por clase impartida, identificada por la asignación y la ocurrencia de la clase (fecha y franja o inicio). Una marca por sesión y colocación. La fecha debe caer durante la vigencia de la matrícula, colocación y asignación docente |
| Trazabilidad | AuditEvent → Tenant y actor. Conservar operación, referencia de recurso, fecha, resultado y correlación | Acceso restringido. Escritura transaccional en cambios críticos. Minimizar datos personales |

### Vinculación institucional y autorización
```mermaid
erDiagram
  USER ||--o{ MEMBERSHIP : participa
  TENANT ||--o{ MEMBERSHIP : admite
  MEMBERSHIP ||--o{ MEMBERSHIP_ROLE : recibe
  TENANT_ROLE ||--o{ MEMBERSHIP_ROLE : asigna
  MEMBERSHIP o|--o| PERSON : identifica
  TENANT ||--o{ PERSON : registra
```

### De matrícula a asistencia
```mermaid
erDiagram
  STUDENT_PROFILE ||--o{ ENROLLMENT : formaliza
  ACADEMIC_YEAR ||--o{ ENROLLMENT : abarca
  ENROLLMENT ||--o{ GROUP_PLACEMENT : conserva
  CLASS_GROUP ||--o{ GROUP_PLACEMENT : agrupa
  CLASS_GROUP ||--o{ TEACHING_ASSIGNMENT : recibe
  SUBJECT ||--o{ TEACHING_ASSIGNMENT : identifica
  TEACHING_ASSIGNMENT ||--o{ ATTENDANCE_SESSION : imparte
  ATTENDANCE_SESSION ||--o{ ATTENDANCE_MARK : contiene
  GROUP_PLACEMENT ||--o{ ATTENDANCE_MARK : recibe
```

**Claves e índices.** Identificador estable por registro. Restricción UNIQUE (tenant_id, id) en padres referenciados y FK (tenant_id, parent_id) en tablas hijas. En asistencia, propagar group_id en ambas referencias o aplicar una restricción equivalente para impedir asociar una sesión y una colocación de grupos distintos. Índices iniciales de búsqueda por (tenant_id, academic_year_id, estado), por (tenant_id, group_id, fecha) y por (tenant_id, actor_id, instante). Revisar planes con datos representativos. Fechas escolares como fechas locales y marcas de auditoría como instantes UTC. La unicidad del número de expediente se define por centro. No usar nombre o email de un familiar como clave del alumno.

**Concurrencia.** Clave de idempotencia vinculada a la operación y al centro o restricción natural equivalente. Controlar edición concurrente con versión y conflicto explícito. En el MVP se admite una matrícula activa por alumno, centro y año escolar. Verificar esa política también ante solicitudes concurrentes y conservar el historial de las matrículas cerradas.

**Adjudicación de plazas propuesta.** Al recibir la petición de registro de matrícula del personal autorizado, guardar el turno confirmado y su orden de registro para la oferta correspondiente. La propuesta inicial de turno en pantalla no consume cupo. Atender las solicitudes de un mismo centro, sede, curso, año y turno en ese orden, incluso si dos operadores confirman a la vez. Cada sección tiene una posición única dentro de la oferta y turno del año académico. La adjudicación selecciona la primera sección con cupo en el orden configurado, comprueba su vigencia y confirma matrícula, colocación y auditoría en una transacción. Un reintento recupera el resultado anterior. Si un traslado no consigue plaza de destino, se conserva la colocación de origen. La fecha efectiva determina la ocupación de ambas secciones.

**Ampliaciones.** M07 AssessmentPolicyVersion, Assessment, Score, PublishedReport. M08 SchoolInvoice, SchoolInvoiceLine, SchoolPayment y PaymentAllocation para pagos parciales. Guardar importe decimal exacto y moneda; las asignaciones deben respetar saldo, centro y moneda. M16 SaaSPlan, Subscription, Entitlement y SaaSInvoice tienen libro, permisos y numeración propios. La institución es cliente en M16 y emisor escolar en M08. Un informe financiero escolar solo agrega movimientos M08.

**Documentos y migraciones.** Cuando se incorporen adjuntos, registrar propietario, centro, tipo, clasificación, tamaño y referencia privada al objeto. Conservar acceso controlado y revocable. Inventariar historial Prisma y diferencias reales antes de construir una línea base. Revisar SQL, crear estructura aditiva, rellenar por lotes, verificar conteos e integridad, activar restricciones y retirar campos antiguos únicamente tras aprobación y prueba de restauración. Ensayar contra una copia anonimizada o datos sintéticos representativos; nunca ejecutar migraciones desde una petición web.
