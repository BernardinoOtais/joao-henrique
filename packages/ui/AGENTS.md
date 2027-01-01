# @workspace/ui

This package provides shared shadcn components, utilities, and Tailwind
theme tokens. App-specific screens and data fetching belong in `apps/web`.

- Check `src/components` before adding controls. The preset in
  `components.json` uses Base UI, the Nova style, and Lucide icons.
  From the repo root, use `npx shadcn@latest add <component> -c apps/web`.
  Review generated changes to existing components and styles.
- Preserve the public paths defined in `package.json`, including
  `@workspace/ui/components/*` and `@workspace/ui/globals.css`.
- Use semantic tokens from `src/styles/globals.css`. Check shared style
  changes in both themes. Preserve keyboard navigation, focus indicators,
  field labels, and accessible validation messages.

From the root, run `npm run lint -w @workspace/ui` and `npm run typecheck`.
Exercise affected controls in the web app at mobile and desktop widths.
