import { fetchRequestHandler } from "@trpc/server/adapters/fetch"

import { appRouter } from "@/trpc/router"

function handler(req: Request) {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => ({ headers: req.headers }),
    responseMeta: () => ({ headers: { "Cache-Control": "private, no-store" } }),
  })
}

export { handler as GET, handler as POST }
