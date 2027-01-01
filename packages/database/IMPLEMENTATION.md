# Shared PostgreSQL client with Prisma

The web app imports `getDb()` from `@workspace/database`. The first call creates
a client with the PostgreSQL adapter. Later calls in the same Node.js process
reuse it. The connection check runs a read-only query and closes its client
when the script exits.

## Package files

Create the [shared types package](../types/IMPLEMENTATION.md) first. The client uses its Zod schema to validate the database configuration.

Use these paths relative to the monorepo root. The existing npm workspace
pattern `packages/*` includes the database package.

### `packages/database/package.json`

```json
{
  "name": "@workspace/database",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:deploy": "prisma migrate deploy",
    "db:check": "node --import tsx src/check.ts",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@next/env": "16.5.3",
    "@prisma/adapter-pg": "^7.0.0",
    "@prisma/client": "^7.0.0",
    "@workspace/types": "*",
    "pg": "^8.23.1"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@workspace/typescript-config": "*",
    "dotenv": "^17.0.0",
    "prisma": "^7.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5"
  }
}
```

### `packages/database/tsconfig.json`

```json
{
  "extends": "@workspace/typescript-config/base.json",
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["prisma.config.ts", "src/**/*.ts"]
}
```

### `packages/database/.env.example`

```dotenv
DATABASE_URL="postgres://postgres:postgres@localhost:51217/template1?sslmode=disable"
```

### `packages/database/prisma.config.ts`

```ts
import "dotenv/config"
import { defineConfig } from "prisma/config"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
})
```

### `packages/database/prisma/schema.prisma`

```prisma
generator client {
  provider            = "prisma-client"
  output              = "../src/generated/prisma"
  importFileExtension = "ts"
}

datasource db {
  provider = "postgresql"
}

model User {
  id            String    @id
  name          String
  email         String    @unique
  emailVerified Boolean   @default(false)
  image         String?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  sessions      Session[]
  accounts      Account[]

  @@map("user")
}

model Session {
  id        String   @id
  expiresAt DateTime
  token     String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  ipAddress String?
  userAgent String?
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("session")
}

model Account {
  id                    String    @id
  accountId             String
  providerId            String
  userId                String
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  accessToken           String?
  refreshToken          String?
  idToken               String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  password              String?
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  @@unique([providerId, accountId])
  @@index([userId])
  @@map("account")
}

model Verification {
  id         String   @id
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([identifier])
  @@map("verification")
}
```

### `packages/database/src/index.ts`

```ts
import { PrismaPg } from "@prisma/adapter-pg"
import { databaseConfigSchema } from "@workspace/types"
import { PrismaClient } from "./generated/prisma/client"

export { Prisma } from "./generated/prisma/client"

const globalForPrisma = globalThis as typeof globalThis & {
  workspacePrisma?: PrismaClient
}

export function getDb(): PrismaClient {
  if (!globalForPrisma.workspacePrisma) {
    const config = databaseConfigSchema.safeParse({
      DATABASE_URL: process.env.DATABASE_URL,
    })

    if (!config.success) {
      throw new Error("Set DATABASE_URL before using @workspace/database.")
    }

    const adapter = new PrismaPg({ connectionString: config.data.DATABASE_URL })
    globalForPrisma.workspacePrisma = new PrismaClient({ adapter })
  }

  return globalForPrisma.workspacePrisma
}
```

### `packages/database/src/check.ts`

```ts
import "dotenv/config"
import { getDb } from "./index"

const db = getDb()

try {
  await db.$queryRaw`SELECT 1`
  console.log("PostgreSQL connection verified.")
} finally {
  await db.$disconnect()
}
```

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

### `scripts/ensure-dependencies.mjs`

```js
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"

if (!existsSync("node_modules/turbo/package.json")) {
  console.log("Installing workspace dependencies from package-lock.json...")
  execFileSync(process.execPath, [process.env.npm_execpath, "ci"], {
    stdio: "inherit",
  })
}
```

### `packages/database/scripts/start.mjs`

