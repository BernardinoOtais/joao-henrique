<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Working in this monorepo

Use Node.js 24 and npm 11 with the root `package-lock.json`. Run commands
from the repository root. Add dependencies to the workspace that imports
them with `npm install -w <workspace> <package>`.

## Development

- Run `npm run dev` on a fresh clone. It installs dependencies if Turbo is
  missing, generates Prisma Client, starts the local Prisma database, applies
  pending migrations, and serves the web app at http://localhost:3000.
- Reuse a running dev server. The first run needs network access. To install
  dependencies without starting services, run `npm ci`.
- Next.js is installed at the workspace root. After installation, read the
  relevant guide under `node_modules/next/dist/docs/` before editing code.
- Use the committed `.env.example` files for configuration reference.
  Keep local credentials, database URLs, session cookies, and secrets out
  of logs, documentation, and commits.

## Workspace instructions

Every workspace under `apps/*` and `packages/*` must include its own
`AGENTS.md` and `CLAUDE.md`. Put shared instructions in the local
`AGENTS.md` and import them with `@AGENTS.md` in the adjacent `CLAUDE.md`.
Document the workspace's purpose, entry points, dependencies, and checks.
Read the local instructions before changing a workspace. Keep custom guidance
outside the managed Next.js blocks.

## Package boundaries

- `apps/web` contains the Next.js App Router, tRPC router, and TanStack Query
  provider. See `apps/web/AGENTS.md` for web conventions.
- `packages/types` owns shared Zod schemas. Infer types with `z.infer`.
- `packages/database` owns Prisma and PostgreSQL. Reuse `getDb()` from
  `@workspace/database` in server code. Edit `prisma/schema.prisma` in
  that workspace and regenerate the client instead of editing generated code.
- `packages/auth` owns Better Auth configuration and the Prisma adapter.
  Use the server and browser entry points documented in that package.
- `packages/ui` owns shared shadcn components and theme tokens.
- `packages/eslint-config` and `packages/typescript-config` provide shared presets.
- Include `IMPLEMENTATION.md` with working code and setup commands in each
  new package. Update affected implementation guides alongside code changes.

## Database changes

Development settings are generated in `apps/web/.env.development.local`
and `packages/database/.env` on a fresh clone. Existing setups may also
use `apps/web/.env.local`. The database port is assigned by Prisma.

1. For schema changes, verify the CLI targets the development database.
2. Run `npm run db:migrate -w @workspace/database -- --name <description>`.
3. Review the SQL and include the migration and schema together.
4. Run `npm run db:generate -w @workspace/database` and
   `npm run db:check -w @workspace/database`.

Development startup applies committed migrations to the named local Prisma
instance. Production and external databases have a separate deployment step
described in `README.md`. Avoid database resets and production changes
unless the user explicitly requests them.

## Verification

Run `npm run typecheck` and `npm run lint` for code changes. Use
`npm run build` for changes to routing, bundling, or server/client boundaries.
Exercise the affected workflow and report any checks that could not run.
