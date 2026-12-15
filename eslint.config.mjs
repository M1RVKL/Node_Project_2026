import pluginJs from "@eslint/js";
import tseslint from "typescript-eslint";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "coverage/**",
      "reports/**",
      "test-results/**",
      ".stryker-tmp/**",
      "vitest*.config.ts",
      "stryker.config.mjs",
      "web/**",
      "packages/*/dist/**",
    ],
  },
  pluginJs.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["packages/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@prisma/client",
              message:
                "Workspace packages must not import @prisma/client. Inject repository interfaces via DI.",
            },
            {
              name: "prisma",
              message:
                "Workspace packages must not import prisma. Inject repository interfaces via DI.",
            },
            {
              name: "fastify",
              message:
                "Workspace packages must not import fastify. Keep HTTP adapters in root src/.",
            },
            {
              name: "pino",
              message:
                "Workspace packages must not import pino. Inject a Logger interface via DI.",
            },
          ],
          patterns: [
            {
              group: ["@prisma/client/*", "prisma/*", "fastify/*", "pino/*"],
              message:
                "Workspace packages must not import infrastructure submodules. Use DI interfaces instead.",
            },
            {
              regex: "^(\\.\\./){2,}src(/|$)",
              message:
                "Workspace packages must not import files from the root src/ directory.",
            },
          ],
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message:
            "Workspace packages must not access process.env directly. Pass configuration via DI.",
        },
      ],
    },
  },
];