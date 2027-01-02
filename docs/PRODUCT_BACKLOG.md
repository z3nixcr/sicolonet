# Primer backlog atómico
Secuencia de gestión: fase → módulo → feature → historia → tarea → pruebas → revisión → commit autorizado. Cada épica E00–E17 corresponde al dominio M00–M17 del catálogo. Las historias preparadas se desglosan a continuación. Las tareas de módulos posteriores son ejemplos planificados con prerrequisitos explícitos; el backlog se refina al autorizar cada módulo. P0 = necesaria para validar o entregar el piloto.

## F0-001 · Inventariar el repositorio en una revisión concreta

- **Módulo y prioridad:** M00 · P0.
- **Épica / feature / historia:** E00 / Inventario / Como responsable quiero conocer la base real.
- **Descripción y resultado:** Inventariar el repositorio en una revisión concreta. Registrar rama/SHA, versiones declaradas y resueltas, áreas presentes/ausentes, evidencia por ruta, deuda, módulos incompletos y candidatos de reutilización frente a M00–M17.
- **Dependencias:** Acceso e identidad del repo.
- **Áreas previstas:** Árbol Git, manifiestos, esquema, pruebas, CI y docs. Informe en docs/DEVELOPMENT_STATUS.md.
- **Pruebas o verificación:** Contrastar rutas y revisión con Git. Diferenciar inspección estática y pruebas realmente ejecutadas.
- **Riesgo:** Confundir otro proyecto o rama con SicoloNet.
- **Estado:** Inventario integrado mediante el [PR #1](https://github.com/z3nixcr/sicolonet/pull/1) en `48686f2`. Evidencia en [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).
- **Commit sugerido:** `docs(discovery): verify repository baseline`.

## F0-002 · Documentar el ciclo del centro piloto

- **Módulo y prioridad:** M02 · P0.
- **Épica / feature / historia:** E02 / Descubrimiento / Como secretaria quiero representar mi año escolar.
- **Descripción y resultado:** Documentar el ciclo del centro piloto. Un flujo con responsables, calendario, granularidad de asistencia, traslado de grupo y regla de matrícula simultánea validado por el centro.
- **Dependencias:** Disponibilidad de representante y ejemplos anonimizados.
- **Áreas previstas:** docs/PRD.md.
- **Pruebas o verificación:** Recorrer un caso ordinario y dos excepciones con secretaría.
- **Riesgo:** Imponer reglas de un único centro a todos.
- **Estado:** En descubrimiento. El promotor define el calendario inicial, la unidad de asistencia y la matrícula con turno único. Aprobados el permiso delegable para altas y traslados, la prioridad inicial de mañana, la elección voluntaria de otro turno, el FIFO por orden de registro y el llenado según el orden de secciones configurado por el centro. Falta recorrer los casos con secretaría. Ver [PRD.md](PRD.md).
- **Commit sugerido:** `docs(product): record pilot enrollment rules`.

## F0-003 · Cerrar ADR de aislamiento

- **Módulo y prioridad:** M01 · P0.
- **Épica / feature / historia:** E01 / Aislamiento / Como titular quiero límites verificables entre centros.
- **Descripción y resultado:** Cerrar ADR de aislamiento. Registrar alternativas, decisión del promotor, controles, riesgo residual y criterio de viabilidad Prisma/pool.
- **Dependencias:** F0-001 y requisitos de segregación del centro.
- **Áreas previstas:** docs/adr/ y docs/SECURITY.md.
- **Pruebas o verificación:** Revisión de lectura, escritura y restauración para dos centros.
- **Riesgo:** Seleccionar infraestructura incompatible.
- **Estado:** Diseño inicial aprobado en el [ADR 002](adr/002-aislamiento-institucional.md). Pendientes los requisitos del colegio y la verificación técnica en M01.
- **Commit sugerido:** `docs(architecture): record tenant isolation decision`.

## M00-001 · Documentar y verificar el arranque mínimo existente o acordado

- **Módulo y prioridad:** M00 · P0.
- **Épica / feature / historia:** E00 / Reproducibilidad / Como colaborador quiero arrancar el proyecto.
- **Descripción y resultado:** Documentar y verificar el arranque mínimo existente o acordado. Un colaborador inicia la base acordada siguiendo los pasos reproducibles sin secretos versionados.
- **Dependencias:** F0-001 y stack validado.
- **Áreas previstas:** README y configuración de ejemplo.
- **Pruebas o verificación:** Repetir en entorno limpio y registrar resultado.
- **Riesgo:** Diferencias de runtime o versiones sin fijar.
- **Estado:** Arranque verificado con Node.js 24.22.3 y 26.14.0 en Linux x86-64, con la incidencia inicial de fuentes registrada en [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md). Integrado mediante el [PR #4](https://github.com/z3nixcr/sicolonet/pull/4).
- **Commit sugerido:** `docs(dev): document verified local startup`.

## M00-002 · Añadir o adaptar la verificación de tipos del PR

- **Módulo y prioridad:** M00 · P0.
- **Épica / feature / historia:** E00 / CI / Como revisor quiero ver errores de tipos en un PR.
- **Descripción y resultado:** Añadir o adaptar la verificación de tipos del PR. La verificación usa el archivo de bloqueo y falla ante un error conocido.
- **Dependencias:** M00-001 y comando local verificado.
- **Áreas previstas:** Configuración TypeScript y .github/workflows/.
- **Pruebas o verificación:** Probar una revisión válida y un cambio temporal inválido.
- **Riesgo:** Duplicar una comprobación existente.
- **Estado:** Integrado en el [PR #5](https://github.com/z3nixcr/sicolonet/pull/5) con la comprobación de tipos superada.
- **Commit sugerido:** `ci(types): check types on pull requests`.

## M00-003 · Levantar PostgreSQL local con Docker Compose

- **Módulo y prioridad** M00 · P0.
- **Épica / feature / historia** E00 / Entorno local / Como desarrollador quiero conectar mi IDE a una base local y conservar mis datos entre sesiones.
- **Descripción** Proporcionar una instancia PostgreSQL de desarrollo, una plantilla de configuración y comandos reproducibles.
- **Dependencias** M00-001, un motor Docker y Compose v2.
- **Áreas previstas** `compose.yaml`, `.env.example`, `.gitignore`, README, workflow de persistencia y documentación de seguimiento.
- **Criterios de aceptación** El servicio alcanza el estado saludable con una contraseña local, permite una consulta autenticada por el puerto de loopback configurado y recupera una fila después de recrear el contenedor.
- **Pruebas** Validar la configuración con y sin contraseña, conectar por TCP y consultar la fila antes y después de reiniciar o recrear el servicio.
- **Riesgos** Puerto ocupado, cambio de contraseña en un volumen existente o eliminación accidental del volumen.
- **Estado** Integrado mediante el [PR #6](https://github.com/z3nixcr/sicolonet/pull/6) en `4b81056`. Persistencia y tipos verificados en CI. Evidencia en [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).
- **Commit sugerido** `chore(dev): add local PostgreSQL with Docker Compose`.

## M00-004 · Probar la recuperación de la contraseña local en CI

- **Módulo y prioridad** M00 · P1.
- **Épica / feature / historia** E00 / Entorno local / Como desarrollador quiero recuperar el acceso a mi base sin perder datos.
- **Descripción y dependencias** Ampliar la prueba de M00-003 con el procedimiento del README sobre el volumen desechable del runner.
- **Áreas** Workflow `postgres-local.yml`, backlog y estado de desarrollo.
- **Aceptación y pruebas** Tras recrear el contenedor con otra contraseña configurada, solo funciona la anterior. Tras el cambio por socket, la anterior falla por autenticación y la nueva permite recuperar la misma fila por TCP.
- **Riesgo** Confundir un fallo de red con un rechazo de contraseña. La prueba exige el mensaje de autenticación de la imagen configurada.
- **Estado** Integrado en `bf2d5f0` mediante el [PR #7](https://github.com/z3nixcr/sicolonet/pull/7). Recuperación por socket verificada en CI.
- **Commit sugerido** `test(dev): verify PostgreSQL password recovery in CI`.

## M00-005 · Separar las cuentas locales de aplicación y migraciones

- **Módulo y prioridad** M00 · P0.
- **Épica / feature / historia** E00 / Permisos de PostgreSQL / Como desarrollador quiero probar la aplicación con una cuenta limitada y administrar el esquema con otra.
- **Dependencias y alcance** M00-003, M00-004 y ADR 002. Alta transaccional en el volumen local existente.
- **Áreas** `scripts/postgres/`, workflow de PostgreSQL, README y seguimiento.
- **Aceptación y pruebas** El migrador crea una tabla. La aplicación lee solo la fila permitida y recibe denegación al crear tablas en `public`, desactivar RLS, asumir el rol del migrador o insertar sin permiso. Un alta fallida conserva el estado anterior.
- **Riesgos** Nombres de rol ya ocupados o privilegios compartidos excesivos en volúmenes personalizados.
- **Estado de preparación** Integrado en [PR #8](https://github.com/z3nixcr/sicolonet/pull/8). El promotor confirmó el alta local y los permisos de ambos roles.
- **Commit sugerido** `feat(db): separate local application and migration roles`.

## M00-006 · Probar Prisma con las cuentas de desarrollo

- **Módulo y prioridad** M00 · P0.
- **Épica / feature / historia** E00 / Persistencia / Como desarrollador quiero verificar que Prisma utiliza la cuenta prevista y respeta las filas que PostgreSQL le permite consultar.
- **Dependencias** M00-005 y ADR 002. Reutiliza la tabla desechable del workflow de PostgreSQL.
- **Áreas** `scripts/postgres/`, workflow de PostgreSQL y seguimiento.
- **Aceptación** En Node.js 24.22.3 y 26.14.0, generar el cliente en una carpeta temporal y confirmar la identidad de cada sesión. La aplicación lee el valor 1 y el migrador ve 1 y 2.
- **Pruebas** Consultar por Prisma en cada proceso, comprobar el usuario efectivo y comparar todos los identificadores ordenados.
- **Riesgos** Compatibilidad de Node.js 26 con Prisma 7 y variación de dependencias transitivas en el ensayo. La incorporación a la aplicación requerirá el lockfile de pnpm.
- **Estado** Integrado en [PR #9](https://github.com/z3nixcr/sicolonet/pull/9). Pasaron ambas versiones de Node.js.
- **Commit sugerido** `test(db): verify Prisma access with both PostgreSQL roles`.

## M00-007 · Integrar Prisma ORM con PostgreSQL

- **Módulo y prioridad** M00 · P0.
- **Épica / feature / historia** E00 / Persistencia / Como desarrollador quiero instalar y generar Prisma de forma reproducible y comprobar los permisos de cada cuenta antes de trabajar con datos institucionales.
- **Dependencias** M00-005, M00-006 y ADR 002.
- **Descripción y áreas** Integrar el esquema en `prisma/`, configurar la CLI y el cliente de servidor en `src/lib/db/`, separar credenciales y adaptar `scripts/postgres/`, CI y la guía de desarrollo.
- **Aceptación** Instalación congelada, generación sin conexión, cliente reutilizable, roles separados, rechazo de URL inválidas y conservación de las pruebas de permisos y persistencia. Sin migraciones de negocio.
- **Pruebas** `pnpm run test:db`, tipos, lint, compilación y PostgreSQL desechable en Node.js 24.22.3 y 26.14.0.
- **Riesgos** Exposición de credenciales de administración y divergencia entre las dependencias de desarrollo y CI. Usar archivos separados y el mismo lockfile.
- **Estado** Integrado en `361cecf` mediante la [PR #10](https://github.com/z3nixcr/sicolonet/pull/10). Pasaron PostgreSQL y TypeScript en la revisión final `2ee22de`.
- **Commit sugerido** `feat(db): configure Prisma ORM for PostgreSQL`.

## M00-008 · Evaluar la actualización de ESLint

- **Módulo y prioridad** M00 · P1.
- **Épica / feature / historia** E00 / Calidad / Como desarrollador quiero conservar las reglas del proyecto con una versión mantenida de ESLint.
- **Dependencias** M00-007 y revisión de compatibilidad con Next.js, TypeScript y los plugins instalados.
- **Descripción y áreas** Evaluar y, si resulta compatible, actualizar el manifiesto, el lockfile y la configuración de ESLint.
- **Aceptación** Resolver la instalación sin forzar dependencias y conservar la cobertura de las reglas activas.
- **Pruebas** Instalación congelada, lint, tipos y compilación.
- **Riesgos** Cambios de reglas o incompatibilidades de plugins.
- **Estado** Evaluación concluida. Actualización aplazada por los rangos de ESLint declarados por los plugins de importaciones, accesibilidad y React. Repetir la resolución estricta cuando cambien esos rangos o la configuración de Next.js. Ver [evidencia y criterios de reanudación](DEVELOPMENT_STATUS.md).
- **Commit de evaluación sugerido** `docs(lint): record ESLint 10 compatibility findings`.

## M00-009 · Automatizar ESLint y la compilación de producción en CI

- **Módulo y prioridad** M00 · P0.
- **Épica / feature / historia** E00 / Calidad / Como desarrollador quiero detectar errores de lint y compilación en cada PR antes de integrar cambios en `main`.
- **Dependencias** M00-002, M00-007 y evaluación M00-008.
- **Descripción y áreas** Añadir dos pasos al trabajo `Typecheck` de `.github/workflows/typecheck.yml` y documentar la secuencia en el README y el estado de desarrollo.
- **Aceptación** Una instalación con lockfile congelado, seguida de tipos, lint y compilación en pasos separados. Un error en cualquiera de los pasos marca el trabajo como fallido. Mantener el workflow de PostgreSQL independiente y compilar sin credenciales de base de datos.
- **Pruebas** Revisar el diff y comprobar en la PR los resultados de `pnpm install --frozen-lockfile`, `pnpm run typecheck`, `pnpm run lint` y `pnpm run build`, incluida la generación de Prisma Client.
- **Riesgo** La compilación limpia puede fallar si el runner no consigue descargar las fuentes de Google.
- **Estado** Integrado en `8b1ebd4` mediante la [PR #12](https://github.com/z3nixcr/sicolonet/pull/12). Pasaron tipos, lint y compilación en CI.
- **Commit sugerido** `ci: automate lint and production build checks`.

## M00-010 · Configurar la base auxiliar de Prisma

- **Módulo y prioridad** M00 · P0.
- **Épica / feature / historia** E00 / Persistencia / Como desarrollador quiero ensayar migraciones con Prisma en una base auxiliar desechable y mantener separados los datos locales.
- **Dependencias** M00-005, M00-007 y M00-009.
- **Descripción y áreas** Alta explícita en `scripts/postgres/`, configuración en `prisma.config.ts` y `src/lib/db/connection.ts`, pruebas, plantilla de entorno y documentación.
- **Aceptación** Conservar los privilegios globales del migrador, impedir el acceso de la aplicación a la auxiliar, rechazar el alta sobre una base existente y admitir solo el nombre reservado. Mantener la generación sin credenciales.
- **Pruebas** Validación de configuración, doble comparación de un historial sintético con Prisma en PostgreSQL desechable y comprobación posterior de los datos y permisos de la base principal. Tipos, lint y compilación sin PostgreSQL.
- **Riesgo** Prisma puede reiniciar la auxiliar. Exigir alta separada y activación explícita. El script debe detenerse ante una colisión de nombre.
- **Estado** Integrada mediante la [PR #13](https://github.com/z3nixcr/sicolonet/pull/13) en `9915b6c`. CI superada en ambas versiones de Node.js. Alta, permisos y activación efectiva de la base auxiliar comprobados en Windows. Ver [estado de desarrollo](DEVELOPMENT_STATUS.md).
- **Commit sugerido** `feat(db): configure a dedicated local Prisma shadow database`.

## M00-012 · Revisar el aviso de Effect en Prisma

- **Módulo y prioridad** M00 · P0. **Estado** Integrada mediante la [PR #18](https://github.com/z3nixcr/sicolonet/pull/18) en `68c5223`.
- **Épica / feature / historia** E00 / Dependencias / Como responsable de CI quiero usar Prisma sin la versión vulnerable de Effect.
- **Descripción y áreas** Revisar [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) en `@prisma/config@7.10.1` → `effect@3.20.0`. Fijar temporalmente `effect@3.22.1` solo para ese paquete en `pnpm-workspace.yaml` y actualizar `pnpm-lock.yaml`. Retirar la regla al verificar una versión estable de Prisma que resuelva la alerta por sí misma.
- **Dependencias y riesgo** M00-007 y M01-004. Forzar una versión fuera de la fijada por el proveedor puede afectar a la CLI.
- **Aceptación y pruebas** Confirmar con `pnpm why effect` y auditoría completa que desaparece el aviso sin excepciones. Validar instalación congelada, cliente, roles, base auxiliar y ensayo de autenticación.
- **Commit sugerido** `fix(deps): address Effect advisory in Prisma tooling`.

## M00-013 · Actualizar minimatch en las herramientas de lint

- **Módulo y prioridad** M00 · P1. **Estado** Integrada mediante la [PR #19](https://github.com/z3nixcr/sicolonet/pull/19) en `8a45cb0`.
- **Épica / feature / historia** E00 / Dependencias / Como desarrollador quiero mantener las reglas de lint con dependencias corregidas.
- **Descripción y áreas** Revisar [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) en `@typescript-eslint/typescript-estree` → `minimatch@11.0.9`. Probar una actualización selectiva del lockfile a una versión corregida del rango actual.
- **Dependencias y riesgo** M00-008 y M01-004. Evitar cambios de versión mayor y modificaciones de otras ramas del árbol.
- **Aceptación y pruebas** Revisar el diff, `pnpm why minimatch` y auditoría completa. El aviso debe desaparecer sin excepciones. Verificar instalación congelada, lint, tipos y compilación.
- **Commit sugerido** `fix(deps): update minimatch in lint tooling`.

## M00-014 · Corregir la versión transitiva de mysql2

- **Módulo y prioridad** M00 · P0. **Estado** Integrada mediante la [PR #27](https://github.com/z3nixcr/sicolonet/pull/27) en `8c3111d` y validada localmente.
- **Alcance** Aplicar una regla específica para `prisma@7.10.1>mysql2` y regenerar el lockfile. Conservar Prisma, Better Auth, el adaptador PostgreSQL y la regla de Effect.
- **Riesgo** Prisma fija 3.24.4. La versión 3.27.0 incorpora las correcciones de [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9) y [GHSA-cc6q-ch5m-cffx](https://github.com/sidorares/node-mysql2/security/advisories/GHSA-cc6q-ch5m-cffx). Revisar la regla al cambiar de versión de Prisma.
- **Aceptación y pruebas** Comprobar que Prisma y Better Auth resuelven únicamente mysql2 3.27.0. Verificar instalación congelada, auditorías de producción y completa sin excepciones, Prisma, pruebas de configuración y correo, tipos, lint, compilación y los 14 escenarios de autenticación con PostgreSQL temporal.

## M00-015 · Corregir minimatch en la cadena de lint

- **Módulo y prioridad** M00 · P1. **Estado** Integrada en la [PR #33](https://github.com/z3nixcr/sicolonet/pull/33) y verificada en Windows.
- **Alcance** Actualizar en el lockfile la resolución de `minimatch` de 11.0.13 a 11.0.30 para `@typescript-eslint/typescript-estree` y las dos dependencias que exige el parche. Conservar minimatch 3.1.5, el manifiesto y las reglas de instalación.
- **Riesgo** [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) puede provocar un consumo excesivo de CPU al compilar patrones con minimatch 11.0.0 a 11.0.24. Es un aviso distinto del atendido en M00-013.
- **Aceptación y pruebas** Revisar el diff y la resolución efectiva. Verificar instalación congelada, ambas auditorías sin excepciones, tipos, lint, compilación y regresión de M01-015.

## M00-016 · Corregir js-yaml en la cadena de ESLint

- **Módulo y prioridad** M00 · P1. **Estado** Integrada en la [PR #35](https://github.com/z3nixcr/sicolonet/pull/35) y verificada en Windows.
- **Riesgo** [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j) describe un consumo excesivo de memoria y CPU al procesar determinados documentos YAML. La auditoría completa detectó `js-yaml@4.3.2` en la cadena de desarrollo de ESLint. La auditoría de producción terminó sin avisos.
- **Alcance** Resolver `js-yaml@4.3.3` para `@eslint/eslintrc@3.3.7` en el lockfile. Conservar `argparse@2.0.1`, el manifiesto, las reglas de pnpm y las versiones de Prisma.
- **Aceptación y pruebas** Verificar la integridad frente al registro, la instalación congelada, la resolución efectiva y las dos auditorías sin excepciones. Comprobar la configuración de PostgreSQL, las regresiones de autenticación y del modelo institucional, los tipos, lint y la compilación. Repetir M01-016 en PostgreSQL desechable en CI.

## M01-001 · Resolver la membresía activa para un centro seleccionado

- **Módulo y prioridad:** M01 · P0.
- **Épica / feature / historia:** E01 / Acceso / Como usuario quiero cambiar de centro según mi membresía.
- **Descripción y resultado:** Resolver la membresía activa para un centro seleccionado. La cuenta obtiene únicamente los roles vigentes del centro seleccionado. Una membresía ausente, suspendida o revocada impide el acceso.
- **Dependencias:** F0-003, sesión validada, contrato de M01-014 ([ADR 008](adr/008-identidad-institucion-membresia.md)), M01-017 y M01-018.
- **Áreas previstas:** src/modules/identity/ y pruebas de integración.
- **Pruebas o verificación:** Dos centros con roles distintos, varios roles en un centro, cuenta ajena y denegación tras suspensión o revocación con la pantalla abierta. Comprobar que la baja en A conserva B y que revocar la sesión impide seguir usándola en ambos centros.
- **Riesgo:** Reutilizar roles de una sesión anterior o permitir que quien enumera las sesiones consulte cualquier membresía.
- **Estado:** Integrada mediante la [PR #38](https://github.com/z3nixcr/sicolonet/pull/38) en `b599078`. Se verificó en Windows y en CI con Better Auth y dos centros en [PostgreSQL desechable](DATABASE.md#resolución-de-membresía-de-m01-001).
- **Límites:** La separación de credenciales y el ámbito de la prueba requieren revisión antes de un despliegue persistente. Las rutas públicas, las invitaciones y los vínculos escolares concretos quedan fuera.
- **Commit sugerido:** `feat(identity): resolve active school membership`.

## M01-002 · Validar RLS en una tabla institucional piloto

- **Módulo y prioridad:** M01 · P0.
- **Épica / feature / historia:** E01 / Persistencia / Como responsable quiero verificar el aislamiento en conexiones reutilizadas.
- **Descripción y resultado:** Validar RLS en una tabla institucional piloto. Con rol de aplicación y contexto A solo se leen/escriben filas A. Sin contexto la operación queda denegada o no devuelve filas. Una conexión reutilizada no conserva el tenant previo.
- **Dependencias:** Diseño inicial de F0-003, roles de M00-005, Prisma de M00-007 y entorno desechable de M00-010.
- **Áreas previstas:** `scripts/postgres/test-local-roles.sh` y `scripts/postgres/prisma-probe/`. Reutilizar la matriz de CI sin migraciones escolares.
- **Pruebas o verificación:** Dos centros con el mismo código de alumno. Verificar lecturas, altas, cambios, bajas, clave foránea compuesta y ausencia de acceso sin contexto válido. Comprobar el mismo PID y la limpieza del contexto tras confirmar y revertir.
- **Riesgo:** Falso positivo si cambia la conexión, el rol elude RLS o se confunde un error inesperado con una denegación.
- **Estado:** Integrada mediante la [PR #15](https://github.com/z3nixcr/sicolonet/pull/15) en `b5a3710`. Prueba de aislamiento superada en ambas versiones de Node.js. La autorización del centro solicitado corresponde a M01-001.
- **Commit sugerido:** `test(tenancy): verify isolation on pooled connections`.

## M01-003 · Evaluar la compatibilidad declarada de Better Auth

- **Módulo y prioridad** M01 · P0.
- **Épica / feature / historia** E01 / Autenticación / Como responsable del piloto quiero comprobar la compatibilidad y las condiciones de revocación antes de elegir una biblioteca.
- **Descripción y resultado** Comparar la versión candidata con las dependencias resueltas y documentar el límite entre la sesión y la membresía, las alternativas y las pruebas necesarias para adoptar la biblioteca.
- **Dependencias** M00-007, M01-002 y correo individual verificable confirmado para el personal.
- **Áreas previstas** [ADR 006](adr/006-autenticacion-del-piloto.md), registro de decisiones, backlog y estado de desarrollo.
- **Aceptación** Trazar las versiones a los manifiestos, identificar incompatibilidades o riesgos y definir pruebas de alta, revocación y recuperación sin cambiar dependencias, esquema ni datos.
- **Pruebas** Contrastar ambos manifiestos con el lockfile, revisar exportaciones y valores por defecto y comprobar enlaces y alcance del cambio.
- **Riesgo** Confundir los rangos declarados con compatibilidad en ejecución. La prueba desechable y la adopción requieren decisiones posteriores.
- **Estado** Integrada mediante la [PR #16](https://github.com/z3nixcr/sicolonet/pull/16) en `fd4a516`.
- **Commit sugerido** `docs(identity): assess Better Auth compatibility for the pilot`.

## M01-004 · Comprobar sesiones y recuperación con Better Auth

- **Módulo y prioridad** M01 · P0.
- **Épica / feature / historia** E01 / Autenticación / Como responsable del piloto quiero comprobar que la revocación y la recuperación funcionan incluso si falla la escritura de contraseña.
- **Dependencias** M01-003, roles de M00-005 y cliente de M00-007.
- **Descripción y áreas** Reproducir la prueba en `scripts/auth-probe/` y [GitHub Actions](../.github/workflows/auth-probe.yml). Registrar la elección en el [ADR 006](adr/006-autenticacion-del-piloto.md).
- **Aceptación** Compilar con las dos versiones de Node de CI, respetar permisos y políticas de instalación, superar los 14 escenarios por versión y eliminar el entorno de prueba sin modificar la aplicación.
- **Pruebas** Alta pública bloqueada, cuenta sintética, verificación, contraseña incorrecta, cookie HttpOnly, cierre, caducidad, revocación selectiva, respuesta uniforme, enlace vencido, reversión, reintento, revocación total y rechazo de reutilización.
- **Riesgos** Confundir el alta sintética con una invitación real o la identidad validada con permiso de acceso institucional. Las alertas anteriores se siguen en M00-012 y M00-013.
- **Estado** Selección aprobada. Automatización integrada mediante la [PR #17](https://github.com/z3nixcr/sicolonet/pull/17) en `6edc976`.
- **Commit sugerido** `test(auth): verify Better Auth compatibility and session recovery`.

## M01-005 · Incorporar Better Auth como dependencia directa

- **Módulo y prioridad** M01 · P0. **Estado** Integrada mediante la [PR #20](https://github.com/z3nixcr/sicolonet/pull/20) en `895f389`.
- **Épica / feature / historia** E01 / Autenticación / Como responsable del piloto quiero que el ensayo de sesiones use las mismas versiones que la aplicación.
- **Dependencias** M01-004, M00-012 y M00-013.
- **Alcance** Fijar `better-auth@1.7.30` en `package.json`, actualizar `pnpm-lock.yaml` y retirar la resolución adicional de `scripts/auth-probe/run.sh`. En esta etapa los modelos y las rutas solo existían en la copia temporal.
- **Aceptación y pruebas** Verificar instalación congelada, importaciones, auditorías, Prisma, tipos, lint y compilación. Ejecutar las matrices de PostgreSQL y Better Auth con el lockfile del proyecto.
- **Riesgo** Confundir la disponibilidad de la biblioteca con la activación del acceso al piloto.
- **Commit sugerido** `build(deps): pin Better Auth and use the project lockfile in the probe`.

## M01-006 · Centralizar el esquema de identidad en Prisma

- **Módulo y prioridad** M01 · P0. **Estado** Integrada en la PR #21.
- **Épica / feature / historia** E01 / Identidad / Como responsable del piloto quiero que la aplicación y el ensayo de autenticación usen los mismos modelos.
- **Dependencias** M01-004, M01-005 y [ADR 006](adr/006-autenticacion-del-piloto.md).
- **Alcance** Trasladar los cuatro modelos a `prisma/schema.prisma`. Eliminar la copia de prueba y el paso que la añadía al esquema. Conservar los índices, las restricciones y las relaciones ensayadas.
- **Aceptación y pruebas** Verificar que el esquema coincide con el que usaba el ensayo. Validar Prisma, generar el cliente y pasar tipos, lint, compilación y los 14 escenarios de autenticación por versión de Node.js con PostgreSQL temporal.
- **Riesgo** Generar el cliente antes de que existan las tablas persistentes. Mantener las rutas de autenticación en el ensayo hasta integrar la persistencia y el servicio.
- **Commit sugerido** `feat(identity): centralize Better Auth models in the Prisma schema`.

## M01-007 · Preparar la primera migración de identidad y sus permisos

- **Módulo y prioridad** M01 · P0. **Estado** Integrada en la [PR #22](https://github.com/z3nixcr/sicolonet/pull/22) y aplicada en la base local del promotor.
- **Dependencias** M00-010, M01-006 y [ADR 006](adr/006-autenticacion-del-piloto.md).
- **Alcance** Revisar el SQL de la migración, exigir correo en minúsculas sin espacios exteriores y conceder a la aplicación solo los permisos necesarios. Mantener la propiedad de las tablas en el rol de migración.
- **Aceptación y pruebas** Ensayar en PostgreSQL desechable la creación de las cuatro tablas, las restricciones de correo y credenciales, la revocación y las cascadas. Comprobar el acceso de cada rol y la reproducción del historial con la base auxiliar. Verificar la integridad del registro de Prisma y repetir los 14 escenarios de Better Auth sin ampliar permisos sobre las tablas.
- **Riesgo** La aplicación persistente se realiza por separado tras revisar el destino y autorizar la operación.
- **Commit sugerido** `feat(identity): add initial identity migration and verify restricted grants`.

## M01-008 · Compartir la configuración de Better Auth del servidor

- **Módulo y prioridad** M01 · P0. **Estado** Cerrada tras la [PR #23](https://github.com/z3nixcr/sicolonet/pull/23) y la validación local en `c5ed44f`.
- **Dependencias** M01-007 y [ADR 006](adr/006-autenticacion-del-piloto.md).
- **Alcance** Centralizar la creación de Better Auth y validar secreto, origen y canal de correo al inicializarla. Reutilizar Prisma con transacciones. Mantener las rutas y el buzón sintético dentro del ensayo.
- **Aceptación y pruebas** Compilar sin secretos. Rechazar configuración incompleta, comprobar los atributos de sesión y denegar el cierre desde otro origen. Repetir los 14 escenarios con PostgreSQL desechable.
- **Riesgo** Publicar rutas antes de disponer de entrega de correo, límites de intentos y tratamiento de errores revisados.
- **Commit sugerido** `feat(auth): share server configuration with the authentication probe`.

## M01-009 · Acordar el correo transaccional del piloto

- **Módulo y prioridad** M01 · P0. **Estado** Integrada en la [PR #24](https://github.com/z3nixcr/sicolonet/pull/24), commit `f2950fa`.
- **Dependencias** M01-008 y [ADR 006](adr/006-autenticacion-del-piloto.md).
- **Alcance** Registrar el [ADR 007](adr/007-correo-transaccional.md), los controles de seguridad y la secuencia de implementación con 0 USD de gasto adicional inicial.
- **Aceptación** Distinguir CI, desarrollo y piloto. Identificar alternativas, costes, límites y condiciones de activación. Conservar sin cambios el código, la infraestructura y la base de datos.
- **Riesgo** Confundir la captura local de mensajes con la entrega efectiva al personal.

## M01-010 · Mailpit local opcional

- **Módulo y prioridad** M01 · P0. **Estado** Cerrada tras la [PR #25](https://github.com/z3nixcr/sicolonet/pull/25) y la validación local en `87ed1fd`.
- **Dependencias** M01-009 y [ADR 007](adr/007-correo-transaccional.md).
- **Alcance** Usar un proyecto Compose separado y un buzón temporal para correo sintético. Mantener intactos PostgreSQL, la aplicación y el buzón en memoria de las pruebas de identidad.
- **Aceptación y pruebas** Validar la independencia de ambos proyectos, los puertos locales, las restricciones SMTP y la recepción de un mensaje por la API. Comprobar que el buzón se vacía al detener y al recrear el contenedor.
- **Riesgo** El buzón es accesible a usuarios locales y se pierde al parar el servicio. Usar solo contenido ficticio.

## M01-011 · Plantillas en español para verificar el correo y restablecer la contraseña

- **Módulo y prioridad** M01 · P0. **Estado** Integrada mediante la [PR #26](https://github.com/z3nixcr/sicolonet/pull/26) en `abeb04d` y validada en navegador de escritorio.
- **Dependencias** M01-009 y [ADR 007](adr/007-correo-transaccional.md).
- **Alcance** Generar en el servidor asunto, texto plano y HTML adaptable. Usar una marca tipográfica provisional, una acción descriptiva y un aviso para quien no haya solicitado la operación.
- **Aceptación y pruebas** Conservar el enlace original en ambos formatos, escapar el contenido HTML y rechazar orígenes, acciones y retornos incorrectos. Excluir datos escolares y recursos externos. Probar con datos sintéticos y con los enlaces generados en el ensayo de Better Auth.
- **Riesgo** Los mensajes contienen enlaces sensibles. Mantener los ejemplos ficticios y comprobar el aspecto en clientes de correo antes del piloto.

## M01-012 · Transporte local de correo para Better Auth

- **Módulo y prioridad** M01 · P0. **Estado** Integrada mediante la [PR #28](https://github.com/z3nixcr/sicolonet/pull/28) en `a442910` y validada en Windows.
- **Dependencias** M01-010, M01-011 y [ADR 007](adr/007-correo-transaccional.md).
- **Alcance** Implementar `SendAuthMail` con curl y el SMTP local de Mailpit para verificación y recuperación. Conservar el buzón en memoria del ensayo de autenticación.
- **Aceptación y pruebas** Comprobar destinatario, asunto, HTML, texto y enlaces con mensajes sintéticos. Rechazar otros dominios y el uso en producción. Verificar el fallo controlado con Mailpit detenido.
- **Riesgo** Una entrega fallida puede dejar un resultado incierto. Evitar el reenvío automático y excluir enlaces, direcciones y tokens de los registros.

## M01-013 · Abuso y fallos de entrega

- **Módulo y prioridad** M01 · P0. **Estado** Integrada mediante la [PR #29](https://github.com/z3nixcr/sicolonet/pull/29) en `609f285` y validada en CI.
- **Dependencias** M01-012 y [ADR 007](adr/007-correo-transaccional.md).
- **Alcance** Ensayar en memoria la admisión de solicitudes de recuperación, con cuentas y orígenes sintéticos. Separar la respuesta de las consultas y de la entrega.
- **Aceptación y pruebas** Comparar respuestas y tiempos con entrega lenta o fallida. Probar límites por cuenta y origen, duplicados, caducidad, reintento acotado y registros sin secretos. Repetir los 14 escenarios con PostgreSQL temporal y comprobar Mailpit disponible y detenido.
- **Riesgo** Los contadores y trabajos del ensayo solo viven en un proceso. Antes de abrir rutas, decidir cómo identificar el origen de confianza, compartir límites, conservar trabajos y medir la respuesta HTTP real.

La selección del canal real y las pruebas externas requieren una decisión posterior según el ADR 007. Estas tareas no habilitan rutas públicas.

## M01-014 · Contrato de identidad, institución y membresía

- **Módulo y prioridad** M01 · P0. **Estado** Diseño aprobado e integrado mediante la [PR #30](https://github.com/z3nixcr/sicolonet/pull/30) en `1a3513d`.
- **Historia** Como miembro de dos centros quiero que cada operación respete exclusivamente las funciones vigentes en el centro solicitado.
- **Dependencias** F0-003, M01-002 y [ADR 006](adr/006-autenticacion-del-piloto.md).
- **Resultado** El [ADR 008](adr/008-identidad-institucion-membresia.md) define el acceso inicial por identidad y el ámbito institucional posterior. M01-001 integró la resolución por operación en la PR #38.
- **Aceptación** Concordancia entre el ADR, el registro de decisiones, la arquitectura, el modelo lógico y el estado del proyecto. Definir casos verificables de aislamiento, múltiples roles, baja local, revocación de sesión y reutilización de conexión.
- **Riesgo** Dar acceso a filas escolares antes de establecer la membresía. El ensayo de M01-002 parte de un centro ya seleccionado.

## M01-015 · Modelo Prisma institucional mínimo

- **Módulo y prioridad** M01 · P0. **Estado** Modelo aislado integrado en las PR #31 y #32.
- **Dependencias** M01-014 y [ADR 008](adr/008-identidad-institucion-membresia.md).
- **Alcance** Seis modelos y un enumerado en el [ensayo institucional](DATABASE.md#candidato-institucional-de-m01-015). Mantener intactos el esquema principal, las migraciones y el cliente de la aplicación.
- **Aceptación** Validar el esquema combinado y el cliente tipado. Probar una cuenta en dos centros, roles múltiples, códigos locales, unicidad, referencias cruzadas, restricciones de baja y coherencia temporal. Revertir la transacción y comprobar el historial de Prisma. Repetir el ensayo de Better Auth.
- **Regresión en Windows y Linux** Repetir la preparación, conservar las dependencias y comprobar que desaparece el directorio temporal. Un fallo de limpieza debe impedir el éxito y conservar cualquier error previo de validación.
- **Riesgo** Las claves compuestas previenen asociaciones entre centros. La autorización de lectura, la concurrencia y la reutilización de conexiones institucionales requieren pruebas posteriores.

## M01-016 · Ensayo de acceso institucional

- **Módulo y prioridad** M01 · P0. **Estado** Ensayo integrado en la [PR #34](https://github.com/z3nixcr/sicolonet/pull/34) y verificado en CI.
- **Dependencias** M01-015 y [ADR 008](adr/008-identidad-institucion-membresia.md).
- **Alcance** [Dos centros ficticios](DATABASE.md#ensayo-de-acceso-institucional-de-m01-016), credencial controlada por el servidor, consulta inicial restringida y autorización del recurso por operación con RLS.
- **Aceptación** Usar `sicolonet_app` y verificar el mismo PID tras confirmar y revertir. Denegar el acceso sin ámbito, con un selector falsificado, con permisos de otro centro o sobre una asignación ajena. Probar suspensión, revocación, nueva concesión sin roles y retirada de la sesión ficticia. Mantener intacto el historial de migraciones.
- **Riesgo** Resolver la concurrencia y el coste del registro de ámbito antes de habilitar escrituras reales. La preparación de una migración exige autorización independiente.

## M01-017 · Migración institucional

- **Módulo y prioridad** M01 · P0. **Estado** Integrada en la [PR #36](https://github.com/z3nixcr/sicolonet/pull/36) y verificada en PostgreSQL local persistente con autorización específica.
- **Dependencias** M01-015, M01-016 y [ADR 008](adr/008-identidad-institucion-membresia.md).
- **Alcance** [Migración aditiva](DATABASE.md#migración-institucional-de-m01-017) y esquema Prisma único. Incorporar claves compuestas, índices y restricciones temporales. Mantener RLS cerrada y los objetos sintéticos fuera de la migración.
- **Aceptación** Conservar la identidad existente, comprobar reversión antes de confirmar, reproducir el historial, verificar privilegios como aplicación y repetir las seis fases de M01-016. Observar bloqueos reales al competir dos altas y al retirar el acceso antes o después de una escritura.
- **Límites** Mantener las rutas y la sesión real fuera de esta tarea. Aplicar a una base persistente exige autorización específica.

## M01-018 · Contratos TypeScript

- **Módulo y prioridad** M01 · P0. **Estado** Integrada en la [PR #37](https://github.com/z3nixcr/sicolonet/pull/37) y verificada en CI y en Windows.
- **Dependencias** M01-017 y [ADR 008](adr/008-identidad-institucion-membresia.md).
- **Alcance** [Contratos de identidad](../src/modules/identity/index.ts) y reglas puras para planificar cambios sobre una membresía existente.
- **Aceptación** Distinguir los identificadores al compilar. Validar el selector y rechazar valores ambiguos. Probar las doce combinaciones de estado y acción, la cronología y dos centros con el mismo identificador local. Revocar y volver a conceder requieren retirar las asignaciones previas. Solo una nueva concesión explícita permite salir de la revocación.
- **Límites** El resultado describe el cambio y la auditoría necesaria. La autorización del actor, la escritura atómica y la resolución con sesión real quedan pendientes.

## M01-019 · Revocación durante una operación

- **Módulo y prioridad** M01 · P0. **Estado** Integrada en la [PR #39](https://github.com/z3nixcr/sicolonet/pull/39) en `9114908`. Veinte casos superados por versión de Node.js en CI y regresión local verificada en Windows.
- **Historia** Como responsable de un centro quiero que una revocación confirmada impida guardar con una autorización obsoleta.
- **Dependencias** M01-001, M01-017 y [ADR 008](adr/008-identidad-institucion-membresia.md).
- **Alcance** [Veinte casos concurrentes](DATABASE.md#revocación-concurrente-de-m01-019) con sesiones ficticias de Better Auth. Variar sesión, membresía, asignación de rol, estado de rol y permiso de escritura.
- **Aceptación** Observar el bloqueo en ambos órdenes. Confirmar y revertir al primer participante en casos separados. Verificar la fila persistida, el siguiente intento, el segundo centro y la cuenta independiente. Comprobar la limpieza del ámbito y el historial.
- **Límites** Solo datos sintéticos. Quedan pendientes las credenciales permanentes, la retención del ámbito, la auditoría y las políticas de recursos reales.

## M01-020 · Diseñar el acceso institucional persistente

- **Módulo y prioridad** M01 · P0. **Estado** Diseño aceptado para ensayos tras la [PR #40](https://github.com/z3nixcr/sicolonet/pull/40) en `80480d0`.
- **Historia** Como responsable de un centro quiero que una sesión válida permita actuar únicamente dentro de la autorización vigente y que cada cambio crítico deje evidencia verificable.
- **Dependencias** M01-001, M01-017, M01-019 y ADR 002, 006 y 008.
- **Entrega** [ADR 009](adr/009-acceso-institucional-persistente.md), alternativas y [matriz de aceptación](DATABASE.md#pruebas-propuestas-para-m01-020). Documentar el cierre de M01-019.
- **Aceptación documental** Revisar separación y rotación de credenciales, límites de la autorización transaccional, acceso por recurso y auditoría. Para cada decisión identificar riesgos, verificaciones observables y dependencias pendientes.
- **Límites** Sin cambios de código, aprovisionamiento, migración ni acceso a la base persistente. La revisión documental no certifica la ejecución futura de P1 a P10.
- **Commit sugerido** `docs(identity): propose persistent institutional access controls`.

## M01-021 · Separación de credenciales y privilegios mínimos

- **Módulo y prioridad** M01 · P0. **Estado** Verificada en PostgreSQL desechable y en Windows tras la [PR #41](https://github.com/z3nixcr/sicolonet/pull/41) en `de1e882`. Revisar el permiso sobre marcas temporales de identidad antes de desplegar.
- **Historia** Como responsable del centro quiero que la autenticación y la consulta institucional usen permisos distintos y que una contraseña retirada deje de funcionar en nuevas conexiones.
- **Dependencias** M01-001, M01-019 y [ADR 009](adr/009-acceso-institucional-persistente.md) aceptado para ensayos.
- **Alcance** [P1 y P2](DATABASE.md#credenciales-y-privilegios-de-m01-021) con roles temporales y dos propietarios internos sin inicio de sesión. Retirar permisos experimentales anteriores antes de habilitar la nueva fase.
- **Aceptación** Comprobar configuración, destino, separación efectiva de roles, rotación independiente, cierre de pools y rechazo de secretos retirados. Verificar firmas, columnas de bloqueo, denegación de cambios directos y regresión con sesiones y revocación concurrente.
- **Límites** Sin credenciales reales, rutas, migraciones, acceso persistente ni despliegue. La limpieza del ámbito requiere otra etapa.
- **Commit sugerido** `test(identity): isolate resolver privileges and rotate disposable credentials`.

## M01-022 · Duración y limpieza del ámbito

- **Módulo y prioridad** M01 · P0. **Estado** En validación.
- **Historia** Como docente quiero que otra operación en la misma conexión nunca herede mi acceso y que el mantenimiento respete el trabajo en curso.
- **Dependencias** M01-001, M01-019, M01-021 y [ADR 009](adr/009-acceso-institucional-persistente.md).
- **Alcance** [P3 y P5](DATABASE.md#ciclo-del-ámbito-de-m01-022) en PostgreSQL desechable con dos centros, una sesión ficticia y una conexión de mantenimiento independiente.
- **Aceptación** Verificar el mismo PID, cambio de selector, segunda apertura, punto de guardado, confirmación, reversión y cancelación. Reanudar lotes interrumpidos sin alterar permisos activos, recursos ni el marcador de auditoría. Comprobar el historial de migraciones.
- **Límites** Adaptador de ensayo, un solo trabajador y datos sintéticos. Sin credenciales reales, rutas, migraciones, despliegue ni actuación sobre la base persistente.
- **Commit sugerido** `test(identity): verify transaction scope lifetime and resumable cleanup`.

### Secuencia propuesta de M01

Cada paso posterior requiere su propia autorización. La secuencia podrá ajustarse según los resultados.

| Tarea | Resultado que permitirá avanzar |
|---|---|
| M01-022 · Duración y limpieza | Verificar P3 y P5 y revisar los límites del adaptador antes de proponer la medición de coste de P6. |

## M03-001 · Formalizar una solicitud aprobada de forma idempotente

- **Módulo y prioridad:** M03 · P0.
- **Épica / feature / historia:** E03 / Matrícula / Como secretaria quiero formalizar una solicitud una sola vez.
- **Descripción y resultado:** Formalizar una solicitud aprobada de forma idempotente. Dos confirmaciones simultáneas devuelven una única matrícula con trazabilidad. Otra institución carece de acceso.
- **Dependencias:** M01, año M02, estudiante M04 y solicitud aprobada disponibles.
- **Áreas previstas:** src/modules/admissions/ y pruebas de integración.
- **Pruebas o verificación:** Caso válido, duplicado concurrente, fallo transaccional y usuario sin permiso.
- **Riesgo:** Duplicados o transición parcial.
- **Estado:** Propuesta.
- **Commit sugerido:** `feat(admissions): finalize approved enrollment once`.

## M06-001 · Corregir el estado de una marca existente

- **Módulo y prioridad:** M06 · P0.
- **Épica / feature / historia:** E06 / Asistencia / Como docente quiero corregir una marca con trazabilidad.
- **Descripción y resultado:** Corregir el estado de una marca existente. La corrección conserva actor y motivo. Una versión obsoleta informa de conflicto sin sobrescribir.
- **Dependencias:** Lista y marca M06, colocación y asignación vigentes en M05, auditoría M01.
- **Áreas previstas:** src/modules/attendance/ y pruebas de integración.
- **Pruebas o verificación:** Caso válido, edición concurrente, grupo ajeno, tenant ajeno y membresía revocada.
- **Riesgo:** Pérdida de historial.
- **Estado:** Propuesta.
- **Commit sugerido:** `feat(attendance): audit attendance corrections`.

**Primera integración propuesta.** Rama `docs/F0-001-repository-baseline`. PR «F0-001 · Inventario inicial de SicoloNet». Adjuntar evidencia, alcance y verificaciones pendientes. El informe se prepara primero para revisión. Commit y push se aprueban expresamente antes de ejecutarlos.
