# @workspace/auth

This package owns Better Auth configuration, session verification, and the
React client. See `IMPLEMENTATION.md` for the working setup.

- Keep `src/index.ts` server-only. Reuse `getAuth()` and the shared
  `getDb()` client. Lazy initialization lets Next.js build without a live
  database. Keep `nextCookies()` last when adding plugins.
- Use `getSession(headers)` to verify sessions. A cookie alone cannot
  establish identity. The web app mounts `authHandlers` at
  `apps/web/app/api/auth/[...all]/route.ts`.
- Browser code imports `authClient` from `@workspace/auth/client`.
  Keep that entry point independent of Prisma and server credentials.
- Coordinate configuration changes with `@workspace/types` and schema
  changes with `@workspace/database`. Update the implementation guide.

From the root, run `npm run typecheck`. Exercise registration, sign-in,
session lookup, sign-out, and rejection of a signed-out session in development.
