export const REQUIRED_TEST_DB_NAME = "tournament_test";

export function assertSafeTestDatabaseUrl(
  databaseUrl: string | undefined = process.env.DATABASE_URL,
): string {
  if (!databaseUrl || !databaseUrl.trim()) {
    throw new Error(
      "Test database configuration error: DATABASE_URL is not set. " +
        "Create .env.test from .env.test.example (pointing to tournament_test) " +
        "or export DATABASE_URL explicitly before running integration/E2E tests.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error(
      "Test database configuration error: DATABASE_URL is not a valid PostgreSQL connection URL.",
    );
  }

  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error(
      `Test database configuration error: unsupported protocol "${parsed.protocol}". Expected postgresql:// or postgres://.`,
    );
  }

  const dbName = parsed.pathname.replace(/^\/+/, "");
  if (dbName !== REQUIRED_TEST_DB_NAME) {
    throw new Error(
      `Refusing to run tests against database "${dbName || "<empty>"}". ` +
        `Integration and E2E tests must use "${REQUIRED_TEST_DB_NAME}" to protect the working database "tournament". ` +
        "Check .env.test or DATABASE_URL.",
    );
  }

  return databaseUrl;
}
