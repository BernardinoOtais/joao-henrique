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
