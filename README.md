# SicoloNet

Plataforma de gestión escolar para múltiples instituciones. La aplicación actual muestra la portada inicial de Next.js. Esta versión arranca sin base de datos, archivo `.env` ni credenciales.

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

La primera línea muestra qué Node.js utiliza esa terminal. GitHub Actions utiliza Node.js `26.14.0` y ejecuta el mismo script en cada pull request. El script genera los tipos de rutas de Next.js y comprueba el proyecto con TypeScript.

En VS Code, abre un archivo `.ts` o `.tsx`. En la paleta de comandos, elige **TypeScript: Select TypeScript Version** → **Use Workspace Version** para obtener diagnósticos con la versión instalada en el proyecto. En otros IDE, selecciona `node_modules/typescript` si el editor permite elegir el paquete TypeScript.

## Lint y compilación de producción

```sh
corepack pnpm run lint
corepack pnpm run build
corepack pnpm run start
```

El último comando sirve la compilación local. Abre la dirección que aparece en la terminal y comprueba la portada.

**Fuentes de la portada.** El layout carga Geist y Geist Mono mediante `next/font/google`. La primera carga en desarrollo y una compilación limpia pueden necesitar acceso a `fonts.googleapis.com` y `fonts.gstatic.com`. Si la terminal informa de un fallo al descargar una fuente, comprueba la conexión y vuelve a intentar la carga o compilación.

## PostgreSQL para desarrollo local

Para trabajar con la base de datos, inicia Docker Desktop con contenedores Linux en Windows o un motor Docker con Compose v2 en Linux. Abre la raíz del repositorio en VS Code o en tu IDE y comprueba en la terminal integrada que `docker compose version` responde.

En PowerShell, crea la configuración local si aún no existe.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

En Bash o Zsh puedes usar `test -e .env || cp .env.example .env`. Edita `.env` y asigna a `POSTGRES_PASSWORD` una contraseña exclusiva de desarrollo. Si ya tenías ese archivo, añade las claves de la plantilla que falten. Puedes generar una contraseña hexadecimal en tu terminal con `node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"`. Git ignora el archivo `.env`.

En `.env`, Docker Compose interpreta literalmente los valores entre comillas simples, incluso si contienen `$`. Para incluir una comilla simple en la contraseña, escribe `\'`. Por ejemplo, `POSTGRES_PASSWORD='a$b\'c'` representa la contraseña `a$b'c`.

```sh
docker compose config --quiet
docker compose up -d --wait db
docker compose ps
docker compose exec db psql -h db -U postgres -d sicolonet -W -c "SELECT current_database(), current_user;"
```

El estado `healthy` indica que PostgreSQL acepta conexiones. Para comprobar la contraseña, la consulta usa `-h db`, ya que la imagen permite conexiones locales dentro del contenedor sin verificarla. Introduce el valor de `POSTGRES_PASSWORD` cuando `psql` lo solicite. La consulta debe devolver `sicolonet` y `postgres`. Para conectar el cliente de base de datos de tu IDE, usa esos mismos valores, el host `127.0.0.1` y el puerto `5432`. Si ese puerto está ocupado, cambia `POSTGRES_PORT` en `.env`, repite `docker compose up -d --wait db` y usa el nuevo puerto en el IDE. El usuario `postgres` administra esta instancia local. `POSTGRES_PASSWORD` solo se aplica al inicializar un volumen vacío. Editar `.env` después no cambia la contraseña en PostgreSQL.

### Cambiar o recuperar la contraseña local

Si se interrumpió el cambio y conoces la contraseña activa, actualiza `.env` y la credencial guardada en el IDE. Si la perdiste o quieres cambiarla, sigue estos pasos en tu instancia de desarrollo. Conserva el volumen y evita `docker compose down --volumes`.

1. Con `db` en marcha y `POSTGRES_PASSWORD` definido en `.env`, abre una sesión por el socket local del contenedor.

   ```sh
   docker compose exec --user postgres db psql -X -w -h /var/run/postgresql -U postgres -d sicolonet
   ```

2. En `psql`, ejecuta `\password postgres`, introduce dos veces la nueva contraseña y sal con `\q`. Si la configuración del volumen impide el acceso por el socket, solicita el cambio a un administrador con acceso vigente.
3. Actualiza `POSTGRES_PASSWORD` en `.env` y la contraseña guardada en el IDE. Repite la consulta con `-h db` y abre una conexión nueva desde el IDE por el puerto publicado.

