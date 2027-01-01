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
