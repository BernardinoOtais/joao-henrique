# Shared Zod schemas and TypeScript types

Define each runtime schema in `@workspace/types` and derive its TypeScript
type with `z.infer`. The package accepts values from callers so importing
it never reads environment variables or initializes a database client.

## Package files

Create the following files from the repository root. The root npm workspace
already includes `packages/*`.

### `packages/types/package.json`

```json
{
  "name": "@workspace/types",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "lint": "eslint src",
    "format": "prettier --write \"src/**/*.ts\"",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@workspace/eslint-config": "*",
    "@workspace/typescript-config": "*",
    "eslint": "^10",
    "typescript": "^5"
  }
}
```

### `packages/types/tsconfig.json`

```json
{
  "extends": "@workspace/typescript-config/base.json",
  "compilerOptions": {
    "noEmit": true,
    "types": []
  },
  "include": ["src/**/*.ts"]
}
```

### `packages/types/eslint.config.js`

```js
import { config } from "@workspace/eslint-config/base"

export default [
  ...config,
  {
    files: ["src/**/*.ts"],
    // TypeScript checks undefined names, including type-only references.
    rules: { "no-undef": "off" },
  },
]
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

## Connect the consumers

Merge this entry into `dependencies` in both `apps/web/package.json` and
`packages/database/package.json`.

```json
{
  "@workspace/types": "*"
}
```

The [database client](../database/IMPLEMENTATION.md#packagesdatabasesrcindexts)
uses `databaseConfigSchema.safeParse` to reject missing or blank values
before creating the PostgreSQL adapter. The schema trims whitespace.
The driver handles connection string parsing and authentication.

A Node.js server module can use the schema and its inferred type together.

```ts
import { databaseConfigSchema, type DatabaseConfig } from "@workspace/types"

export function readDatabaseConfig(): DatabaseConfig {
  return databaseConfigSchema.parse({ DATABASE_URL: process.env.DATABASE_URL })
}
```

For a module that only needs the type, use a type-only import.

```ts
import type { DatabaseConfig } from "@workspace/types"
```

## Install and verify

Run these commands from the repository root. Commit the updated npm lockfile
with the package files.

```sh
npm install
npm run lint -w @workspace/types
npm run typecheck
```
