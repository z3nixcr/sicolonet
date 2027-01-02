# Estado de desarrollo · 2 de enero de 2027

## F0-001 · Inventario de la base existente

**Estado:** inventario estático integrado en `main` mediante el [PR #1](https://github.com/z3nixcr/sicolonet/pull/1), commit de integración `48686f2`.

**Base examinada:** [z3nixcr/sicolonet en la revisión 6f471d0](https://github.com/z3nixcr/sicolonet/tree/6f471d0730b0bc1c08c09b0217d468b32456441a). La rama predeterminada y la única rama anunciada por Git durante la inspección era `main`. El SHA completo es `6f471d0730b0bc1c08c09b0217d468b32456441a`. El árbol contiene 28 archivos rastreados y el historial examinado tiene dos commits. El primero (`695c7aa`) introduce la plantilla de Create Next App. El segundo modifica el README y añade diez documentos de planificación. La comparación entre ambos muestra cambios exclusivamente documentales.

### Base técnica comprobada

| Área | Evidencia en la revisión | Implicación |
|---|---|---|
| Aplicación | `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `public/` | Única página de bienvenida de Create Next App. El layout usa inglés, metadatos de plantilla y Geist de next/font/google. Reutilizar el App Router y la base de estilos. La interfaz institucional en español queda pendiente |
| Next.js y React | `package.json` y la sección de dependencias del importador raíz en `pnpm-lock.yaml` | Next.js 16.4.6, React y React DOM 19.3.0, declarados y bloqueados |
| CSS y configuración Next | `next.config.ts`, `app/globals.css` y lockfile | Tailwind CSS y @tailwindcss/turbopack 4.3.3. Configurados cacheComponents y partialPrefetching. Al incorporar datos privados habrá que verificar el alcance de caché por sesión y centro |
| Tipado y lint | `tsconfig.json`, `eslint.config.mjs`, manifiesto y lockfile | TypeScript ^5 resuelto a 5.9.3, strict activo y alias @/* apuntando a la raíz. ESLint ^9 resuelto a 9.39.5 y eslint-config-next 16.4.6. Conservar estas convenciones al introducir módulos |
| Gestor y scripts | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | pnpm 12.25.1 fijado. Scripts dev, build, start y lint. No hay script específico de tipos ni de pruebas. No hay versión de Node fijada por el proyecto. @types/node no fija el runtime |
| Herramientas y operación | Árbol completo y `.gitignore` | Sin Dockerfile, Compose, plantilla de entorno ni workflows versionados. La regla .env* también alcanza un eventual .env.example. No se verificó infraestructura externa |
| Modelo y seguridad | Árbol completo, dependencias directas, `docs/DATABASE.md`, `docs/SECURITY.md` y `docs/DECISIONS.md` | El modelo es conceptual. No hay esquema Prisma, migraciones, SQL, integración PostgreSQL, autenticación ni políticas de aislamiento en el código versionado. No se inspeccionaron bases externas |
| Continuidad | `README.md`, `AGENTS.md` y diez archivos bajo `docs/` | Conservar PRD, arquitectura, calidad, seguridad, decisiones, roadmap y backlog. El README sirve de índice y aún describe el paquete original. AGENTS.md contiene instrucciones de Next.js para leer su documentación instalada antes de escribir código |

Las demás dependencias directas de desarrollo son tipos. El bloqueo resuelve @types/node ^20 a 20.19.43, @types/react ^19 a 19.3.3 y @types/react-dom ^19 a 19.3.0. Las versiones indicadas proceden de archivos versionados. Falta reproducir instalación, lint y compilación en un entorno limpio.

### Estado por módulo

| Módulos | Estado en el árbol inspeccionado | Evidencia y diferencia respecto al plan |
|---|---|---|
| M00 Fundamentos | Parcial | Aplicación base, tipado, lint, lockfile, AGENTS.md y planificación presentes. Quedan arranque verificado, pruebas, CI y operación reproducible |
| M01 Identidad y multi-tenancy | Diseño | El [ADR 002](adr/002-aislamiento-institucional.md) documenta el diseño inicial aprobado, condicionado a los requisitos del colegio piloto. Sin sesión, membresías, RBAC, auditoría ni RLS implementados |
| M02 Configuración, M03 Admisiones y matrícula, M04 Estudiantes y familias, M05 Docencia | Diseño | docs/PRD.md y docs/DATABASE.md describen entidades y flujos. El árbol no contiene persistencia ni casos de uso de estos dominios |
| M06 Asistencia, M07 Evaluación, M08 Finanzas escolares | Diseño | Reglas propuestas en docs/DATABASE.md y docs/ROADMAP.md. Sin operaciones ni pantallas ejecutables de estos módulos |
| M09 Comunicación, M10 Portales | Planificados | La portada de app/page.tsx es genérica. Sin bandeja, destinatarios ni vistas por rol |
| M11 RR. HH., M12 Biblioteca e inventario, M13 Servicios complementarios, M14 LMS | Planificados | Alcance descrito en docs/ROADMAP.md. Sin implementación versionada |
| M15 Informes, M16 Administración SaaS, M17 Integraciones | Planificados | Sin resúmenes, aprovisionamiento, planes, API pública ni sincronización en el árbol. El alta asistida de centros y el resumen diario siguen en el corte de piloto propuesto |

### Verificaciones y efecto sobre el plan

- Se contrastaron los metadatos y el SHA de GitHub con las referencias Git. Se enumeraron los archivos del commit y se comparó su árbol con el del commit inicial. Se revisaron manifiesto, bloqueo, scripts, configuración, aplicación y planificación.
- El árbol carece de suites unitarias, de integración y de extremo a extremo. La consulta de ejecuciones de GitHub Actions asociadas a PR para este SHA devolvió cero resultados. La consulta tiene ese alcance concreto.
- El inventario fue estático. Las dependencias no estaban instaladas en la copia examinada. No se ejecutaron instalación, lint, build ni pruebas de producto. El funcionamiento de la aplicación y la disponibilidad de las fuentes durante el build quedan pendientes de M00-001.
- Reutilizar la aplicación existente y su lockfile en M00-001. Documentar qué versión de Node y qué comandos permiten una instalación limpia, ejecutar lint y build y registrar sus resultados. Conservar app/ en la raíz mientras no haya un motivo para moverla. La carpeta src/app/ de docs/REPOSITORY.md es una propuesta.
- En la fase 0 sigue pendiente F0-002 con el centro piloto, especialmente la unidad de asistencia y las excepciones de matrícula. La decisión arquitectónica F0-003 requiere validar los requisitos de segregación. Ninguna de estas tareas se inicia con la revisión del inventario.

## F0-002 · Descubrimiento con el centro piloto

La sección F0-002 de [PRD.md](PRD.md) recoge el recorrido ordinario y dos excepciones para revisar con secretaría. El promotor ha definido tres trimestres habituales, asistencia por sesión de asignatura y un programa con un único turno elegido por alumno, centro y año. El promotor aprobó delegar los permisos de alta y traslado y definió la adjudicación FIFO con elección de turno y cupos por secciones. El FIFO toma el orden de registro de matrícula para la misma oferta y turno. Mañana es la primera opción si hay cupo y la familia no elige otro turno; confirma secretaría o personal autorizado. El promotor aprobó el llenado por orden configurable de secciones dentro del turno. Queda pendiente contrastar los casos de aceptación con el centro piloto. Estado en [PRODUCT_BACKLOG.md](PRODUCT_BACKLOG.md).

**Versión de la aplicación.** Se conserva `0.1.0` para esta entrega documental. El historial Git identifica la revisión de los documentos. Se reevaluará la versión del producto al preparar una entrega con cambios funcionales.

## M00-001 · Arranque local verificado

Base examinada: `main@bc2bff3`. Linux x86-64, Node.js 24.22.3, Corepack 0.36.0 y pnpm 12.25.1. Se usaron dos copias del mismo árbol que empezaron sin `node_modules` ni `.next`. La primera instalación descargó los 354 paquetes. La segunda pudo reutilizar el almacén de pnpm.

| Comprobación | Resultado |
|---|---|
| Instalación con lockfile congelado | Correcta en ambas copias |
| Desarrollo, petición a `/` | Primera copia: HTTP 500 al descargar fuentes de Google. Segunda copia: HTTP 200 y contenido de la portada comprobado |
| ESLint | Salida 0 en ambas copias |
| Compilación con Next.js 16.4.6 | Correcta en ambas copias, incluida la comprobación TypeScript |
| Servidor de producción local, petición a `/` | HTTP 200 y contenido de la portada comprobado en ambas copias |

Con Node.js 26.14.0 se repitió la verificación en Linux x86-64 sobre otra copia limpia de la misma revisión, con Corepack 0.36.0 y pnpm 12.25.1. Se comprobó la versión de Node también dentro de pnpm. La instalación con lockfile congelado, ESLint y la compilación con TypeScript finalizaron correctamente. La portada devolvió HTTP 200 en desarrollo y en producción, con el contenido esperado en ambos casos.

Los comandos reproducibles están en el [README](../README.md). El alcance de esta comprobación es la plantilla web actual. Los módulos escolares tienen sus propios criterios de aceptación.

## M00-002 · Verificación de tipos en pull requests

Base: `main@dbef98d`. El script `typecheck` genera los tipos de rutas de Next.js y ejecuta el compilador TypeScript del proyecto. El workflow lo ejecuta en los pull requests con Node.js 26.14.0 y la versión de pnpm declarada en el repositorio.

Verificación local en Linux x86-64 con Node.js 26.14.0 y pnpm 12.25.1. El comando pasó desde una copia sin tipos generados. Una asignación temporal de texto a un número produjo TS2322 y salida 2. Tras retirar el archivo temporal, la comprobación y ESLint volvieron a pasar. El workflow pasó actionlint 1.7.7. La verificación de tipos pasó en GitHub Actions y el [PR #5](https://github.com/z3nixcr/sicolonet/pull/5) se integró en `965e71d`.

## M00-003 · PostgreSQL local con Docker Compose

Base `main@965e71d`. La rama `chore/M00-003-local-postgres` incorpora PostgreSQL 17.12, el volumen de desarrollo, la plantilla de variables locales y las instrucciones de conexión desde la terminal o el IDE.

| Comprobación | Resultado |
|---|---|
| Configuración con Compose v2.39.4 | Con la contraseña vacía, Compose rechazó la configuración. Con una contraseña de prueba, resolvió el volumen y el enlace a `127.0.0.1` tanto en el puerto predeterminado 5432 como en el alternativo 55432. |
| PostgreSQL 17.12 en Linux, ejecución nativa | Se rechazó una contraseña incorrecta. La conexión TCP autenticada a `sicolonet` permitió insertar una fila y recuperarla tras detener y arrancar el servidor sobre el mismo directorio de datos. |
| Persistencia del volumen con Docker | La fila se conservó al recrear el contenedor. Pasaron las comprobaciones de [PostgreSQL](https://github.com/z3nixcr/sicolonet/actions/runs/47065478713) y [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/47065478725) en el último commit del [PR #6](https://github.com/z3nixcr/sicolonet/pull/6), integrado en `4b81056`. |

## M00-004 · Recuperación de la contraseña local en CI

Base `main@4b81056`, rama `test/M00-004-password-recovery`. El workflow simula una contraseña desactualizada y prueba el restablecimiento por el socket del contenedor. Usa dos contraseñas efímeras y comprueba el acceso por TCP y la conservación de la fila.

En Linux pasaron actionlint 1.7.7 y la validación de sintaxis de Bash. Con PostgreSQL 17.12 nativo se probaron ambas contraseñas y la lectura tras el reinicio y el cambio. En esa ejecución se usaron `pg_ctl` y una sesión TCP autenticada para el cambio. La recuperación por socket y la conservación de la fila pasaron en [GitHub Actions](https://github.com/z3nixcr/sicolonet/actions/runs/47068532525). También pasó [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/47068532396). El [PR #7](https://github.com/z3nixcr/sicolonet/pull/7) se integró en `bf2d5f0`.

## M00-005 · Permisos locales de PostgreSQL

Base `main@bf2d5f0`, rama `feat/M00-005-postgres-roles`. El alta manual crea dos roles en una transacción. El migrador administra los objetos que crea en `public`. Los permisos sobre cada tabla se conceden expresamente. La prueba de CI utiliza una tabla y una política de lectura en la instancia desechable.

En Linux con PostgreSQL 17.12 nativo pasaron las conexiones TCP de ambos roles, la lectura filtrada y las cuatro denegaciones esperadas. Se rechazaron el alta en otra base, las contraseñas vacías, el permiso compartido de creación y el alta repetida. Se conservó una fila anterior al alta. Pasaron actionlint y la validación de sintaxis de Bash.

El [PR #8](https://github.com/z3nixcr/sicolonet/pull/8) se integró en `0fe48d2`. Pasaron las pruebas de [PostgreSQL](https://github.com/z3nixcr/sicolonet/actions/runs/47631229099) y [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/47631229026). El promotor confirmó `COMMIT` y los permisos CREATE esperados en su equipo. La prueba de dos centros con Prisma y conexiones reutilizadas corresponde a M01-002 según el [ADR 002](adr/002-aislamiento-institucional.md).

## M00-006 · Compatibilidad de Prisma con PostgreSQL

Base `main@0fe48d2`. El ensayo genera Prisma Client 7.10.1 en el espacio temporal del runner y utiliza las credenciales efímeras del test de roles. Las consultas sobre `role_probe` comprueban identidad y visibilidad con un proceso por cuenta. El ensayo cubre una política de lectura fija. El aislamiento entre centros en conexiones reutilizadas corresponde a M01-002.

La [matriz publicada de Prisma 7](https://www.prisma.io/docs/orm/v7/reference/system-requirements) incluye Node.js 24. La ejecución con 26.14.0 contrasta el entorno local del promotor. Se integró el [PR #9](https://github.com/z3nixcr/sicolonet/pull/9) en `6e9019f`. Pasaron [PostgreSQL](https://github.com/z3nixcr/sicolonet/actions/runs/48951626615) y [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/48951626617).

## M00-007 · Integración de Prisma ORM

**Fase 1 · E00 / Persistencia · 12 de diciembre de 2026.** Rama `feat/M00-007-prisma-setup`, base `main@6e9019f`. Implementación [`323ea87`](https://github.com/z3nixcr/sicolonet/commit/323ea87b922145dcc9d8cf76ef172a931225d4a3) en la [PR #10](https://github.com/z3nixcr/sicolonet/pull/10). Prisma 7.10.1 genera el cliente en `src/generated/prisma/`. Docker, la aplicación y la CLI usan archivos locales separados. Se mantienen los roles de M00-005 y las pruebas de visibilidad de M00-006. El esquema inicial carece de modelos escolares.

**Resultados locales aportados por el promotor.** Windows x64, Node.js 26.14.0, pnpm 12.25.1 y PostgreSQL 17.12. Pasaron `pnpm install --frozen-lockfile`, `pnpm run test:db`, `pnpm run typecheck`, `pnpm run lint` y `pnpm run build`. Las 12 pruebas de configuración finalizaron sin fallos ni omisiones. La aplicación reutilizó el cliente y carecía de `CREATE` en `public`. El migrador superó la prueba de identidad y privilegios. Tras actualizar tsx a 4.23.15 y esbuild a 0.28.2, la comprobación dejó de mostrar DEP0205.

**Revisión.** Se restauraron checkout y setup-node y se eliminó una generación redundante del cliente temporal. La matriz de PostgreSQL usa el lockfile de la aplicación y credenciales efímeras. En `323ea87` pasaron [PostgreSQL con Node.js 24.22.3 y 26.14.0](https://github.com/z3nixcr/sicolonet/actions/runs/48972414904) y [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/48972414908). En la revisión final `2ee22de` pasaron [PostgreSQL](https://github.com/z3nixcr/sicolonet/actions/runs/48972677399) y [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/48972677401). La PR se integró en `main` mediante [`361cecf`](https://github.com/z3nixcr/sicolonet/commit/361cecfe7caa8dcca59fdac5fb436fdf9d060512). La política de lectura fija no acredita aislamiento entre centros en conexiones reutilizadas. Esa prueba corresponde a M01-002 según el [ADR 002](adr/002-aislamiento-institucional.md).

## M00-008 · Evaluación de ESLint 10

**Fase 1 · E00 / Calidad · 13 de diciembre de 2026.** El promotor verificó en Windows con Node.js 26.14.0 que `main` y `origin/main` apuntaban a `361cecf`. La ejecución previa de `pnpm run lint` con ESLint 9.39.5 terminó sin diagnósticos en `2ee22de`, cuyo contenido coincide con el de la integración.

**Prueba aislada.** Se copiaron `package.json`, `pnpm-lock.yaml` y `pnpm-workspace.yaml` a una carpeta temporal y se activó allí [strictPeerDependencies](https://pnpm.io/settings/peer-dependencies#strictpeerdependencies). El comando `pnpm add --save-dev --save-exact --lockfile-only --ignore-scripts eslint@10.17.0` devolvió `ERR_PNPM_PEER_DEP_ISSUES` y código 1. Los plugins `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2` y `eslint-plugin-react@7.37.5` excluyen ESLint 10 de sus rangos declarados. pnpm añadió `eslint-scope@9.1.3` y `eslint@10.17.0` a `minimumReleaseAgeExclude` solo en la copia temporal. Git no mostró cambios en archivos rastreados del proyecto.

**Deuda técnica y seguimiento.** Se conserva temporalmente ESLint 9.39.5, [fuera de soporte](https://eslint.org/version-support/). La prueba terminó en la resolución de dependencias. Quedan sin comprobar la ejecución de ESLint 10, los tipos y la compilación con esa versión. Cuando cambien los rangos de los plugins o su composición en Next.js, repetir la resolución estricta sin excepciones de compatibilidad. Si pasa, ejecutar `pnpm install --frozen-lockfile`, comparar las reglas activas en TS y TSX, verificar la exclusión del cliente generado de Prisma y ejecutar lint, tipos y compilación con Node.js 24 y 26.

## M00-009 · ESLint y compilación de producción en CI

**Fase 1 · E00 / Calidad · 13 de diciembre de 2026.** Rama `ci/M00-009-lint-build` a partir de `main@8315c57`, que integra la [evaluación de ESLint 10](https://github.com/z3nixcr/sicolonet/pull/11).

El trabajo `Typecheck` conserva Node.js 26.14.0 y la instalación con lockfile congelado. Después de comprobar tipos, ejecuta `pnpm run lint` y `pnpm run build` en pasos separados. Ambos reutilizan las dependencias instaladas. La compilación genera Prisma Client mediante el script del proyecto. Se conserva el workflow independiente de PostgreSQL.

**Verificación.** Se contrastaron los pasos con `package.json` y el workflow anterior. Pasaron la instalación, los tipos, ESLint y la compilación en [GitHub Actions](https://github.com/z3nixcr/sicolonet/actions/runs/49002750279) sobre `7baabbb`. La [PR #12](https://github.com/z3nixcr/sicolonet/pull/12) se integró en `8b1ebd4`.

## M00-010 · Base auxiliar de Prisma

**Fase 1 · E00 / Persistencia · 13 de diciembre de 2026.** Rama `feat/M00-010-prisma-shadow`, base `main@8b1ebd4`. Se reserva `sicolonet_shadow` en la misma instancia local. Su propietario es `sicolonet_migrator` sin `CREATEDB`. La aplicación sigue limitada a la URL principal y se comprueba que no pueda conectar a la auxiliar. La activación requiere el nombre exacto en la misma fuente que la URL del migrador. El [README](../README.md) explica el alta opcional y cómo desactivarla.

**Integración.** La [PR #13](https://github.com/z3nixcr/sicolonet/pull/13) se integró en `9915b6c`. Sobre `a64e647` pasaron [tipos, lint y compilación](https://github.com/z3nixcr/sicolonet/actions/runs/49004479189) y [PostgreSQL](https://github.com/z3nixcr/sicolonet/actions/runs/49004479198). En Node.js 24.22.3 y 26.14.0 pasaron las 17 pruebas de configuración, el rechazo del alta duplicada y la denegación de acceso de la aplicación. En cada versión, las dos comparaciones del historial ficticio con Prisma terminaron sin diferencias. Después se verificaron los registros de la base principal con ambos roles.

**Verificación local aportada por el promotor.** Windows, Node.js 26.14.0, pnpm 12.25.1 y PostgreSQL 17.12. El alta creó la base auxiliar. El migrador se conectó y PostgreSQL rechazó al rol de aplicación por falta de `CONNECT`. Los atributos `SUPERUSER`, `CREATEDB`, `CREATEROLE` y `BYPASSRLS` estaban desactivados en ambas cuentas. Pasaron la instalación con lockfile congelado, `test:db` (17/17), tipos, lint y compilación.

**Activación local.** Al cargar `prisma.config.ts` con `node --import tsx`, el promotor verificó las dos URL efectivas. La principal apunta a `sicolonet` y la auxiliar a `sicolonet_shadow`. Ambas conexiones de la CLI usan `sicolonet_migrator` en el mismo host y puerto. Las cinco comprobaciones pasaron con código de salida `0`. La comparación del historial sintético se limitó a CI.

## Cierre técnico de M00 · Alcance de desarrollo

Las tareas M00-001 a M00-010 dejan verificados el arranque, la instalación reproducible, los controles de PR, la persistencia local, la separación de roles y la configuración de Prisma. El cierre cubre el entorno de desarrollo.

| Seguimiento | Cuándo retomarlo |
|---|---|
| Actualizar ESLint 9.39.5, fuera de soporte | Cuando la configuración admita una versión mantenida sin forzar dependencias. Ver M00-008. |
| Automatizar las copias de seguridad y ensayar la restauración | Antes del piloto con datos reales. La recuperación de contraseñas y la persistencia del volumen cubren escenarios distintos. |
| Evaluar fuentes locales | Al consolidar la interfaz, para reducir la dependencia de la red durante la compilación. |
| Preparar staging y producción | Antes del primer despliegue en cada entorno. |

La prueba de aislamiento entre centros con conexiones reutilizadas corresponde a M01-002 según el [ADR 002](adr/002-aislamiento-institucional.md). El promotor autorizó iniciar M01 tras integrar el cierre.

## M01 · Identidad y aislamiento institucional

**Inicio autorizado el 13 de diciembre de 2026.** La [PR #14](https://github.com/z3nixcr/sicolonet/pull/14) cerró M00 en `da9ed7b`. El promotor confirmó que el personal de administración, secretaría y docencia del piloto dispondrá de correo individual verificable. La selección de Better Auth se aprobó en M01-004. M01-006 centraliza los modelos de identidad. M01-007 incorpora el historial de identidad. Quedan pendientes su aplicación persistente, las rutas de autenticación y la elección del canal de correo.

### M01-002 · Aislamiento en una conexión reutilizada

**Fase 1 · E01 / Persistencia.** La prueba precede a M01-001 porque usa datos ficticios y los roles de M00. La resolución de membresías requiere una sesión válida. El [ADR 002](adr/002-aislamiento-institucional.md) sigue condicionado a los requisitos del centro piloto.

La instancia desechable de CI contiene dos centros con el código `EST-001`. El migrador crea las tablas de prueba y el cliente de Prisma usa `sicolonet_app` con un máximo de una conexión. En cada transacción se comprueban el PID, la identidad, la aplicación de RLS y la ausencia de contexto heredado antes de fijar el centro. La prueba conserva el esquema de Prisma de la aplicación y el historial de comprobación de la base auxiliar.

| Escenario | Resultado exigido |
|---|---|
| Centro A | Lee sus filas, confirma un alta y una edición propias y matricula a su alumno. No puede escribir para B, trasladar una fila a B, modificar o borrar filas de B ni matricular a un alumno exclusivo de B. |
| Centro B | Ve sus datos originales. La reversión deliberada deshace su alta y su baja sin afectar a los cambios confirmados de A. |
| Sin centro o con contexto inválido | No se ven alumnos ni matrículas. Se rechaza el alta. El contexto queda limpio tras confirmar y revertir. |

**Integrada el 13 de diciembre de 2026** mediante la [PR #15](https://github.com/z3nixcr/sicolonet/pull/15) en `b5a3710`. La [matriz PostgreSQL](https://github.com/z3nixcr/sicolonet/actions/runs/49119178129) superó 17 comprobaciones de configuración y las nueve transacciones de aislamiento en cada versión de Node.js (24.22.3 y 26.14.0). Se verificó el mismo PID dentro de cada ejecución. [Tipos, lint y compilación](https://github.com/z3nixcr/sicolonet/actions/runs/49119178158) superados. El aislamiento de filas presupone que el servidor elige un centro autorizado. Las comprobaciones de membresías, permisos sobre recursos y revocación requieren pruebas adicionales.

### M01-003 · Compatibilidad declarada de Better Auth

**Fase 1 · E01 / Autenticación · 13 de diciembre de 2026.** Sobre `main` en `b5a3710`, las seis dependencias compartidas satisfacen los ocho rangos comprobados en Better Auth 1.7.30 y su adaptador Prisma. El [ADR 006](adr/006-autenticacion-del-piloto.md) recoge las alternativas y las pruebas propuestas. El adaptador requiere activar explícitamente las transacciones para probar la recuperación y la revocación conjunta.

**Integrada** mediante la [PR #16](https://github.com/z3nixcr/sicolonet/pull/16) en `fd4a516`.

### M01-004 · Sesiones y recuperación con Better Auth

**Fase 1 · E01 / Autenticación · 14 de diciembre de 2026.** Rama `test/M01-004-better-auth-probe`, base `main@fd4a516`. El promotor aprobó la elección para el piloto. El [ADR 006](adr/006-autenticacion-del-piloto.md) distingue esa decisión de la futura integración.

- En la copia local de Windows pasaron 14 escenarios por versión de Node.js (24.22.3 y 26.14.0). Se verificó la eliminación de los contenedores. El fallo deliberado del primer cambio de contraseña permitió comprobar la reversión. Tipos, lint y build locales pasaron en 26.14.0.
- En la copia temporal, `pnpm audit --prod` terminó con 0 y la auditoría completa con 1. El lockfile original ya contenía las versiones afectadas de Effect y minimatch. M00-012 y M00-013 registran su seguimiento por separado. La obsolescencia de ESLint se trata en M00-008.
- El [workflow de la PR](../.github/workflows/auth-probe.yml) repite compilación y pruebas en Linux con ambas versiones. Consultar los trabajos de cada revisión para conocer su resultado. Antes de M01-005 el ensayo resolvía su propio lockfile en cada ejecución.
- Prueba integrada mediante la [PR #17](https://github.com/z3nixcr/sicolonet/pull/17) en `6edc976`. La PR conservó el esquema y las dependencias del proyecto principal. M01-001 sigue dependiendo de una sesión validada y un contrato de membresía.

## M00-012 · Corrección de Effect en las herramientas de Prisma

**14 de diciembre de 2026 · E00 / Dependencias.** Rama `fix/M00-012-effect-security`, base `main@6edc976`. [Prisma 7.10.1](https://github.com/prisma/orm/issues/31125) fija Effect 3.20.0. El [aviso de seguridad](https://github.com/advisories/GHSA-7589-6fvf-x4pw) se corrige en 3.22.1. El override afecta exclusivamente a `@prisma/config@7.10.1`. Se mantienen la versión de Prisma, los permisos de instalación y la política de auditoría.

**Resultados aportados por el promotor.** En una copia temporal de Windows con Node.js 26.14.0 y pnpm 12.25.1 coincidió la integridad SHA-512 del paquete con el registro. Pasaron la instalación congelada, la validación del esquema, la generación del cliente, las 17 pruebas de configuración, tipos, lint y compilación. `pnpm why effect` mostró únicamente 3.22.1. La auditoría de producción quedó limpia y la de nivel alto terminó con 0. La completa terminó con 1 por minimatch, pendiente en M00-013.

**Integración y retirada.** La [PR #18](https://github.com/z3nixcr/sicolonet/pull/18) se integró en `68c5223`. Al actualizar Prisma, quitar la regla y regenerar el lockfile en una copia de prueba. Repetir `pnpm why effect`, la auditoría completa y las pruebas de CI para confirmar que la corrección se mantiene.

## M00-013 · Actualización de minimatch en las herramientas de lint

**14 de diciembre de 2026 · E00 / Dependencias.** Rama `fix/M00-013-minimatch-security`, base `main@68c5223`. En una copia temporal, `pnpm update minimatch --lockfile-only --ignore-scripts` actualizó de 11.0.9 a 11.0.13 la versión que usa `@typescript-eslint/typescript-estree` y resolvió [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w). Se mantienen minimatch 3.1.5 y Effect 3.22.1. El cambio de dependencias se limita a cuatro líneas de `pnpm-lock.yaml`.

**Validación local del promotor.** En Windows con Node.js 26.14.0 y pnpm 12.25.1 pasaron la instalación con `--frozen-lockfile`, la validación del esquema, la generación del cliente, las 17 pruebas de configuración, tipos, lint y compilación. Tanto `pnpm audit --prod` como `pnpm audit` terminaron con código 0 y sin avisos de vulnerabilidades. El identificador del lockfile se mantuvo en `f66f8fa` durante las pruebas. El seguimiento de ESLint continúa en M00-008.

## M01-005 · Better Auth como dependencia directa

**14 de diciembre de 2026 · E01 / Autenticación.** Rama `feat/M01-005-better-auth-dependency`, base `main@8a45cb0`, tras la integración de M00-013 en la [PR #19](https://github.com/z3nixcr/sicolonet/pull/19). El [ensayo](../scripts/auth-probe/run.sh) instala Better Auth 1.7.30 desde el lockfile del proyecto y mantiene las comprobaciones estrictas de dependencias y antigüedad en la copia temporal. La [PR #20](https://github.com/z3nixcr/sicolonet/pull/20) se integró en `895f389` sin modificar el esquema ni las rutas de la aplicación.

**Validación local del promotor.** En una copia temporal de Windows con Node.js 26.14.0 y pnpm 12.25.1 pasaron la instalación congelada, cinco importaciones, la validación y generación de Prisma, las 17 pruebas de configuración, tipos, lint y compilación. Ambas auditorías terminaron con código 0. La instalación y las pruebas conservaron el manifiesto, el lockfile `672cb48` y la política temporal. El [ADR 006](adr/006-autenticacion-del-piloto.md) recoge el alcance de la integración pendiente.

## M01-006 · Esquema de identidad

**14 de diciembre de 2026 · E01 / Identidad.** Base `main@895f389`. [Prisma](../prisma/schema.prisma) reúne los cuatro modelos de Better Auth. El [ensayo](../scripts/auth-probe/run.sh) usa el archivo directamente y reserva las rutas y los datos sintéticos para la copia temporal. El [ADR 006](adr/006-autenticacion-del-piloto.md) registra las decisiones sobre identificadores, correo, cascadas y nombres de tablas.

**Verificación.** El esquema coincide byte por byte con el que generaba el ensayo de la PR #20. La validación en ejecución de este cambio corresponde a la CI de su propia PR. M01-007 aborda la migración, la normalización del correo y los permisos. El cliente generado ya expone los modelos antes de que existan las tablas persistentes.

## M01-007 · Primera migración de identidad

**15 de diciembre de 2026 · E01 / Identidad.** Base `main@fea4d29` tras la [PR #21](https://github.com/z3nixcr/sicolonet/pull/21). La migración `20261215000000_identity` incorpora los permisos y la restricción de correo del [ADR 006](adr/006-autenticacion-del-piloto.md). Su SHA-256 es `30f69f48ac8046b3e5d5dc7792c38a51b70448f331b11c8f1122a1aeb3836ef5`.

**Ensayo local aportado por el promotor.** En Windows con Node.js 26.14.0, Prisma 7.10.1 y PostgreSQL 17.12 desechable se comprobaron la reversión del DDL, los permisos, las restricciones y las cascadas. Prisma registró la migración una sola vez. Pasaron el segundo despliegue, la comparación con el esquema y la reproducción en la base auxiliar. Los 14 escenarios de Better Auth pasaron con permisos restringidos y el historial se mantuvo intacto.

**Cierre local confirmado por el promotor.** Tras integrar la [PR #22](https://github.com/z3nixcr/sicolonet/pull/22) en `4ec756f`, se verificó una copia previa y se autorizó la aplicación a PostgreSQL local persistente. Pasaron el despliegue, el estado y la comparación de Prisma, la comprobación del historial y su checksum, los permisos y la restricción de correo. Pasaron las 17 pruebas de configuración, la conexión de ambos roles, tipos, lint y compilación. Se retiró el directorio temporal y se conservaron la copia y su SHA-256.

## M01-008 · Configuración del servidor de autenticación

**15 de diciembre de 2026 · E01 / Identidad.** Base `main@4ec756f`. La [fábrica del servidor](../src/lib/auth/server.ts) recibe la entrega de correo y reutiliza Prisma. El [ensayo](../scripts/auth-probe/run.sh) consume esa misma configuración. Las variables de autenticación se validan al crear la instancia. Las rutas públicas y el correo real siguen pendientes.

**Cierre de M01-008.** La [PR #23](https://github.com/z3nixcr/sicolonet/pull/23) se integró en `c5ed44f`. Pasaron los cinco trabajos de CI de la PR. El [ensayo de Better Auth](https://github.com/z3nixcr/sicolonet/actions/runs/49518986193) comprobó en Node.js 24 y 26 los atributos de la cookie, el rechazo del cierre de sesión desde otro origen y los 14 escenarios de autenticación y recuperación.

**Verificación local del promotor.** En Windows con Node.js 26.14.0 pasaron las 6 pruebas de configuración de autenticación, las 17 de configuración PostgreSQL, las comprobaciones de ambos roles, tipos, lint y compilación. Prisma indicó que el esquema estaba actualizado. Las dos auditorías de pnpm finalizaron sin vulnerabilidades conocidas. Se confirmó la ausencia de rutas públicas de autenticación.

## M01-009 · Estrategia de correo transaccional

**15 de diciembre de 2026 · E01 / Identidad.** Base `main@c5ed44f`. El responsable aprobó la estrategia del [ADR 007](adr/007-correo-transaccional.md) con 0 USD de gasto adicional inicial y sin dominio propio. Se mantiene el buzón en memoria del ensayo. El [backlog](PRODUCT_BACKLOG.md) reserva Mailpit, las plantillas, el transporte local y las pruebas de abuso y fallos para M01-010 a M01-013.

**Cierre de M01-009.** La [PR #24](https://github.com/z3nixcr/sicolonet/pull/24) se integró en `f2950fa`. Pasaron la instalación congelada, tipos, lint y compilación en CI. El canal real sigue pendiente de evaluación y aprobación.

## M01-010 · Mailpit local opcional

**15 de diciembre de 2026 · E01 / Identidad.** Base `main@f2950fa`. El [proyecto independiente](../compose.mailpit.yaml) publica SMTP y web en la interfaz local. El [README](../README.md#mailpit-local-opcional) describe la prueba sintética y la retirada del servicio. Se mantienen el Compose de PostgreSQL y el buzón en memoria del ensayo de autenticación.

**Cierre de M01-010.** La [PR #25](https://github.com/z3nixcr/sicolonet/pull/25) se integró en `87ed1fd`. La [CI de Mailpit](https://github.com/z3nixcr/sicolonet/actions/runs/49541712218) comprobó la recepción de un mensaje antes de cada prueba de vaciado. El promotor confirmó en Windows la recepción por API y la visualización del mensaje sintético. Tras detener y arrancar el mismo contenedor, el buzón quedó vacío. Después de un segundo envío y una recreación, cambió el identificador y se confirmó de nuevo el vaciado. Se retiraron el contenedor y la red de Mailpit. PostgreSQL siguió saludable con el mismo identificador e instante de arranque. Prisma indicó que el esquema estaba actualizado.

## M01-011 · Plantillas de correo de autenticación

**15 de diciembre de 2026 · E01 / Identidad.** Base `main@87ed1fd`. Las [plantillas](../src/lib/auth/mail.ts) generan mensajes de verificación y recuperación en español conforme al [ADR 007](adr/007-correo-transaccional.md). Las [pruebas](../scripts/auth-probe/mail.test.mjs) cubren ambos formatos y el rechazo de enlaces incorrectos. El ensayo en memoria invoca el generador con los enlaces de Better Auth.

**Verificación.** La [PR #26](https://github.com/z3nixcr/sicolonet/pull/26) se integró en `abeb04d`. Pasaron las 12 pruebas de configuración y plantillas. El promotor revisó las vistas de escritorio y el texto plano con datos sintéticos. Queda pendiente comprobar la presentación en clientes de correo antes del piloto.

## M00-014 · Actualizar mysql2 en el árbol de Prisma

**27 de diciembre de 2026 · E00 / Dependencias.** Base `main@abeb04d`, tras la [PR #26](https://github.com/z3nixcr/sicolonet/pull/26). La auditoría de producción y la completa detectaron [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9) en mysql2 3.24.4. SicoloNet utiliza PostgreSQL. Prisma 7.10.1 fija esa versión del controlador MySQL y Better Auth 1.7.30 lo admite como dependencia par opcional. La regla `prisma@7.10.1>mysql2` fija 3.27.0 para Prisma. El lockfile resuelve esa misma versión para Better Auth y elimina `named-placeholders`. Se conservan el manifiesto, la política de instalación y la regla de Effect.

**Validación local del promotor.** En una copia temporal de Windows con Node.js 26.14.0 y pnpm 12.25.1 se verificaron la integridad SHA-512 del registro, el diff del lockfile y la resolución desde ambos paquetes. Pasaron la instalación congelada, la validación y generación de Prisma, 17 pruebas de configuración de base de datos, 12 de autenticación y correo, tipos, lint y compilación. Ambas auditorías terminaron sin avisos de vulnerabilidades. El lockfile conservó el identificador `6f11b03` durante las pruebas.

**Cierre.** La [PR #27](https://github.com/z3nixcr/sicolonet/pull/27) se integró en `8c3111d`. Pasaron los cinco trabajos de CI, incluidos los 14 escenarios de autenticación con PostgreSQL temporal en Node.js 24 y 26. En `main`, el promotor confirmó las 29 pruebas locales, tipos, lint, compilación y ambas auditorías sin avisos de vulnerabilidades. Al actualizar Prisma, retirar la regla si ambas rutas resuelven una versión corregida sin ella y repetir las auditorías y el ensayo.

## M01-012 · Transporte SMTP local

**27 de diciembre de 2026 · E01 / Identidad.** Base `main@8c3111d`. El [transporte de desarrollo](../src/lib/auth/mailpit.ts) implementa `SendAuthMail` con las dos plantillas y curl, sin nuevas dependencias ni credenciales. El [ADR 007](adr/007-correo-transaccional.md) mantiene separados el buzón en memoria, Mailpit y el futuro canal real.

**Verificación.** El [flujo de Mailpit](../.github/workflows/mailpit.yml) prueba ambos mensajes sintéticos, la restricción de destinatarios y el error de entrega al detener SMTP. La [CI de autenticación](../.github/workflows/auth-probe.yml) conserva sus pruebas con PostgreSQL temporal sin depender de Mailpit. M01-013 abarca tiempos de respuesta y prevención de abuso.

**Cierre de M01-012.** La [PR #28](https://github.com/z3nixcr/sicolonet/pull/28) se integró en `a442910`. En Windows el promotor comprobó ambas plantillas en Mailpit, el fallo controlado con SMTP detenido y la recuperación del servicio. Pasaron tipos, lint, compilación y ambas auditorías. La vista móvil de Mailpit es una simulación. Antes de usar buzones externos conviene comprobar el contraste de los botones si el cliente omite el fondo.

## M01-013 · Abuso y fallos de entrega

**27 de diciembre de 2026 · E01 / Identidad.** Base `main@a442910`. El [ensayo](../scripts/auth-probe/recovery.mjs) separa la admisión de la consulta y el envío. El [ADR 007](adr/007-correo-transaccional.md) describe sus límites. Continúan cerradas las rutas públicas y la entrega externa.

**Cierre de M01-013.** La [PR #29](https://github.com/z3nixcr/sicolonet/pull/29) integró `a5275dd` en `609f285`. Ambas revisiones comparten el mismo árbol. En [Node.js 24.22.3 y 26.14.0](https://github.com/z3nixcr/sicolonet/actions/runs/52131219734) pasaron las 22 pruebas y los 14 escenarios por versión, con comprobaciones de entrega lenta y fallida en el ensayo con PostgreSQL desechable. [Mailpit](https://github.com/z3nixcr/sicolonet/actions/runs/52131219832) confirmó un intento por par de solicitudes duplicadas con SMTP activo y detenido. Los tiempos medidos corresponden al acuse en memoria. La latencia HTTP del despliegue sigue pendiente de medición.

## M01-014 · Contrato de identidad, institución y membresía

**28 de diciembre de 2026 · E01 / Acceso.** Base `main@609f285`. El responsable aprobó las siete decisiones del [ADR 008](adr/008-identidad-institucion-membresia.md). El contrato distingue cuenta y persona, institución y sede, y define una membresía por cuenta y centro con roles locales. El caso de uso resolverá el vínculo por identidad antes de establecer el ámbito institucional dentro de la misma transacción.

**Alcance y riesgo.** Se actualizan el [registro de decisiones](DECISIONS.md), la [arquitectura](ARCHITECTURE.md), el [modelo lógico](DATABASE.md) y el [backlog](PRODUCT_BACKLOG.md). La revisión documental contrasta estos textos con los ADR 002 y 006 y el esquema vigente. El ensayo de M01-002 aún no demuestra la autorización de la consulta inicial. Quedan pendientes su implementación y las pruebas del ADR 008.

**Cierre de M01-014.** La [PR #30](https://github.com/z3nixcr/sicolonet/pull/30) se integró en `1a3513d` con el árbol de `dcd33c5`. La [CI de la PR](https://github.com/z3nixcr/sicolonet/actions/runs/52300060612) superó instalación congelada, tipos, lint y compilación.

## M01-015 · Modelo Prisma institucional mínimo

**28 de diciembre de 2026 · E01 / Acceso.** Base `main@1a3513d`. El [candidato](DATABASE.md#candidato-institucional-de-m01-015) añade seis modelos y el estado de la membresía en una copia temporal. El esquema principal, las dependencias y el historial versionado permanecen intactos.

**Verificación prevista.** El [ensayo de autenticación](../scripts/auth-probe/run.sh) comprueba los tipos generados y prueba las restricciones con dos centros sintéticos como migrador en PostgreSQL desechable. Buscar ambos mensajes `PASS M01-015` y la regresión de los 14 escenarios. La prueba de integridad no mide el acceso del rol de aplicación a las nuevas tablas.

**30 de diciembre de 2026 · Limpieza en Windows.** Base `main@fb27ca8`. Tras validar y retirar la unión, `rmSync` devolvió `EPERM`. Con Node.js 26.14.0, la variante en memoria con eliminación asíncrona completó seis ejecuciones seguidas sin residuos. La [regresión](../scripts/auth-probe/institution/workspace.test.ts) cubre la conservación del destino, los fallos de validación y los fallos de limpieza. Verificar el comando con `tsx` en Windows y el ensayo completo en Linux en la [CI](../.github/workflows/auth-probe.yml).

## M00-015 · Actualización selectiva de minimatch

**30 de diciembre de 2026 · E00 / Dependencias.** Base `main@fbed535`. Tras la [PR #32](https://github.com/z3nixcr/sicolonet/pull/32), el promotor confirmó en Windows las cuatro pruebas de limpieza y la preparación de M01-015 con `tsx`, sin directorios residuales ni cambios en Prisma. Pasaron tipos, lint y compilación. La auditoría de producción quedó limpia y la completa detectó [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) en `minimatch@11.0.13`.

**Resolución.** En una copia temporal de Windows, `pnpm update minimatch --lockfile-only --ignore-scripts` con pnpm 12.25.1 resolvió `minimatch@11.0.30` dentro del rango `^11.0.1` de `@typescript-eslint/typescript-estree@8.74.0`. El cambio de doce líneas incluye `@isaacs/nonrecursive-glob-match@1.1.14` y `brace-expansion@5.1.6`. Se mantienen minimatch 3.1.5, Effect 3.22.1 y mysql2 3.27.0. El manifiesto y la configuración de pnpm permanecen intactos.

**Validación local del promotor.** Con Node.js 26.14.0 se comprobó la integridad SHA-512 de los tres paquetes frente al registro. Pasaron la instalación congelada, la validación y la generación de Prisma, las 17 pruebas de configuración de PostgreSQL, las 26 de autenticación, correo, recuperación y limpieza, y el ensayo de preparación de M01-015. También pasaron tipos, lint, compilación y ambas auditorías. El lockfile conservó el identificador Git `838ed380450dbe6a994a6d9a5eb7ee28d37fe812` y no quedaron temporales de M01-015.

**Integración.** El promotor confirmó en Windows la [PR #33](https://github.com/z3nixcr/sicolonet/pull/33) en `main@700b3f2`. El lockfile coincide con el validado. Pasaron instalación congelada, auditorías de producción y completa, tipos, lint, compilación y preparación institucional. El directorio temporal se eliminó.

## M01-016 · Ensayo de acceso institucional

**30 de diciembre de 2026 · E01 / Acceso.** Base `main@700b3f2`. Se prepara el [ensayo de acceso](DATABASE.md#ensayo-de-acceso-institucional-de-m01-016) del [ADR 008](adr/008-identidad-institucion-membresia.md) en PostgreSQL desechable. Una credencial sintética identifica la cuenta y una autorización privada por transacción limita el acceso por centro, operación y asignación.

**Verificación prevista.** Comprobar las seis fases y el historial de migraciones en la [CI de autenticación](../.github/workflows/auth-probe.yml) con Node.js 24 y 26. Revisar la denegación tras revocar el acceso y la reutilización de conexión tras confirmar o revertir.

**Límites.** Quedan pendientes la sesión real, el orden de operaciones concurrentes y el coste y ciclo de vida del registro de ámbito. M01-017 requiere autorización propia. El esquema principal, las migraciones, las rutas públicas y la base persistente quedan fuera del ensayo.

**Integración.** El 1 de enero de 2027 el promotor confirmó la [PR #34](https://github.com/z3nixcr/sicolonet/pull/34) en Windows con el mismo árbol que pasó la [CI](https://github.com/z3nixcr/sicolonet/actions/runs/52779386431). En Linux, Node.js 24 y 26 superaron las seis fases con PostgreSQL desechable y conservaron el historial. En Windows pasaron las cuatro pruebas de limpieza, la preparación del modelo, los tipos, lint y la compilación.

## M00-016 · Actualización selectiva de js-yaml

**1 de enero de 2027 · E00 / Dependencias.** Base `main@07229af`. La auditoría de producción terminó con código 0. La completa devolvió 1 por [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j), de gravedad alta. La PR #34 conservó el lockfile de M00-015. Las 27 rutas informadas llegan a la misma versión vulnerable.

**Cambio propuesto.** Actualizar de 4.3.2 a 4.3.3 la resolución de `js-yaml` que consume `@eslint/eslintrc@3.3.7` dentro del rango `^4.3.2`. Se mantienen `argparse@2.0.1`, las demás versiones, el manifiesto y las políticas de instalación. El cambio se limita a cuatro líneas del lockfile y la documentación de seguimiento.

**Verificación.** La integridad SHA-512 del candidato coincide con la publicada por npm para la versión 4.3.3. El identificador Git del lockfile es `2a5ed1053761075fa4dcd7ca6c370ae0d20b0f02`. Comprobar instalación congelada, resolución efectiva, regresiones y auditorías antes de integrar. La migración institucional de M01-017 y la base persistente quedan fuera de esta corrección.

**Integración.** La [PR #35](https://github.com/z3nixcr/sicolonet/pull/35) quedó integrada en `b450281`. En Windows el promotor verificó árbol, lockfile, instalación congelada, versiones, auditorías con código 0, tipos, lint, compilación y preparación institucional. La copia temporal usaba CRLF y se eliminó tras comprobar su contenido.

## M01-017 · Migración institucional

**1 de enero de 2027 · E01 / Acceso.** Base `main@b450281`. El esquema Prisma incorpora los seis modelos y `MembershipStatus`. La [migración](DATABASE.md#migración-institucional-de-m01-017) activa RLS sin concesiones directas a la aplicación. La primera migración permanece intacta. Las tablas y credenciales de prueba quedan en el ensayo.

**Cierre.** La [PR #36](https://github.com/z3nixcr/sicolonet/pull/36) se integró en `0576f74`. La [CI](https://github.com/z3nixcr/sicolonet/actions/runs/53121717932) verificó en Node.js 24.22.3 y 26.14.0 la reversión del DDL, la actualización desde identidad, el aislamiento y la reutilización de la conexión. Pasaron las altas simultáneas y ambos órdenes de escritura y retirada del acceso.

**Verificación local aportada por el promotor.** Se inspeccionó el destino en solo lectura, se verificó la copia con SHA-256 y se ensayó su restauración aislada. Tras autorización independiente, se aplicó únicamente `20270101000000_institution` en PostgreSQL 17.12. Coincidieron ambas sumas del historial, los datos anteriores y los permisos de identidad. Las seis tablas estaban vacías, con 15 restricciones validadas y RLS activa para la aplicación. Las seis lecturas directas fueron rechazadas. Pasaron el estado y la comparación de Prisma, las 17 pruebas de configuración, la conexión de ambos roles, tipos, lint y compilación. Se conservó el respaldo.

## M01-018 · Contratos TypeScript

**E01 / Acceso · Base `main@0576f74`.** Los [contratos](../src/modules/identity/index.ts) distinguen cuenta, centro, membresía y rol. El [dominio](../src/modules/identity/domain/membership.ts) calcula cambios y exige una nueva concesión explícita tras revocar. El plan conserva la clave de la membresía e indica el tratamiento de las asignaciones y los datos de auditoría.

**Cierre.** La [PR #37](https://github.com/z3nixcr/sicolonet/pull/37) se integró en `50c1d5c`. Los siete trabajos de CI pasaron. En [TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/53150386967) y en Windows con Node.js 26.14.0 pasaron las 18 pruebas de identidad, la comprobación de tipos, lint y compilación. El promotor confirmó commit y árbol, instalación congelada, ambas auditorías sin avisos de vulnerabilidad y ausencia de cambios en Prisma.

## M01-001 · Resolución de membresía

**1 de enero de 2027 · E01 / Acceso · Base `main@50c1d5c`.** Se prepara la resolución por operación siguiendo el [ADR 008](adr/008-identidad-institucion-membresia.md). El permiso lo elige el servidor. La sesión se valida con Better Auth y se comprueba de nuevo en la transacción de acceso. El [ensayo](DATABASE.md#resolución-de-membresía-de-m01-001) utiliza cuentas ficticias y separa la credencial de autenticación de la que ejecuta la consulta institucional.

**Verificación prevista.** Ejecutar `pnpm run test:identity`, tipos, lint y compilación. En la [CI de autenticación](../.github/workflows/auth-probe.yml), comprobar los mensajes `PASS M01-001` en ambas versiones de Node.js, incluida la conservación del historial.

**Límites.** La función y el rol solo se instalan en PostgreSQL desechable. Antes de habilitar operaciones reales quedan pendientes la revisión de credenciales, el ciclo de vida del ámbito, la concurrencia de cambios de sesión y permisos, la auditoría y las políticas de cada recurso. No se abre ninguna ruta ni se añade una migración.

**Cierre de M01-001 · 2 de enero de 2027.** La [PR #38](https://github.com/z3nixcr/sicolonet/pull/38) se integró en `b599078`. Pasaron los siete trabajos de CI. El [ensayo de autenticación](https://github.com/z3nixcr/sicolonet/actions/runs/53154024980) verificó la resolución con Node.js 24.22.3 y 26.14.0 en PostgreSQL desechable. En Windows con Node.js 26.14.0 el promotor confirmó commit y árbol, instalación congelada, 24 pruebas de identidad y 17 de configuración. Pasaron tipos, lint y compilación. Ambas auditorías terminaron sin vulnerabilidades conocidas. Prisma y el lockfile quedaron sin cambios. El rol de acceso y la función de prueba permanecen fuera de la base persistente.

## M01-019 · Revocación durante una operación

**2 de enero de 2027 · E01 / Acceso · Base `main@b599078`.** El [ADR 008](adr/008-identidad-institucion-membresia.md) requiere definir el orden de una revocación concurrente antes de habilitar escrituras. El ensayo de M01-017 utilizaba un comprobante sintético. El [nuevo ensayo](DATABASE.md#revocación-concurrente-de-m01-019) usa la operación de M01-001 con sesiones emitidas por Better Auth.

**Verificación prevista.** Revisar los veinte casos de M01-019 en cada versión de Node.js del flujo de Better Auth, los errores de consulta y la comparación del historial de migraciones. Conservar las comprobaciones de M01-001. Este ensayo no habilita rutas, concesiones permanentes ni operaciones escolares reales.

**Cierre de M01-019 · 2 de enero de 2027.** La [PR #39](https://github.com/z3nixcr/sicolonet/pull/39) se integró en `9114908`. Pasaron los cuatro trabajos de CI. En el [ensayo de Better Auth](https://github.com/z3nixcr/sicolonet/actions/runs/53167127908) pasaron los mismos veinte casos con Node.js 24.22.3 y 26.14.0. El contador de errores de consulta permaneció estable, se conservaron los cinco resultados de M01-001 y el historial de migraciones quedó intacto. También pasó el [flujo de TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/53167127878).

En Windows con Node.js 26.14.0 el promotor confirmó commit y árbol, instalación congelada y 45 pruebas locales (24 de identidad, 17 de configuración y 4 del directorio temporal). Pasaron la preparación aislada del modelo, tipos, lint, compilación y ambas auditorías. No quedaron directorios temporales del ensayo ni cambios en Prisma o el lockfile. La prueba concurrente utilizó PostgreSQL desechable en CI.

## M01-020 · Diseño del acceso institucional persistente

**2 de enero de 2027 · E01 / Acceso · Base `main@9114908`.** El [ADR 009](adr/009-acceso-institucional-persistente.md) propone cómo separar credenciales, acotar la autorización por operación, exigir políticas por recurso y conservar una auditoría de cambios críticos. La [matriz P1 a P10](DATABASE.md#pruebas-propuestas-para-m01-020) recoge las verificaciones futuras.

**Revisión pendiente.** Decidir si se acepta el diseño para ensayarlo. Quedan por medir el coste y la limpieza de los registros de ámbito, verificar los privilegios internos y acordar con el piloto la disponibilidad, el acceso a la auditoría y la retención. Esta etapa solo modifica documentación. Los ensayos de implementación y cualquier actuación sobre la base persistente requieren autorizaciones independientes.

**Cierre de M01-020 · 2 de enero de 2027.** La [PR #40](https://github.com/z3nixcr/sicolonet/pull/40) se integró en `80480d0`. Pasó el [flujo de TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/53273669537), incluidas 24 pruebas de identidad, lint y compilación. En Windows el promotor verificó commit, árbol y siete cambios Markdown. Pasaron `git diff --check` y la comparación de código, scripts, Prisma y dependencias. Tras esa revisión aceptó el ADR 009 como diseño para ensayos. La conservación, la disponibilidad y las condiciones del centro piloto siguen abiertas.

## M01-021 · Credenciales y privilegios mínimos

**2 de enero de 2027 · E01 / Acceso · Base `main@80480d0`.** El promotor autorizó preparar y validar [P1 y P2](DATABASE.md#credenciales-y-privilegios-de-m01-021) en PostgreSQL desechable. El operador separa la propiedad de las funciones, comprueba los permisos y rota las dos credenciales de ejecución por separado. El ensayo reutiliza la prueba de sesiones de Better Auth y los veinte casos de revocación concurrente.

**Verificación prevista.** Revisar los resultados de M01-021, M01-001 y M01-019 en Node.js 24 y 26. Confirmar que no cambia el historial de migraciones. El permiso sobre marcas temporales de identidad y la pausa sin tráfico real quedan documentados para revisión. La limpieza y el coste de los registros de ámbito, los recursos reales y la auditoría requieren pasos posteriores.

**Cierre de M01-021 · 2 de enero de 2027.** La [PR #41](https://github.com/z3nixcr/sicolonet/pull/41) se integró en `de1e882`. Pasaron la [CI de acceso](https://github.com/z3nixcr/sicolonet/actions/runs/53276046010) en Node.js 24 y 26, la comprobación de Windows y el [flujo de TypeScript](https://github.com/z3nixcr/sicolonet/actions/runs/53276046009). La verificación local confirmó el commit y el árbol, la instalación congelada, la sintaxis del controlador, 45 pruebas, la preparación aislada, tipos, lint, compilación y ambas auditorías sin hallazgos. La comparación de aplicación, Prisma y dependencias quedó vacía. El rol interno conserva permiso técnico sobre `User.updatedAt` y `Session.updatedAt`. Se mantiene limitado al ensayo y requiere revisión antes de desplegar.

## M01-022 · Duración y limpieza del ámbito

**2 de enero de 2027 · E01 / Acceso · Base `main@de1e882`.** El promotor autorizó preparar y validar [P3 y P5](DATABASE.md#ciclo-del-ámbito-de-m01-022) en PostgreSQL desechable. Se ensayan el control de una sola apertura, la cancelación y la reutilización de conexión entre centros. Un trabajador independiente elimina filas confirmadas mientras otra operación conserva su permiso. El ensayo interrumpe y reanuda la limpieza.

**Verificación prevista.** Revisar en ambas versiones de Node.js los seis casos del adaptador, los seis mensajes de M01-022, las regresiones de permisos, sesiones y revocación y la conservación del historial de Prisma. La protección ante puntos de guardado reside en el adaptador de prueba. El marcador de auditoría es sintético. La medición de coste y cualquier incorporación a la aplicación requieren autorización posterior.

**Registro para próximas sesiones.** Fecha, módulo e historia, tarea activa, rama y SHA, cambios reales, verificaciones y resultados, bloqueo o riesgo, ADR aplicable y siguiente acción autorizada.
