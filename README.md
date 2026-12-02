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

## Documentación

- Producto y planificación: [PRD](docs/PRD.md), [roadmap](docs/ROADMAP.md) y [backlog](docs/PRODUCT_BACKLOG.md).
- Ingeniería: [arquitectura](docs/ARCHITECTURE.md), [base de datos](docs/DATABASE.md), [seguridad](docs/SECURITY.md), [calidad](docs/QUALITY.md) y [organización del repositorio](docs/REPOSITORY.md).
- Continuidad: [estado de desarrollo](docs/DEVELOPMENT_STATUS.md) y [decisiones](docs/DECISIONS.md).
