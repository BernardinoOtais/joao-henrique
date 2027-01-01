# @workspace/typescript-config

This package supplies shared TypeScript presets through JSON files.
Consumers extend the filenames directly, so preserve those paths.

- `base.json` sets strict checking, unchecked index access, and NodeNext
  resolution. Auth, database, and types extend it directly.
- `nextjs.json` extends the base for the App Router with bundler resolution,
  the Next.js plugin, preserved JSX, and no emit.
- `react-library.json` extends the base for `packages/ui` with React JSX.
- Keep workspace aliases, source paths, and environment-specific options
  in consumer configs. Check overrides in each consumer before changing a
  shared default.

From the root, run `npm run typecheck -- --force` to check all consumers.
Use `npx tsc --showConfig -p apps/web/tsconfig.json` to inspect the effective
web configuration. Substitute another consumer's path as needed.
