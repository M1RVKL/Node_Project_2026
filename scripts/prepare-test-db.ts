import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  assertSafeTestDatabaseUrl,
  REQUIRED_TEST_DB_NAME,
} from "../src/test/assertTestDatabase.js";

const ENV_TEST_PATH = resolve(".env.test");
const ENV_TEST_EXAMPLE_PATH = resolve(".env.test.example");
const PRISMA_CLI_PATH = resolve("node_modules/prisma/build/index.js");

function runCommand(
  command: string,
  args: string[],
  options: {
    env?: NodeJS.ProcessEnv;
    capture?: boolean;
  } = {},
) {
  return spawnSync(command, args, {
    stdio: options.capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    env: options.env ?? process.env,
  });
}

function fail(message: string): never {
  console.error(`[prepare-test-db] ERROR: ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const bootstrapEnv = process.argv.includes("--bootstrap-env");

  if (!existsSync(ENV_TEST_PATH) && !process.env.DATABASE_URL) {
    if (bootstrapEnv && existsSync(ENV_TEST_EXAMPLE_PATH)) {
      copyFileSync(ENV_TEST_EXAMPLE_PATH, ENV_TEST_PATH);
      console.log(
        "[prepare-test-db] Created .env.test from .env.test.example (target DB: tournament_test).",
      );
    } else {
      fail(
        "Missing .env.test and DATABASE_URL. Copy .env.test.example to .env.test " +
          "(cp .env.test.example .env.test) or export DATABASE_URL pointing to tournament_test.",
      );
    }
  }

  if (existsSync(ENV_TEST_PATH)) {
    process.loadEnvFile(ENV_TEST_PATH);
  }

  let safeDatabaseUrl: string;
  try {
    safeDatabaseUrl = assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }

  const parsedUrl = new URL(safeDatabaseUrl);
  const dbUser = decodeURIComponent(
    parsedUrl.username || process.env.DB_USER || "postgres",
  );

  const dockerCheck = runCommand("docker", ["info"], { capture: true });
  if (dockerCheck.error || dockerCheck.status !== 0) {
    fail(
      "Docker is unavailable or the Docker daemon is not running. " +
        "Start Docker and retry. Refusing to fall back to the working database.",
    );
  }

  console.log(
    "[prepare-test-db] Starting PostgreSQL container via Docker Compose...",
  );
  const upResult = runCommand("docker", ["compose", "up", "-d", "postgres"]);
  if (upResult.status !== 0) {
    fail(
      "Failed to start PostgreSQL container with `docker compose up -d postgres`.",
    );
  }

  console.log(
    "[prepare-test-db] Waiting for PostgreSQL to accept connections...",
  );
  let ready = false;
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    const readyCheck = runCommand(
      "docker",
      [
        "compose",
        "exec",
        "-T",
        "postgres",
        "pg_isready",
        "-U",
        dbUser,
        "-d",
        "postgres",
      ],
      { capture: true },
    );
    if (readyCheck.status === 0) {
      ready = true;
      break;
    }
    await sleep(1000);
  }

  if (!ready) {
    fail("PostgreSQL did not become ready within 30 seconds.");
  }

  const existsCheck = runCommand(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "postgres",
      "psql",
      "-U",
      dbUser,
      "-d",
      "postgres",
      "-tAc",
      `SELECT 1 FROM pg_database WHERE datname = '${REQUIRED_TEST_DB_NAME}'`,
    ],
    { capture: true },
  );

  if (existsCheck.status !== 0) {
    fail(
      `Failed to query PostgreSQL databases: ${(existsCheck.stderr || "").trim()}`,
    );
  }

  if ((existsCheck.stdout || "").trim() !== "1") {
    console.log(
      `[prepare-test-db] Creating isolated test database "${REQUIRED_TEST_DB_NAME}"...`,
    );
    const createDb = runCommand("docker", [
      "compose",
      "exec",
      "-T",
      "postgres",
      "psql",
      "-U",
      dbUser,
      "-d",
      "postgres",
      "-c",
      `CREATE DATABASE "${REQUIRED_TEST_DB_NAME}"`,
    ]);
    if (createDb.status !== 0) {
      fail(`Failed to create database "${REQUIRED_TEST_DB_NAME}".`);
    }
  } else {
    console.log(
      `[prepare-test-db] Isolated test database "${REQUIRED_TEST_DB_NAME}" is present.`,
    );
  }

  const prismaEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "test",
    DATABASE_URL: safeDatabaseUrl,
  };

  console.log("[prepare-test-db] Generating Prisma client...");
  const generateResult = runCommand(
    process.execPath,
    [PRISMA_CLI_PATH, "generate"],
    { env: prismaEnv },
  );
  if (generateResult.status !== 0) {
    fail("Prisma client generation failed.");
  }

  console.log(
    `[prepare-test-db] Applying Prisma migrations to "${REQUIRED_TEST_DB_NAME}"...`,
  );
  const migrateResult = runCommand(
    process.execPath,
    [PRISMA_CLI_PATH, "migrate", "deploy"],
    { env: prismaEnv },
  );
  if (migrateResult.status !== 0) {
    fail(`Prisma migrate deploy failed on "${REQUIRED_TEST_DB_NAME}".`);
  }

  console.log(
    `[prepare-test-db] "${REQUIRED_TEST_DB_NAME}" is ready for tests.`,
  );
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});