```js
import { execFileSync, spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { parseEnv } from "node:util"
import nextEnv from "@next/env"
import { Client } from "pg"

// npm runs the web lifecycle hooks in apps/web, where Next loads its env files.
const development = process.argv[2] === "development"
nextEnv.loadEnvConfig(process.cwd(), development)

const databaseDir = join(import.meta.dirname, "..")

function startPrismaDev(name, port) {
  const prisma = new URL(
    "build/index.js",
    import.meta.resolve("prisma/package.json")
  )
  const cli = fileURLToPath(prisma)
  const args = [cli, "dev", "--name", name, "--detach"]
  if (port) args.push("--db-port", port)
  const output = execFileSync(process.execPath, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  })
  const connection = output.match(/postgres(?:ql)?:\/\/[^\s]+/)?.[0]
  if (!connection) throw new Error("Prisma Dev did not return a database URL.")
  if (port && new URL(connection).port !== port) {
    throw new Error(
      `Prisma Dev is listening on port ${new URL(connection).port}. Check DATABASE_URL in the web and database env files.`
    )
  }
  return { cli, connection }
}

function isLocal(connection) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(connection).hostname
  )
}

function configureDevelopment() {
  const defaults = parseEnv(readFileSync(".env.example", "utf8"))
  const { DATABASE_URL, PRISMA_DEV_NAME } = process.env
  const settings = {}
  let server

  if (!DATABASE_URL) {
    const name = PRISMA_DEV_NAME || defaults.PRISMA_DEV_NAME
    server = startPrismaDev(name)
    settings.DATABASE_URL = server.connection
    settings.PRISMA_DEV_NAME = name
    const envFile = join(databaseDir, ".env")
    if (!existsSync(envFile)) {
      writeFileSync(envFile, `DATABASE_URL="${server.connection}"\n`, {
        flag: "wx",
        mode: 0o600,
      })
    }
  } else if (isLocal(DATABASE_URL) && PRISMA_DEV_NAME) {
    server = startPrismaDev(
      PRISMA_DEV_NAME,
      new URL(DATABASE_URL).port || "5432"
    )
  }

  if (!process.env.BETTER_AUTH_URL)
    settings.BETTER_AUTH_URL = defaults.BETTER_AUTH_URL
  if (!process.env.BETTER_AUTH_SECRET)
    settings.BETTER_AUTH_SECRET = randomBytes(32).toString("hex")

  if (Object.keys(settings).length) {
    const lines = Object.entries(settings).map(
      ([key, value]) => `${key}="${value}"`
    )
    writeFileSync(".env.development.local", "\n" + lines.join("\n") + "\n", {
      flag: "a",
      mode: 0o600,
    })
    Object.assign(process.env, settings)
  }

  if (server) {
    execFileSync(process.execPath, [server.cli, "migrate", "deploy"], {
      cwd: databaseDir,
      stdio: "inherit",
    })
  }
}

if (development) configureDevelopment()

const { DATABASE_URL, PRISMA_DEV_NAME, PGDATA, PG_CTL = "pg_ctl" } = process.env
if (!DATABASE_URL) throw new Error("Set DATABASE_URL for the web app.")

const local = isLocal(DATABASE_URL)
if (local && PGDATA && !(development && PRISMA_DEV_NAME)) {
  const status = spawnSync(PG_CTL, ["status", "-D", PGDATA], {
    stdio: "ignore",
  })
  if (status.error) throw status.error
  if (status.status === 3) {
    execFileSync(
      PG_CTL,
      ["start", "-D", PGDATA, "-l", join(PGDATA, "server.log"), "-w"],
      { stdio: "inherit" }
    )
  } else if (status.status !== 0) {
    throw new Error("Check PGDATA and the PostgreSQL cluster permissions.")
  }
} else if (local && PRISMA_DEV_NAME && !development) {
  throw new Error(
    "Set a production DATABASE_URL and configure PGDATA for local PostgreSQL."
  )
}

const client = new Client({
  connectionString: DATABASE_URL,
  connectionTimeoutMillis: 10000,
})
try {
  await client.connect()
  await client.query("SELECT 1")
  console.log("PostgreSQL is ready.")
} finally {
  await client.end()
}
```

## Workspace changes

The following patch shows the changes to the original workspace. They are
already applied in this repository. Turbo generates the client before starting
the web app, building it, or checking types.

