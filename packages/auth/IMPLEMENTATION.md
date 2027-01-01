# Better Auth for Next.js

`@workspace/auth` uses the shared Prisma client for users, credential
accounts, sessions, and verification records. The server validates its
configuration on first use. Client Components import the React client
from `@workspace/auth/client`.

## Local setup

Run `npm run dev` at the repository root with Node.js 24 and npm 11.
The [startup hooks](../database/IMPLEMENTATION.md#automatic-database-startup)
create the local database, apply migrations, and generate any missing
development auth settings. For production, configure a separate database,
a stable `BETTER_AUTH_SECRET`, and the public origin in `BETTER_AUTH_URL`.

## Session lifetime

Sessions expire seven days after sign-in. Activity does not extend the
deadline. The next protected request after expiry requires sign-in.
Signing out revokes the session immediately.

The following migration caps previously renewed sessions at seven days
from creation while preserving earlier expiration dates. The local Prisma
development hook applies it on startup. Run `npm run db:deploy -w @workspace/database`
with the target database URL during deployment.

### `packages/database/prisma/migrations/20270101000000_fixed_session_expiry/migration.sql`

```sql
-- Cap sessions renewed under the previous sliding expiration policy.
UPDATE "session"
SET "expiresAt" = "createdAt" + INTERVAL '7 days'
WHERE "expiresAt" > "createdAt" + INTERVAL '7 days';
```

## Usage

In a Client Component, use the same-origin client to register, sign in,
or sign out. Each operation returns a result with an error field.

```ts
import { authClient } from "@workspace/auth/client"

export function register(name: string, email: string, password: string) {
  return authClient.signUp.email({ name, email, password })
}

export function login(email: string, password: string) {
  return authClient.signIn.email({ email, password })
}

export function logout() {
  return authClient.signOut()
}
```

Read the current session on the server before accessing protected data.
An unauthenticated request returns null.

```ts
import { getAuth } from "@workspace/auth"
import { headers } from "next/headers"

export async function currentSession() {
  return getAuth().api.getSession({ headers: await headers() })
}
```

## Implementation

Start with the [database](../database/IMPLEMENTATION.md) and
[types](../types/IMPLEMENTATION.md) workspaces. Add `"@workspace/auth": "*"`
to the dependencies in `apps/web/package.json`. Add `!apps/web/.env.example`
after `.env*` in the root `.gitignore`. The workspace uses the following files.

### `packages/auth/package.json`

```json
{
  "name": "@workspace/auth",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./client": "./src/client.ts"
  },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "format": "prettier --write \"src/**/*.ts\""
  },
  "dependencies": {
    "@better-auth/prisma-adapter": "1.7.32",
    "@workspace/database": "*",
    "@workspace/types": "*",
    "better-auth": "1.7.32"
  },
  "peerDependencies": {
    "next": "^16",
    "react": "^19"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@workspace/typescript-config": "*",
    "typescript": "^5"
  }
}
```

### `packages/auth/tsconfig.json`

```json
{
  "extends": "@workspace/typescript-config/base.json",
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts"]
}
```

### `packages/auth/src/index.ts`

```ts
import { prismaAdapter } from "@better-auth/prisma-adapter"
import { getDb } from "@workspace/database"
import { authConfigSchema } from "@workspace/types"
import { betterAuth } from "better-auth"
import { getSessionCookie } from "better-auth/cookies"
import { nextCookies, toNextJsHandler } from "better-auth/next-js"

function createAuth() {
  const config = authConfigSchema.parse({
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  })

  return betterAuth({
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database: prismaAdapter(getDb(), { provider: "postgresql" }),
    emailAndPassword: { enabled: true },
    session: {
      expiresIn: 7 * 24 * 60 * 60,
      disableSessionRefresh: true,
    },
    plugins: [nextCookies()],
  })
}

let auth: ReturnType<typeof createAuth> | undefined

export function getAuth() {
  return (auth ??= createAuth())
}

export type Session = ReturnType<typeof getAuth>["$Infer"]["Session"]
export type User = Session["user"]

export async function getSession(headers: Headers) {
  if (!getSessionCookie(headers)) return null
  return getAuth().api.getSession({ headers })
}

export const authHandlers = toNextJsHandler((request: Request) =>
  getAuth().handler(request)
)
```

### `packages/auth/src/client.ts`

```ts
"use client"

import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient()
```

### `apps/web/app/api/auth/[...all]/route.ts`

```ts
import { authHandlers } from "@workspace/auth"

export const { GET, POST } = authHandlers
```

### `apps/web/.env.example`

```dotenv
DATABASE_URL="postgres://postgres:postgres@localhost:51217/template1?sslmode=disable"
PRISMA_DEV_NAME="joao-henrique"
BETTER_AUTH_URL="http://localhost:3000"
# Generate a separate value for each environment with openssl rand -base64 32
BETTER_AUTH_SECRET=""
```

### `packages/types/src/index.ts`

```ts
import { z } from "zod"

export const databaseConfigSchema = z.object({
  DATABASE_URL: z.string().trim().min(1),
})

export type DatabaseConfig = z.infer<typeof databaseConfigSchema>

export const authConfigSchema = z.object({
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  BETTER_AUTH_SECRET: z.string().trim().min(32),
})

export type AuthConfig = z.infer<typeof authConfigSchema>

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password."),
})

export const registerSchema = loginSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Use up to 100 characters."),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(128, "Use up to 128 characters."),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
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

### `packages/database/prisma/migrations/migration_lock.toml`

```toml
provider = "postgresql"
```

### `packages/database/prisma/migrations/20261231000000_better_auth/migration.sql`

```sql
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "account_providerId_accountId_key" ON "account"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

### `turbo.json`

```json
{
  "$schema": "https://turbo.build/schema.json",
  "ui": "tui",
  "tasks": {
    "build": {
      "dependsOn": ["^build", "^db:generate"],
      "env": ["DATABASE_URL", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET"],
      "inputs": ["$TURBO_DEFAULT$", ".env*"],
      "outputs": [".next/**", "!.next/cache/**", "!.next/dev/**"]
    },
    "lint": {
      "dependsOn": ["^lint"]
    },
    "format": {
      "dependsOn": ["^format"]
    },
    "typecheck": {
      "dependsOn": ["^typecheck", "^db:generate"]
    },
    "@workspace/database#typecheck": {
      "dependsOn": ["db:generate"]
    },
    "db:generate": {
      "outputs": ["src/generated/prisma/**"]
    },
    "dev": {
      "dependsOn": ["^db:generate"],
      "passThroughEnv": [
        "DATABASE_URL",
        "PRISMA_DEV_NAME",
        "PGDATA",
        "PG_CTL",
        "BETTER_AUTH_URL",
        "BETTER_AUTH_SECRET"
      ],
      "cache": false,
      "persistent": true
    }
  }
}
```
