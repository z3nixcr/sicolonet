# Organización candidata del repositorio
Conservar convenciones válidas que revele el inventario. Un despliegue web y una raíz de dependencias son suficientes para el volumen de trabajo previsto.

| Ruta propuesta | Responsabilidad |
|---|---|
| AGENTS.md | Normas para agentes, alcance, aprobaciones y forma de verificar cambios. Integrar las reglas existentes antes de proponer una modificación |
| src/app/ | Rutas y layouts por audiencia, selección de institución y adaptadores HTTP o Server Actions delgados |
| src/modules/<dominio>/ | API pública del módulo. application/ para casos de uso, domain/ para reglas, infrastructure/ para persistencia y ui/ para componentes. Validación y pruebas cercanas a su propietario |
| src/platform/ | Sesiones, contexto institucional, cliente PostgreSQL/Prisma, observabilidad y contratos compartidos estrictamente técnicos |
| src/shared/ui/ y src/i18n/ | Componentes accesibles sin lógica escolar y textos localizados |
| prisma/ | Esquema, migraciones revisadas y datos de prueba sintéticos |
| tests/integration/ y tests/e2e/ | Verificación entre módulos, base real y flujos de usuario |
| docs/ y docs/adr/ | Documentos de planificación, decisiones con estado e historial de desarrollo |
| .github/workflows/ | Verificaciones de PR y promociones autorizadas |
| Dockerfile, compose.yaml y .env.example | Arranque reproducible y nombres de configuración sin credenciales reales |

**Convenciones.** Español para la experiencia de usuario y la documentación del proyecto. Inglés consistente para símbolos y nombres técnicos existentes o nuevos. Métodos de dominio expresan una acción, por ejemplo formalizar matrícula frente a actualizar una fila genérica. Validación de entrada en el servidor y errores tipados mapeados a respuesta de validación, conflicto o acceso denegado, sin exponer detalles ajenos. Paginación con orden estable e identificador de desempate. Límite máximo por página. Índices se justifican por las consultas.

**Continuidad.** Tras aprobar una tarea se referencia en el backlog y en el estado de desarrollo. Una sesión nueva lee AGENTS.md, DEVELOPMENT_STATUS, ADR aplicables y la historia activa, y contrasta rama y revisión con el estado registrado. La ficha del módulo contiene objetivo, dependencias, historia, aceptación, entidades, contratos, validación, permisos, navegación, tareas, pruebas, revisión, propuesta de commit y PR, y estado. ChatGPT ayuda a decidir y revisar. Codex y VS Code trabajan en la tarea aprobada. GitHub conserva rama, revisión y resultados de CI.
