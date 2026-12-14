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
    ],
  },
  pluginJs.configs.recommended,
  ...tseslint.configs.recommended,
];