import "dotenv/config"
import { getDb } from "./index"

const db = getDb()

try {
  await db.$queryRaw`SELECT 1`
  console.log("PostgreSQL connection verified.")
} finally {
  await db.$disconnect()
}
