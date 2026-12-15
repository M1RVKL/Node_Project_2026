import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    testTimeout: 15000,
    environment: "node",
    include: ["src/**/*.unit.spec.ts", "packages/*/src/**/*.unit.spec.ts"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.ts", "packages/*/src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.spec.ts",
        "packages/*/src/**/*.test.ts",
        "packages/*/src/**/*.spec.ts",
        "src/index.ts",
        "src/db.ts",
        "src/test/integration.setup.ts",
      ],
    },
  },
});