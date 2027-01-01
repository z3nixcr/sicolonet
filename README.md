# SicoloNet

Plataforma de gestión escolar para múltiples instituciones. La aplicación actual muestra la portada inicial de Next.js. La portada se puede abrir sin una base activa ni credenciales.

## Arranque local

Desde la raíz del repositorio, con Node.js y Corepack disponibles:

```sh
node --version
corepack --version
corepack pnpm --version
corepack pnpm install --frozen-lockfile
corepack pnpm run dev
```

Entorno verificado en Linux x86-64 con Node.js `24.22.3` y `26.14.0`, en ambos casos con Corepack `0.36.0` y pnpm `12.25.1`. Corepack selecciona la versión de pnpm indicada en `package.json`. El primer uso necesita acceso al registro de paquetes. Si tu instalación de Node.js no incluye Corepack y ya tienes pnpm `12.25.1`, puedes ejecutar los comandos `pnpm` directamente.

Abre [localhost:3000](http://localhost:3000) y comprueba que aparece la portada de Next.js. Si el puerto está ocupado, usa la dirección que imprima el servidor. Detén el proceso con Ctrl+C.

## Verificación de tipos desde el IDE

Abre en tu editor la carpeta que contiene `package.json` y ejecuta estos comandos en su terminal integrada después de instalar las dependencias. Funcionan también en una terminal independiente, incluido PowerShell.

```sh
node --version
corepack pnpm run typecheck
```

La primera línea muestra qué Node.js utiliza esa terminal. El script `typecheck` genera Prisma Client y los tipos de rutas de Next.js y comprueba el proyecto con TypeScript.

En VS Code, abre un archivo `.ts` o `.tsx`. En la paleta de comandos, elige **TypeScript: Select TypeScript Version** → **Use Workspace Version** para obtener diagnósticos con la versión instalada en el proyecto. En otros IDE, selecciona `node_modules/typescript` si el editor permite elegir el paquete TypeScript.

## Lint y compilación de producción

```sh
corepack pnpm run lint
corepack pnpm run build
corepack pnpm run start
```

En cada PR, el trabajo [Typecheck](.github/workflows/typecheck.yml) usa Node.js `26.14.0`, instala las dependencias una vez con `pnpm install --frozen-lockfile` y ejecuta `typecheck`, `lint` y `build` en ese orden. Si falla un paso, el trabajo falla y omite los pasos de verificación restantes. Puedes reproducir la secuencia en la terminal del IDE sin iniciar PostgreSQL ni configurar credenciales de base de datos.

El comando `start` sirve la compilación local. Abre la dirección que aparece en la terminal y comprueba la portada.

**Fuentes de la portada.** El layout carga Geist y Geist Mono mediante `next/font/google`. La primera carga en desarrollo y una compilación limpia pueden necesitar acceso a `fonts.googleapis.com` y `fonts.gstatic.com`. Si la terminal informa de un fallo al descargar una fuente, comprueba la conexión y vuelve a intentar la carga o compilación.

## PostgreSQL para desarrollo local

Para trabajar con la base de datos, inicia Docker Desktop con contenedores Linux en Windows o un motor Docker con Compose v2 en Linux. Abre la raíz del repositorio en VS Code o en tu IDE y comprueba en la terminal integrada que `docker compose version` responde.

### Separar las credenciales

Si ya tenías una base local, conserva el volumen y las cuentas. Pasa `POSTGRES_PASSWORD` y `POSTGRES_PORT` de `.env` a `.env.docker`. Si son las únicas claves y aún no existe el destino, puedes renombrar el archivo. En caso contrario, mueve solo esas claves. Reinicia los procesos de desarrollo que hayan cargado la configuración anterior.

| Archivo local | Uso |
|---|---|
| `.env.docker` | Docker Compose usa `POSTGRES_PASSWORD` para el administrador y `POSTGRES_PORT` para el puerto local. |
| `.env.local` | Next.js y `db:check` usan `DATABASE_URL` con `sicolonet_app`. |
| `.env.migrate` | Prisma CLI usa `MIGRATION_DATABASE_URL` con `sicolonet_migrator`. |

Git ignora estos tres archivos. Conserva solo ejemplos en `.env.example`. Evita exportar contraseñas de administración o migraciones a la terminal desde la que arrancas Next.js.

Para una instalación nueva, crea la configuración de Docker en PowerShell si aún no existe.

```powershell
if (!(Test-Path .env.docker)) { Copy-Item .env.example .env.docker }
```

En Bash o Zsh puedes usar `test -e .env.docker || cp .env.example .env.docker`. Edita `.env.docker` y asigna a `POSTGRES_PASSWORD` una contraseña exclusiva de desarrollo. Si ya tenías ese archivo, añade las claves de la plantilla que falten. Puedes generar una contraseña hexadecimal en tu terminal con `node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"`. Git ignora el archivo `.env.docker`.

En `.env.docker`, Docker Compose interpreta literalmente los valores entre comillas simples, incluso si contienen `$`. Para incluir una comilla simple en la contraseña, escribe `\'`. Por ejemplo, `POSTGRES_PASSWORD='a$b\'c'` representa la contraseña `a$b'c`.

```sh
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker up -d --wait db
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker exec db psql -h db -U postgres -d sicolonet -W -c "SELECT current_database(), current_user;"
```

El estado `healthy` indica que PostgreSQL acepta conexiones. Para comprobar la contraseña, la consulta usa `-h db`, ya que la imagen permite conexiones locales dentro del contenedor sin verificarla. Introduce el valor de `POSTGRES_PASSWORD` cuando `psql` lo solicite. La consulta debe devolver `sicolonet` y `postgres`. Para conectar el cliente de base de datos de tu IDE, usa esos mismos valores, el host `127.0.0.1` y el puerto `5432`. Si ese puerto está ocupado, cambia `POSTGRES_PORT` en `.env.docker`, repite `docker compose --env-file .env.docker up -d --wait db` y usa el nuevo puerto en el IDE. El usuario `postgres` administra esta instancia local. `POSTGRES_PASSWORD` solo se aplica al inicializar un volumen vacío. Editar `.env.docker` después no cambia la contraseña en PostgreSQL.

### Cambiar o recuperar la contraseña local

Si se interrumpió el cambio y conoces la contraseña activa, actualiza `.env.docker` y la credencial guardada en el IDE. Si la perdiste o quieres cambiarla, sigue estos pasos en tu instancia de desarrollo. Conserva el volumen y evita `docker compose --env-file .env.docker down --volumes`.

1. Con `db` en marcha y `POSTGRES_PASSWORD` definido en `.env.docker`, abre una sesión por el socket local del contenedor.

   ```sh
   docker compose --env-file .env.docker exec --user postgres db psql -X -w -h /var/run/postgresql -U postgres -d sicolonet
   ```

2. En `psql`, ejecuta `\password postgres`, introduce dos veces la nueva contraseña y sal con `\q`. Si la configuración del volumen impide el acceso por el socket, solicita el cambio a un administrador con acceso vigente.
3. Actualiza `POSTGRES_PASSWORD` en `.env.docker` y la contraseña guardada en el IDE. Repite la consulta con `-h db` y abre una conexión nueva desde el IDE por el puerto publicado.

### Comprobar que se conservan los datos

En tu base de desarrollo, ejecuta los cuatro comandos desde la misma carpeta. El primero escribe un dato de prueba. El segundo retira el contenedor y conserva su volumen. Al volver a levantar el servicio, la consulta debe devolver `17`.

```sh
docker compose --env-file .env.docker exec db psql -h 127.0.0.1 -U postgres -d sicolonet -W -v ON_ERROR_STOP=1 -c "CREATE TABLE IF NOT EXISTS m00_003_probe (id integer PRIMARY KEY); INSERT INTO m00_003_probe VALUES (17) ON CONFLICT DO NOTHING;"
docker compose --env-file .env.docker down
docker compose --env-file .env.docker up -d --wait db
docker compose --env-file .env.docker exec db psql -h 127.0.0.1 -U postgres -d sicolonet -W -c "SELECT id FROM m00_003_probe WHERE id = 17;"
```

Al terminar, `docker compose --env-file .env.docker down` conserva tus datos para la siguiente sesión. La opción `--volumes` eliminaría el volumen del proyecto.

### Crear las cuentas locales de aplicación y migraciones

Ejecuta el alta una sola vez en el contenedor de desarrollo de SicoloNet. Funciona también si el volumen ya contiene datos. Los nombres de rol son compartidos por todas las bases de la instancia.

| Cuenta | Uso en la base `sicolonet` |
|---|---|
| `postgres` | Administración local y alta de cuentas |
| `sicolonet_migrator` | Crear objetos en `public` y administrar los que le pertenecen |
| `sicolonet_app` | Conectar y usar `public`. Cada migración deberá conceder los permisos necesarios sobre sus tablas |

Desde la raíz del proyecto, con `db` en marcha, ejecuta cada línea por separado en PowerShell o Bash. Si falla la copia, detente.

```sh
docker compose --env-file .env.docker cp scripts/postgres/local-roles.sql db:/tmp/local-roles.sql
docker compose --env-file .env.docker exec db psql -X -h db -U postgres -d sicolonet -W -f /tmp/local-roles.sql
```

Introduce primero la contraseña de `postgres`. Después elige y confirma una contraseña distinta para cada cuenta, primero `sicolonet_app` y luego `sicolonet_migrator`. Guárdalas en tu gestor de contraseñas. `POSTGRES_PASSWORD` corresponde exclusivamente a `postgres`.

El resultado esperado es `COMMIT`. Si un rol ya existe, la transacción se cancela y conserva ambas cuentas tal como estaban. Revisa los roles con `\du` en una sesión de administración.

El alta también se cancela si `sicolonet_app` recibe permisos de creación en la base o en esquemas permanentes, o permisos sobre tablas, columnas, vistas o secuencias existentes en esquemas de usuario. La comprobación incluye objetos con seguridad por filas (RLS) y conserva los permisos compartidos. Si el error identifica un objeto, consulta sus permisos con `\dp esquema.objeto` en `psql`. Antes de repetir el alta, acuerda con el administrador qué cuentas necesitan esos permisos y cómo sustituir la concesión a `PUBLIC`. Revisa por separado las concesiones posteriores al alta.

Comprueba cada contraseña con una conexión nueva. La última columna debe indicar `f` para la aplicación y `t` para migraciones.

```sh
docker compose --env-file .env.docker exec db psql -X -h db -U sicolonet_app -d sicolonet -W -c "SELECT current_user, has_schema_privilege('public', 'CREATE');"
docker compose --env-file .env.docker exec db psql -X -h db -U sicolonet_migrator -d sicolonet -W -c "SELECT current_user, has_schema_privilege('public', 'CREATE');"
```

Para guardar estas conexiones en VS Code, utiliza `127.0.0.1`, el puerto publicado y las credenciales de cada rol. Ambos conservan los permisos comunes de `PUBLIC`, incluido el de crear tablas temporales en la configuración predeterminada.

## Prisma 7.10.1

### Generar y validar sin PostgreSQL

Desde la raíz, después de instalar las dependencias, ejecuta en PowerShell o Bash los mismos comandos que usarías en la terminal integrada de VS Code.

```sh
corepack pnpm run db:validate
corepack pnpm run db:generate
corepack pnpm run test:db:config
```

Los scripts `dev`, `typecheck` y `build` también generan el cliente. Si modificas `prisma/schema.prisma` con el servidor abierto, vuelve a ejecutar `db:generate`. El directorio `src/generated/prisma/` se regenera localmente y queda fuera de Git. Las pruebas de configuración usan URL ficticias.

### Comprobar la base local

1. Crea las cuentas una sola vez siguiendo el apartado anterior. Si ya existen, conserva sus contraseñas.
2. En la raíz, copia de `.env.example` la línea `DATABASE_URL` a `.env.local` y la línea `MIGRATION_DATABASE_URL` a `.env.migrate`. Descomenta cada línea y sustituye los marcadores por las contraseñas de sus respectivos roles.
3. Usa el esquema `postgresql://`, el host `127.0.0.1` o `localhost`, el puerto publicado y la base `sicolonet`, sin parámetros. Si cambias `POSTGRES_PORT`, ajusta ambas URL. Codifica los caracteres reservados de cada contraseña una sola vez. Por ejemplo, escribe `%40` para `@`, `%24` para `$`, `%23` para `#` y `%25` para `%`.
4. Comprueba los roles sin aplicar migraciones.

```sh
docker compose --env-file .env.docker up -d --wait db
corepack pnpm run test:db
```

`test:db` valida el esquema, genera el cliente, ejecuta las pruebas de configuración y comprueba ambas conexiones. Para diagnosticar un fallo después de generar el cliente puedes probar cada cuenta por separado.

| Comando | Resultado esperado |
|---|---|
| `pnpm run db:check` | La aplicación reutiliza la instancia del cliente y se conecta como `sicolonet_app` sin `CREATE` en `public`. |
| `pnpm run db:check:migrator` | La CLI se conecta como `sicolonet_migrator` con `CREATE` en `public` y sin los atributos administrativos comprobados en `scripts/postgres/check-migrator.sql`. |

Si falla una conexión, revisa el rol, el puerto y las variables de la terminal, que tienen prioridad sobre los archivos. Evita compartir URL con contraseñas.

Usa `scripts/postgres/test-local-roles.sh` exclusivamente en la instancia desechable del workflow de PostgreSQL. Además de la política de lectura fija, la prueba M01-002 usa dos centros ficticios, una sola conexión de Prisma y contexto local a cada transacción. En el registro de PostgreSQL de GitHub Actions, busca `M01-002` para comprobar el PID usado durante la prueba. El servidor deberá validar la membresía antes de establecer el contexto.

### Base auxiliar de Prisma para desarrollo

La base auxiliar solo se necesita para preparar migraciones y comparar un historial de migraciones. Puedes seguir usando la aplicación, `test:db` y `build` sin crearla. [Prisma puede reiniciar su contenido](https://www.prisma.io/docs/orm/v7/prisma-migrate/understanding-prisma-migrate/shadow-database). Reserva `sicolonet_shadow` exclusivamente para ese uso en el PostgreSQL local. Nunca guardes datos de trabajo en ella.

Con las cuentas locales ya creadas, ejecuta una sola vez desde la raíz en PowerShell o Bash. Verifica primero que la instancia sea la de desarrollo. El segundo comando solicita la contraseña de administración.

```sh
docker compose --env-file .env.docker cp scripts/postgres/local-shadow.sql db:/tmp/local-shadow.sql
docker compose --env-file .env.docker exec db psql -X -h db -U postgres -d sicolonet -W -f /tmp/local-shadow.sql
```

El alta crea la base con las conexiones cerradas y asigna la propiedad a `sicolonet_migrator`. Retira los permisos de `PUBLIC` solo en la base nueva y comprueba los permisos antes de abrirla. El migrador sigue sin el privilegio global `CREATEDB`.

**Si hay un error, detente.** El script se detiene si el nombre ya existe. Una interrupción tras crear la base puede dejarla cerrada. Revisa el propietario, los permisos y el origen de esa base con el administrador antes de activarla. Evita reutilizar o borrar una base de origen desconocido.

Tras un alta correcta, verifica la conexión con la contraseña del migrador.

```sh
docker compose --env-file .env.docker exec db psql -X -h db -U sicolonet_migrator -d sicolonet_shadow -W -c "SELECT current_database(), current_user, has_database_privilege('sicolonet_app', current_database(), 'CONNECT');"
```

El resultado esperado es `sicolonet_shadow`, `sicolonet_migrator` y `f`. Solo entonces añade `PRISMA_SHADOW_DATABASE=sicolonet_shadow` junto a `MIGRATION_DATABASE_URL` en `.env.migrate`. La URL principal debe seguir apuntando a `sicolonet`. La CLI deriva la conexión auxiliar cambiando únicamente el nombre de la base. Si defines `MIGRATION_DATABASE_URL` en la terminal, define allí también la opción auxiliar, ya que la configuración toma ambas de la misma fuente. Verifica de nuevo el destino si cambias de puerto o de instancia.

Para desactivar la opción, elimina la línea `PRISMA_SHADOW_DATABASE` de la fuente activa. Esto conserva las dos bases. La prueba con historial ficticio se ejecuta únicamente en la instancia desechable de CI.

## Autenticación del piloto

El [ADR 006](docs/adr/006-autenticacion-del-piloto.md) registra la elección de Better Auth. El proyecto incluye `better-auth@1.7.30` como dependencia directa. El [esquema Prisma](prisma/schema.prisma) define `User`, `Session`, `Account` y `Verification`, además de los seis modelos institucionales. Tanto la aplicación como el ensayo generan el cliente desde ese archivo.

La [primera migración](prisma/migrations/20261215000000_identity/migration.sql) crea las cuatro tablas y concede los permisos del [ADR 006](docs/adr/006-autenticacion-del-piloto.md). Requiere los dos roles locales y el esquema `public` existente. Tanto `pnpm run db:validate` como `pnpm run db:generate` conservan intacta la base de datos. Aplicar la migración a una base persistente es una operación independiente. Las rutas de autenticación siguen limitadas a la copia temporal.

La [configuración del servidor](src/lib/auth/server.ts) se inicializa al llamar a `createAuth` con una función de entrega de correo. El ensayo proporciona su propio buzón en memoria. La aplicación todavía carece de rutas públicas de autenticación y de proveedor de correo.

Para compilar o ejecutar el ensayo puedes dejar las variables de autenticación sin definir. Cuando se habilite la integración, configura en el servidor un único `BETTER_AUTH_URL` con el origen HTTPS canónico, sin ruta, puerto predeterminado explícito ni parámetros. Solo en desarrollo y pruebas se admite HTTP con `localhost` o `127.0.0.1`. Usa un `BETTER_AUTH_SECRET` estable y distinto por entorno, generado con 32 bytes aleatorios en hexadecimal (`openssl rand -hex 32`). Guárdalo en el gestor de secretos o en `.env.local` para desarrollo. Evita incluirlo en registros, commits o variables públicas.

La [segunda migración](prisma/migrations/20270101000000_institution/migration.sql) incorpora las membresías, roles y permisos con acceso directo cerrado para la aplicación. La [validación de M01-017](docs/DATABASE.md#migración-institucional-de-m01-017) se hace solo en una base desechable. Sincronizar el código no aplica la migración a una base persistente. Su aplicación requiere autorización específica.

Para revisar la PR, abre los trabajos de [GitHub Actions](.github/workflows/auth-probe.yml). En Node.js 24 y 26 busca `PASS M01-007`, `PASS M01-008`, `PASS 7.1-7.8`, `PASS 8.1-8.6`, `PASS M01-013`, `PASS M01-015`, `PASS M01-016` y `PASS M01-017`. El ensayo aplica el historial versionado en PostgreSQL desechable, comprueba la segunda ejecución y reproduce las migraciones en su propia base auxiliar.

Para reproducir el ensayo desde la raíz en una terminal Bash de Linux o WSL con Git, Node.js, pnpm, OpenSSL y Docker disponibles, ejecuta `bash scripts/auth-probe/run.sh`. El script usa los archivos confirmados de `HEAD`, instala las dependencias en una copia temporal con `pnpm install --frozen-lockfile` y crea un contenedor PostgreSQL independiente. No requiere archivos de entorno ni levantar Compose. Al terminar retira el contenedor y la copia. El fallo provocado en la recuperación es intencional. Un código de salida distinto de cero indica que debe revisarse la ejecución.

### Plantillas de correo en español

[Las plantillas](src/lib/auth/mail.ts) generan asunto, texto plano y HTML para verificación y recuperación. Reciben el tipo de mensaje y el enlace de Better Auth. El origen configurado y el destino de retorno se comprueban antes de generar el mensaje. La dirección del destinatario y el token por separado quedan fuera del contenido.

Para ejecutar las [pruebas de las plantillas](scripts/auth-probe/mail.test.mjs) tras instalar las dependencias, usa el siguiente comando desde la raíz. El proceso usa direcciones sintéticas sin enviar correo y puede ejecutarse con Mailpit y PostgreSQL apagados.

```sh
node --conditions=react-server --import tsx --test scripts/auth-probe/mail.test.mjs
```

El ensayo de autenticación también genera los dos mensajes a partir de los enlaces de Better Auth en su copia temporal. El ensayo conserva el buzón en memoria.

### Recuperación y fallos de entrega

Ejecuta `node --test scripts/auth-probe/recovery.test.mjs` con Node.js 24 o 26 para ensayar límites, duplicados, caducidad, reintentos y tiempos de admisión sin servicios externos. Los [parámetros del ensayo](docs/adr/007-correo-transaccional.md#ensayo-de-recuperación-de-m01-013) viven solo en memoria. El script de autenticación comprueba también la sesión y las respuestas de Better Auth en PostgreSQL temporal. La aplicación sigue sin rutas públicas de autenticación.

## Mailpit local opcional

El [proyecto de Mailpit](compose.mailpit.yaml) permite inspeccionar un mensaje sintético según el [ADR 007](docs/adr/007-correo-transaccional.md). Tiene su propia red de Compose y un buzón temporal. PostgreSQL y las pruebas de autenticación funcionan con Mailpit apagado.

Usa Docker Desktop con contenedores Linux o Docker Engine local, Node.js del proyecto y curl con soporte SMTP. La opción `--wait-timeout` requiere Docker Compose v2.17.0 o posterior. Consulta la versión instalada con `docker compose version`. Usa Docker Engine 28 o posterior por las [limitaciones de los puertos locales en versiones anteriores](https://docs.docker.com/engine/network/port-publishing/). Desde la raíz del repositorio, ejecuta en PowerShell o Bash lo siguiente.

```sh
docker compose -p sicolonet-mailpit -f compose.mailpit.yaml config --quiet
docker compose -p sicolonet-mailpit -f compose.mailpit.yaml up -d --wait --wait-timeout 60
docker compose -p sicolonet-mailpit -f compose.mailpit.yaml ps
node scripts/mailpit/check.mjs
```

El [ensayo](scripts/mailpit/check.mjs) comprueba la configuración, envía por SMTP a `staff@example.test` en `127.0.0.1:1025` y busca el asunto único `M01-010` seguido de un identificador en la API. Abre [el buzón local](http://127.0.0.1:8025/) para ver el mensaje. Si algún puerto está ocupado, detente e identifica el servicio antes de continuar. Mantén la publicación en `127.0.0.1`.

Usa solo datos ficticios. Otros procesos del equipo pueden acceder al buzón sin contraseña. SMTP solo acepta destinatarios de `example.test`. No configures retransmisión ni reenvío. La configuración no requiere credenciales externas, archivos de PostgreSQL ni dominio propio.

### Verificación y recuperación por SMTP local

El [transporte de desarrollo](src/lib/auth/mailpit.ts) implementa `SendAuthMail`. Su uso en el servidor es explícito mediante `createAuth(sendMailpit)`. Solo acepta el modo `development` o `test`, un origen local o `https://auth.example.test` y direcciones sintéticas de `example.test`. Usa curl con SMTP en `127.0.0.1:1025`. No hay selección automática del canal ni rutas públicas de autenticación.

Con las dependencias instaladas y Mailpit activo, ejecuta el ensayo desde la raíz. Usa enlaces ficticios y llama directamente al transporte sin abrir una conexión a PostgreSQL.

```sh
node --conditions=react-server --import tsx scripts/mailpit/check.mjs --auth
```

Comprueba en [Mailpit](http://127.0.0.1:8025/) los asuntos «Verifica tu correo de SicoloNet» y «Restablece tu contraseña de SicoloNet». Cada mensaje incluye una versión HTML y otra de texto plano. El ensayo compara ambas con las plantillas y comprueba el destinatario. Los enlaces son ficticios. El ensayo de recuperación presenta dos solicitudes simultáneas para la misma dirección y verifica un único intento de entrega, también con SMTP detenido.

**Al detener Mailpit se pierden los mensajes.** Cuando termines la inspección, comprueba el fallo de entrega con el contenedor detenido y el puerto 1025 libre.

```sh
docker compose -p sicolonet-mailpit -f compose.mailpit.yaml stop
node --conditions=react-server --import tsx scripts/mailpit/check.mjs --offline
```

El ensayo espera un error controlado para cada mensaje. Para retirar solo este entorno, usa el mismo nombre de proyecto y archivo.

```sh
docker compose -p sicolonet-mailpit -f compose.mailpit.yaml down
```

Tras arrancarlo de nuevo puedes verificar el buzón vacío con `node scripts/mailpit/check.mjs --empty` antes de enviar otro mensaje. La [prueba de CI](.github/workflows/mailpit.yml) comprueba el vaciado tras detener el contenedor y tras recrearlo.

## Documentación

- Producto y planificación: [PRD](docs/PRD.md), [roadmap](docs/ROADMAP.md) y [backlog](docs/PRODUCT_BACKLOG.md).
- Ingeniería: [arquitectura](docs/ARCHITECTURE.md), [base de datos](docs/DATABASE.md), [seguridad](docs/SECURITY.md), [calidad](docs/QUALITY.md) y [organización del repositorio](docs/REPOSITORY.md).
- Continuidad: [estado de desarrollo](docs/DEVELOPMENT_STATUS.md) y [decisiones](docs/DECISIONS.md).
