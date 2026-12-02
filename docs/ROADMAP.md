# Roadmap y catálogo priorizado
Confirmado: catálogo M00–M17. Propuestas: prioridades, cortes y dependencias. P0 indica una parte imprescindible para el piloto, P1 una ampliación prioritaria tras validarlo, P2 una entrega según demanda y P3 una capacidad que requiere justificación. Una dependencia se refiere al contrato indicado. Los portales e informes se pueden entregar en cortes verticales.

| Módulo | Prioridad y alcance | Dependencias funcionales |
|---|---|---|
| M00 Fundamentos | P0. Estructura, Docker, configuración, convenciones, pruebas, CI y documentación | Inventario real |
| M01 Identidad y aislamiento | P0. Cuenta, sesión, invitación, recuperación, institución, membresía, roles, contexto y auditoría | M00 |
| M02 Configuración | P0. Sede, niveles, cursos y turnos ofrecidos, año con tres trimestres configurables, zona horaria e idioma. Después calendario avanzado, imagen y políticas | M01 |
| M03 Admisión y matrícula | P0 solicitud interna, elección de turno disponible y matrícula por orden de llegada. P1 admisión pública, espera, revisión documental y renovación | M02 y perfiles de M04. La adjudicación requiere secciones y cupos del corte inicial de M05 |
| M04 Estudiantes y familias | P0 ficha, vínculos y contactos. P1 documentos, traslados, bajas y consultas históricas | M01 para fichas. Consulta M03/M05 para trayectoria |
| M05 Organización académica | P0 secciones con cupo por turno, asignaturas, perfiles docentes y asignaciones por materia y grupo. P1 planificación detallada de asignaturas, aulas, horarios, cargas, planificación y sustituciones | M02 y personas M04. Colocación en grupo requiere matrícula M03 |
| M06 Asistencia | P0 lista por sesión de asignatura, presentes, ausencias, retrasos, corrección y resumen por materia y trimestre con consulta diaria. P1 justificantes y alertas | M03 y M05. Entrega de avisos por M09 |
| M07 Evaluación | P1 políticas versionadas, actividades, pesos, notas, actas, boletines, certificados y recomendación de promoción | M02, M03 y M05. M03 registra matrícula del nuevo año |
| M08 Finanzas escolares | P1 tarifas, facturas, cobros, recibos, parciales, becas, descuentos, saldos y conciliación | M02, M03 y M04. Proveedor externo por M17 cuando esté autorizado |
| M09 Comunicación | P1 anuncios, bandeja interna, plantillas, recordatorios y comunicación familiar. Canales externos en otro corte | M01 y destinatarios de M04/M05 |
| M10 Portales | P0 vistas de secretaría, docente y dirección. P1 estudiante, tutor, finanzas, propietario y ampliación administrativa | M01 y el módulo que expone cada acción |
| M11 Recursos humanos | P2 contratos, puestos, asistencia, licencias, vacaciones y evaluación. Nómina condicionada a reglas locales | M01, M02 y personas de M04 |
| M12 Biblioteca e inventario | P2 catálogo, préstamos, multas, equipos, mantenimiento, compras y proveedores | M01, M02 y prestatarios de M04. M08 para cargos |
| M13 Servicios complementarios | P2 transporte, rutas, comedor, salud, disciplina, incidencias y actividades | M02/M04. M08 para cobros y controles específicos para salud |
| M14 LMS | P2 materiales, tareas, entregas, evaluación digital, foros y progreso. Videoconferencia según necesidad | M03/M05. M07 solo al publicar notas oficiales |
| M15 Informes y analítica | P0 resumen operativo junto a M06. P1 indicadores, tendencias, paneles y exportaciones PDF, Excel y CSV con permisos | Contratos de lectura de cada dominio. Finanzas académicas se consulta en M08 |
| M16 Administración SaaS | P0 alta asistida y asignación del primer administrador. P1 planes, derechos de uso y soporte. Facturación SaaS, pruebas y suspensión antes de comercializar por suscripción | M01 para el alta. Los planes gobiernan módulos mediante un contrato de derechos de uso |
| M17 Integraciones | P2 importación y exportación masiva, API y webhooks por caso validado. P3 PWA, sincronización offline, automatizaciones, predicción e IA | Identidad y contratos estables del dominio afectado. Offline requiere política de conflictos y privacidad |

| Fase | Orden de trabajo | Hito verificable | Riesgo y control |
|---|---|---|---|
| 0 · Descubrimiento | Plan preliminar → inventario → contraste con colegio → ADR | Estado de cada componente con evidencia, flujo piloto y decisiones aceptadas | Rehacer trabajo existente. Clasificar conservar/adaptar/sustituir |
| 1 · Base | M00 → M01 → corte de M16 → M02 | Dos centros con administrador, calendarios propios y pruebas de segregación | Omisión de contexto. Validar también en PostgreSQL real |
| 2 · Registro | M04 y oferta de secciones M05 → matrícula M03 con colocación M05 → vistas mínimas M10 | Secretaría matricula y asigna a grupo; docente autorizado obtiene su lista | Identidad duplicada o cambio de grupo. Validar reintentos e historial |
| 3 · Piloto | M06 → vistas M10 y resumen M15 | Asistencia móvil, corrección auditada, resumen conciliado, restauración ensayada | Conexión inestable o falta de adopción. Prueba supervisada en el centro |
| 4 · Ampliación | M07 o M08 según necesidad validada, luego M09, M10 y M15 por caso. M16 comercial antes de vender planes | Boletín reproducible o recibo conciliado. Acceso familiar y derechos del plan comprobados | Mezclar cobros escolares y SaaS. Revisar libros y roles separados |
| 5 · Extensión | M11, M12, M13, M14 y M17 en cortes autorizados | Cada módulo con institución interesada, criterio de adopción y prueba integral | Coste y alcance. Aprobar cada integración y estimar operación |

Las fases representan dependencias y entregas. La capacidad del equipo, el sistema existente y la disponibilidad del colegio determinarán fechas. El cierre de un módulo incluye revisión, pruebas registradas y decisión del promotor para iniciar el siguiente.
