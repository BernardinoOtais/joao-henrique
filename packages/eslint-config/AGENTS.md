# @workspace/eslint-config

This package exports ESLint flat configuration arrays as ES modules.
Preserve the public subpaths and named exports used by consumers.

- `/base` exports `config` from `base.js` for shared TypeScript parsing,
  Prettier compatibility, and Turbo environment checks.
- `/next-js` exports `nextJsConfig` from `next.js` for `apps/web`.
  Keep Next.js generated files excluded from linting.
- `/react-internal` exports `config` from `react-internal.js` for
  `packages/ui`. Both framework presets extend the base configuration.
- Keep workspace-specific overrides in the consumer's `eslint.config.js`.
  Declare shared plugins and parsers in this package's `package.json`.

From the root, run `npm run lint -- --force` to exercise the web, UI,
and types consumers. Inspect warnings because the base preset uses
`eslint-plugin-only-warn`.
