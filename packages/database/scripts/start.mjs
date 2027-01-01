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
