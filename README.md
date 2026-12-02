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

Entorno verificado en Linux x86-64 con Node.js `24.22.3` y `26.14.0`, en ambos casos con Corepack `0.36.0` y pnpm `12.25.1`. Corepack selecciona la versión de pnpm indicada en `package.json`. El primer uso necesita acceso al registro de paquetes.

Abre [localhost:3000](http://localhost:3000) y comprueba que aparece la portada de Next.js. Si el puerto está ocupado, usa la dirección que imprima el servidor. Detén el proceso con Ctrl+C.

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
