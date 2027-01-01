# @workspace/database

This package owns PostgreSQL access, Prisma Client, schema migrations, and
database startup. See `IMPLEMENTATION.md` for the full setup.

- Export server APIs from `src/index.ts`. Reuse the process-wide client
  returned by `getDb()`. Only short-lived scripts such as `src/check.ts`
  should disconnect the client after their work.
- Edit `prisma/schema.prisma` and create a new migration for schema changes.
  Preserve migrations already applied to shared databases. Keep generated
  files under `src/generated/prisma` out of Git.
- `prisma.config.ts` loads the package environment. The web lifecycle hooks
  run `scripts/start.mjs` from `apps/web`. Keep the web and CLI development
  URLs aligned and use the port returned by Prisma Dev.
- Limit automatic migrations to the named local development instance.
  Preserve existing credentials and data on repeat starts. Production uses
  a separate deployment step and supports local or hosted PostgreSQL.

From the root, run `npm run typecheck` and, with the development database
running, `npm run db:check -w @workspace/database`. For startup changes,
verify a fresh clone and a repeat start with an isolated development database.