### Comprobar que se conservan los datos

En tu base de desarrollo, ejecuta los cuatro comandos desde la misma carpeta. El primero escribe un dato de prueba. El segundo retira el contenedor y conserva su volumen. Al volver a levantar el servicio, la consulta debe devolver `17`.

```sh
docker compose exec db psql -h 127.0.0.1 -U postgres -d sicolonet -W -v ON_ERROR_STOP=1 -c "CREATE TABLE IF NOT EXISTS m00_003_probe (id integer PRIMARY KEY); INSERT INTO m00_003_probe VALUES (17) ON CONFLICT DO NOTHING;"
docker compose down
docker compose up -d --wait db
docker compose exec db psql -h 127.0.0.1 -U postgres -d sicolonet -W -c "SELECT id FROM m00_003_probe WHERE id = 17;"
```

Al terminar, `docker compose down` conserva tus datos para la siguiente sesión. La opción `--volumes` eliminaría el volumen del proyecto.

### Crear las cuentas locales de aplicación y migraciones

Ejecuta el alta una sola vez en el contenedor de desarrollo de SicoloNet. Funciona también si el volumen ya contiene datos. Los nombres de rol son compartidos por todas las bases de la instancia.

| Cuenta | Uso en la base `sicolonet` |
|---|---|
| `postgres` | Administración local y alta de cuentas |
| `sicolonet_migrator` | Crear objetos en `public` y administrar los que le pertenecen |
| `sicolonet_app` | Conectar y usar `public`. Cada migración deberá conceder los permisos necesarios sobre sus tablas |

Desde la raíz del proyecto, con `db` en marcha, ejecuta cada línea por separado en PowerShell o Bash. Si falla la copia, detente.

```sh
docker compose cp scripts/postgres/local-roles.sql db:/tmp/local-roles.sql
docker compose exec db psql -X -h db -U postgres -d sicolonet -W -f /tmp/local-roles.sql
```

Introduce primero la contraseña de `postgres`. Después elige y confirma una contraseña distinta para cada cuenta, primero `sicolonet_app` y luego `sicolonet_migrator`. Guárdalas en tu gestor de contraseñas. `POSTGRES_PASSWORD` corresponde exclusivamente a `postgres`.

El resultado esperado es `COMMIT`. Si un rol ya existe, la transacción se cancela y conserva ambas cuentas tal como estaban. Revisa los roles con `\du` en una sesión de administración.

El alta también se cancela si `sicolonet_app` recibe permisos de creación en la base o en esquemas permanentes, o permisos sobre tablas, columnas, vistas o secuencias existentes en esquemas de usuario. La comprobación incluye objetos con seguridad por filas (RLS) y conserva los permisos compartidos. Si el error identifica un objeto, consulta sus permisos con `\dp esquema.objeto` en `psql`. Antes de repetir el alta, acuerda con el administrador qué cuentas necesitan esos permisos y cómo sustituir la concesión a `PUBLIC`. Revisa por separado las concesiones posteriores al alta.

Comprueba cada contraseña con una conexión nueva. La última columna debe indicar `f` para la aplicación y `t` para migraciones.

```sh
docker compose exec db psql -X -h db -U sicolonet_app -d sicolonet -W -c "SELECT current_user, has_schema_privilege('public', 'CREATE');"
docker compose exec db psql -X -h db -U sicolonet_migrator -d sicolonet -W -c "SELECT current_user, has_schema_privilege('public', 'CREATE');"
```

Para guardar estas conexiones en VS Code, utiliza `127.0.0.1`, el puerto publicado y las credenciales de cada rol. Ambos conservan los permisos comunes de `PUBLIC`, incluido el de crear tablas temporales en la configuración predeterminada. La integración con Prisma y las políticas por institución se abordarán en tareas posteriores.

## Documentación

- Producto y planificación: [PRD](docs/PRD.md), [roadmap](docs/ROADMAP.md) y [backlog](docs/PRODUCT_BACKLOG.md).
- Ingeniería: [arquitectura](docs/ARCHITECTURE.md), [base de datos](docs/DATABASE.md), [seguridad](docs/SECURITY.md), [calidad](docs/QUALITY.md) y [organización del repositorio](docs/REPOSITORY.md).
- Continuidad: [estado de desarrollo](docs/DEVELOPMENT_STATUS.md) y [decisiones](docs/DECISIONS.md).