```diff
diff --git a/.gitignore b/.gitignore
index 6ad7baf..be9bdf0 100644
--- a/.gitignore
+++ b/.gitignore
@@ -36,6 +36,11 @@ yarn-error.log*

 # env files (can opt-in for committing if needed)
 .env*
+!packages/database/.env.example
+!apps/web/.env.example
+
+# Prisma client
+packages/database/src/generated/

 # vercel
 .vercel
diff --git a/apps/web/package.json b/apps/web/package.json
index d68dc5f..d4dd569 100644
--- a/apps/web/package.json
+++ b/apps/web/package.json
@@ -4,14 +4,23 @@
   "type": "module",
   "private": true,
   "scripts": {
-    "dev": "next dev",
+    "predev": "node ../../packages/database/scripts/start.mjs development",
+    "dev": "next dev --port 3000",
     "build": "next build",
+    "prestart": "node ../../packages/database/scripts/start.mjs production",
     "start": "next start",
     "lint": "eslint",
     "format": "prettier --write \"**/*.{ts,tsx}\"",
     "typecheck": "tsc --noEmit"
   },
   "dependencies": {
+    "@tanstack/react-query": "^5.109.0",
+    "@trpc/client": "^11.37.2",
+    "@trpc/server": "^11.37.2",
+    "@trpc/tanstack-react-query": "^11.37.2",
+    "@workspace/auth": "*",
+    "@workspace/database": "*",
+    "@workspace/types": "*",
     "@workspace/ui": "*",
     "lucide-react": "^1.98.0",
     "next": "16.5.3",
diff --git a/package.json b/package.json
index 74f26f0..792892d 100644
--- a/package.json
+++ b/package.json
@@ -4,7 +4,9 @@
   "private": true,
   "scripts": {
     "build": "turbo build",
+    "predev": "node scripts/ensure-dependencies.mjs",
     "dev": "turbo dev",
+    "start": "npm run start -w web",
     "lint": "turbo lint",
     "format": "turbo format",
     "typecheck": "turbo typecheck"
@@ -19,7 +21,7 @@
   },
   "packageManager": "npm@11.19.0",
   "engines": {
-    "node": ">=20.9.0"
+    "node": "^20.19.0 || ^22.12.0 || >=24.0.0"
   },
   "workspaces": [
     "apps/*",
diff --git a/turbo.json b/turbo.json
index 6155ea4..9b0fd5f 100644
--- a/turbo.json
+++ b/turbo.json
@@ -3,7 +3,8 @@
   "ui": "tui",
   "tasks": {
     "build": {
-      "dependsOn": ["^build"],
+      "dependsOn": ["^build", "^db:generate"],
+      "env": ["DATABASE_URL", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET"],
       "inputs": ["$TURBO_DEFAULT$", ".env*"],
       "outputs": [".next/**", "!.next/cache/**", "!.next/dev/**"]
     },
@@ -14,9 +15,24 @@
       "dependsOn": ["^format"]
     },
     "typecheck": {
-      "dependsOn": ["^typecheck"]
+      "dependsOn": ["^typecheck", "^db:generate"]
+    },
+    "@workspace/database#typecheck": {
+      "dependsOn": ["db:generate"]
+    },
+    "db:generate": {
+      "outputs": ["src/generated/prisma/**"]
     },
     "dev": {
+      "dependsOn": ["^db:generate"],
+      "passThroughEnv": [
+        "DATABASE_URL",
+        "PRISMA_DEV_NAME",
+        "PGDATA",
+        "PG_CTL",
+        "BETTER_AUTH_URL",
+        "BETTER_AUTH_SECRET"
+      ],
       "cache": false,
       "persistent": true
     }
```

## Verify startup

With `npm run dev` running, check the connection from a second terminal.

```sh
npm run db:check -w @workspace/database
```

A successful query prints `PostgreSQL connection verified.`

## Use the client in a Next.js server module

This example works before you add any models. Call the function from
Node.js server code when you need the database time.

```ts
import "server-only"
import { getDb } from "@workspace/database"

export async function getDatabaseTime() {
  const [row] = await getDb().$queryRaw<{ now: Date }[]>`SELECT now() AS now`
  return row?.now
}
```

## Migrate after adding models

Apply the [authentication migration](../auth/IMPLEMENTATION.md) with
`npm run db:deploy -w @workspace/database`. For later changes to
`packages/database/prisma/schema.prisma`, run these commands against your
development database and choose a descriptive migration name.

```sh
npm run db:migrate -w @workspace/database -- --name add_models
npm run db:generate -w @workspace/database
```

Commit the schema and the migration files under `packages/database/prisma/migrations`.
To apply committed migrations during deployment, set `DATABASE_URL` for the
target database and run the following command.

```sh
npm run db:deploy -w @workspace/database
```
