import { initTRPC } from "@trpc/server"
import { getSession } from "@workspace/auth"

const t = initTRPC.context<{ headers: Headers }>().create()

export const appRouter = t.router({
  health: t.procedure.query(() => ({ ok: true })),
  viewer: t.procedure.query(async ({ ctx }) => {
    const session = await getSession(ctx.headers)
    if (!session) return null

    const { id, name, image } = session.user
    return { id, name, image }
  }),
})

export type AppRouter = typeof appRouter
