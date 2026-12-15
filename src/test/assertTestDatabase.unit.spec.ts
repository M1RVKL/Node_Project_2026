import { afterEach, describe, expect, it, vi } from "vitest";
import { assertSafeTestDatabaseUrl } from "./assertTestDatabase.js";

describe("assertSafeTestDatabaseUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts a PostgreSQL URL pointing to tournament_test", () => {
    const url =
      "postgresql://postgres:secretpassword@127.0.0.1:5439/tournament_test?schema=public";
    expect(assertSafeTestDatabaseUrl(url)).toBe(url);
  });

  it("rejects missing or empty DATABASE_URL", () => {
    vi.stubEnv("DATABASE_URL", undefined);

    expect(() => assertSafeTestDatabaseUrl()).toThrow(
      /DATABASE_URL is not set/,
    );
    expect(() => assertSafeTestDatabaseUrl(undefined)).toThrow(
      /DATABASE_URL is not set/,
    );
    expect(() => assertSafeTestDatabaseUrl("   ")).toThrow(
      /DATABASE_URL is not set/,
    );
  });

  it("rejects malformed URLs and non-PostgreSQL protocols", () => {
    expect(() => assertSafeTestDatabaseUrl("not-a-url")).toThrow(
      /not a valid PostgreSQL connection URL/,
    );
    expect(() =>
      assertSafeTestDatabaseUrl(
        "mysql://user:pass@localhost:3306/tournament_test",
      ),
    ).toThrow(/unsupported protocol/);
  });

  it("refuses to run against the working tournament database or empty database name", () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        "postgresql://postgres:secretpassword@127.0.0.1:5439/tournament?schema=public",
      ),
    ).toThrow(/Refusing to run tests against database "tournament"/);

    expect(() =>
      assertSafeTestDatabaseUrl(
        "postgresql://postgres:secretpassword@127.0.0.1:5439/",
      ),
    ).toThrow(/Refusing to run tests against database "<empty>"/);
  });
});
