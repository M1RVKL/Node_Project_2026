import { defineConfig } from "@playwright/test";
import { assertSafeTestDatabaseUrl } from "./src/test/assertTestDatabase";

const safeDatabaseUrl = assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  ),
);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.spec.ts",
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "reports/playwright" }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
  },
  webServer: {
    command: "node dist/index.js",
    url: "http://127.0.0.1:3000/health",
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      ...inheritedEnv,
      NODE_ENV: "test",
      DATABASE_URL: safeDatabaseUrl,
      STORAGE_MODE: "prisma",
      PORT: "3000",
    },
  },
});
