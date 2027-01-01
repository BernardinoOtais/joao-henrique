# @workspace/types

This package provides shared Zod schemas and inferred TypeScript types to
the browser, authentication server, and database client.

- Export schemas and types through `src/index.ts`. Derive types with
  `z.infer<typeof schema>`. Keep imports safe for Client Components.
- Callers supply values for validation. Read environment variables in the
  consuming server package and pass only the fields the schema needs.
- Keep login and registration validation distinct. Preserve passwords
  exactly as entered. Check how error paths map to fields in
  `apps/web/components/auth-form.tsx` before changing a schema.
- Update `IMPLEMENTATION.md` and affected consumer examples when exports change.

From the root, run `npm run lint -w @workspace/types` and `npm run typecheck`.
Check valid, missing, and malformed inputs along with boundary values.
