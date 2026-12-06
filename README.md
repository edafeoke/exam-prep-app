# Exam Noble

Local development foundation for Common Entrance, Junior WAEC and Senior WAEC. The monorepo contains a NestJS API and BullMQ worker, a separate Next.js admin app, and an Expo student app for Android and iOS.

```text
apps/
  api/              NestJS API, worker, Prisma schema and migrations
  admin/            Next.js admin workspace
  mobile/           Expo student app and SQLite sync outbox
packages/
  shared-types/     Shared API contracts and exam identifiers
  validation/       Shared Zod request schemas
  config/           Shared TypeScript and API URL configuration
infrastructure/
  docker/           VPS Compose configuration and Dockerfiles
  nginx/            HTTPS reverse proxy template
  scripts/          Environment setup, backup, verification and restore
  backups/          Ignored local backup artifacts
docs/               Architecture, development, database, migration and design
```

## Start locally

Use Node.js 24, pnpm 10.25 and Docker Compose 2.24.4 or newer. The initial install needs internet access to download open-source packages and images. The running stack uses local services.

```sh
pnpm install --frozen-lockfile
pnpm setup:env
pnpm infra:up
pnpm db:deploy
```

Run these in separate terminals.

```sh
pnpm dev:api
pnpm dev:worker
pnpm dev:admin
pnpm dev:mobile
```

| Service               | Development address                                                 |
| --------------------- | ------------------------------------------------------------------- |
| Admin                 | [127.0.0.1:4300](http://127.0.0.1:4300)                             |
| NestJS                | [127.0.0.1:4000/api/v1/health](http://127.0.0.1:4000/api/v1/health) |
| Swagger               | [127.0.0.1:4000/api/docs](http://127.0.0.1:4000/api/docs)           |
| Metro                 | Port 8088                                                           |
| PostgreSQL            | Loopback port 55432                                                 |
| Redis                 | Loopback port 56379                                                 |
| MinIO API and console | Loopback ports 59000 and 59001                                      |

The local admin and mobile sign-in screens accept the generated `DEV_AUTH_TOKEN` from your ignored project `.env` file. Use it only with disposable development accounts on a trusted network.

```sh
pnpm test                # Unit tests
pnpm test:integration    # With local infrastructure and the API running
pnpm jobs:smoke          # With the worker running
pnpm lint
pnpm build
pnpm infra:down          # Keeps volumes and data
```

See the [local setup guide](docs/local-development.md) for physical phone setup, [architecture](docs/architecture.md) and [database design](docs/database.md) for module boundaries, [deployment](docs/deployment.md) and [migration](docs/migration.md) for OVHcloud, the [hosted client demo](docs/vercel-demo.md) for Vercel, and the [mobile design reference](docs/mobile-design.md) for the later mobile design stage.
