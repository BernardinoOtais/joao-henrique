# tRPC and TanStack Query in the web app

Run the following command from the monorepo root to reproduce the install.
For an existing checkout, `npm ci` installs the locked versions.

```sh
npm install -w web @trpc/server@11 @trpc/client@11 @trpc/tanstack-react-query@11 @tanstack/react-query@5
```

## Query from a Client Component

The root layout mounts the providers once. The browser sends same-origin
cookies with requests to `/api/trpc`. The `viewer` query uses the
[Better Auth configuration](../../../packages/auth/IMPLEMENTATION.md)
and returns the current user's ID, name, and image or null for a guest.

```tsx
"use client"

import { useQuery } from "@tanstack/react-query"
import { useTRPC } from "@/trpc/client"

export function ViewerName() {
  const trpc = useTRPC()
  const viewer = useQuery(trpc.viewer.queryOptions())

  if (viewer.isPending) return <span>Loading…</span>
  if (viewer.isError) return <span>Could not load your profile.</span>
  return <span>{viewer.data?.name ?? "Guest"}</span>
}
```

After a successful sign-in or sign-out, refresh the viewer by calling
`await queryClient.invalidateQueries(trpc.viewer.queryFilter())` with
`queryClient` from TanStack Query's `useQueryClient()` hook.

## Verify the endpoint

Run `npm run dev` and open [the health query](http://localhost:3000/api/trpc/health).
The response contains `{"result":{"data":{"ok":true}}}`. This query runs
independently of PostgreSQL and the auth configuration.

## Implementation files

### `apps/web/trpc/router.ts`

```ts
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
```

### `apps/web/app/api/trpc/[trpc]/route.ts`

```ts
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
```

### `apps/web/trpc/client.tsx`

```tsx
"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createTRPCClient, httpBatchLink } from "@trpc/client"
import { createTRPCContext } from "@trpc/tanstack-react-query"
import { useState, type ReactNode } from "react"

import type { AppRouter } from "./router"

export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>()

export function TRPCReactProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())
  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links: [httpBatchLink({ url: "/api/trpc" })],
    })
  )

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  )
}
```

### `apps/web/app/layout.tsx`

```tsx
import { Geist, Geist_Mono } from "next/font/google"

import "@workspace/ui/globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { TRPCReactProvider } from "@/trpc/client"
import { cn } from "@workspace/ui/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", geist.variable)}
    >
      <body>
        <ThemeProvider>
          <TRPCReactProvider>{children}</TRPCReactProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
```
