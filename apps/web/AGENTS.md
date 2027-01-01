<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Web app

Paths below are relative to `apps/web` unless noted. The local Next.js guides
are in `../../node_modules/next/dist/docs/`.

## Authentication

- Use Server Components by default. Check `getSession(await headers())` from
  `@workspace/auth` before reading protected data, as in `app/dashboard/page.tsx`.
  Enforce authorization in each protected API procedure or action too.
- Client Components use `authClient` from `@workspace/auth/client`. Reuse
  `loginSchema` and `registerSchema` from `@workspace/types` for forms.
- For auth changes, verify guest redirects, invalid input, registration,
  sign-out, sign-in, and access to `/dashboard` with a development account.

## API and UI

- Add procedures to `trpc/router.ts`. Validate inputs with shared Zod schemas
  and return only fields the caller needs. The `viewer` query allows guests.
- Use `useTRPC()` from `@/trpc/client` with TanStack Query's `useQuery` and
  `queryOptions()`. The root layout already mounts the providers.
- Use `@/` for web-local imports and `@workspace/ui/components/*` for shared
  controls. From the repo root, add shadcn components with
  `npx shadcn@latest add <component> -c apps/web`. This project uses Base UI.
- Follow `components/auth-form.tsx` for field labels, inline errors, and
  pending states. Check mobile and desktop layouts after UI changes.
- Keep `IMPLEMENTATION.md` and `trpc/IMPLEMENTATION.md` in sync with their
  respective source files.
