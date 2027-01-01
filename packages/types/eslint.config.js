import { config } from "@workspace/eslint-config/base"

export default [
  ...config,
  {
    files: ["src/**/*.ts"],
    // TypeScript checks undefined names, including type-only references.
    rules: { "no-undef": "off" },
  },
]
