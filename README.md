# shadcn/ui monorepo template

This is a Next.js monorepo template with shadcn/ui.

## Automatic database startup

From a fresh clone, use Node.js 24 and npm 11 and run this command at the repository root.

```sh
npm run dev
```

The first run needs network access. The root hook installs locked dependencies
with `npm ci` when Turbo is missing. Turbo generates Prisma Client. The web
hook creates or starts the named local Prisma database, saves its assigned
URL, generates a development auth secret, and applies pending migrations
with `prisma migrate deploy`. Open [localhost:3000](http://localhost:3000).

Local settings live in the ignored files `apps/web/.env.development.local`
and `packages/database/.env`. Subsequent starts reuse the database and secret.
Commit new migration directories under `packages/database/prisma/migrations`
so other clones receive the schema changes. Each machine has its own data.

To use an external database, set `DATABASE_URL` in the environment or the
web and database env files. Leave `PRISMA_DEV_NAME` unset for independently
managed servers. Automatic migrations run only for the named local Prisma
development instance. Apply migrations separately for external databases.

For a production build, run `npm run build` and then `npm start`.
The web workspace loads production settings from the environment or
`apps/web/.env.production.local`. Set `DATABASE_URL`, `BETTER_AUTH_URL`,
and a separate `BETTER_AUTH_SECRET`. Use a public HTTPS origin when deploying.

- For a local PostgreSQL cluster, set `PGDATA` to its initialized data
  directory. Run the app as the cluster owner. Set `PG_CTL` to the absolute
  path to `pg_ctl` if it is outside the PATH. The cluster's port must match
  the connection URL. The startup hook starts a stopped cluster and waits
  for PostgreSQL to accept connections.
- For a hosted database, provide the remote connection URL. The hook
  checks connectivity and the hosting provider manages the database process.

Apply migrations during deployment using the production `DATABASE_URL`
and `npm run db:deploy -w @workspace/database`. Both startup hooks run
`SELECT 1` before launching Next.js. Database processes stay running when
the web process exits.

## Database

`packages/database` owns the Prisma schema, migrations, and shared PostgreSQL
client. After the first development start, run these checks from the root.

```bash
npm run db:generate -w @workspace/database
npm run db:check -w @workspace/database
```

Add your models to `packages/database/prisma/schema.prisma`. Create and apply
development migrations with
`npm run db:migrate -w @workspace/database -- --name <name>` and commit the
resulting migration files. Apply committed migrations in deployed environments
with `npm run db:deploy -w @workspace/database`.

Import the shared client from server code running on Node.js.

```ts
import { getDb } from "@workspace/database"

const db = getDb()
```

## Adding components

To add components to your app, run the following command at the root of your `web` app:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

This will place the ui components in the `packages/ui/src/components` directory.

## Using components

To use the components in your app, import them from the `ui` package.

```tsx
import { Button } from "@workspace/ui/components/button"
```
