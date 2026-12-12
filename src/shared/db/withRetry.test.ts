import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictError } from "../errors/AppError.js";
import { withDbRetry } from "./withRetry.js";

function createCodedError(
  code: string,
  message = "DB error",
): Error & {
  code: string;
} {
  return Object.assign(new Error(message), { code });
}

function createMetaCodedError(
  outerCode: string,
  metaCode: string,
  message = "DB meta error",
): Error & { code: string; meta: { code: string } } {
  return Object.assign(new Error(message), {
    code: outerCode,
    meta: { code: metaCode },
  });
}

describe("withDbRetry", () => {
  it("returns result on first attempt without retrying", async () => {
    let attempts = 0;

    const result = await withDbRetry(
      async () => {
        attempts += 1;
        return "ok";
      },
      { maxAttempts: 3, baseDelayMs: 1 },
    );

    assert.equal(result, "ok");
    assert.equal(attempts, 1);
  });

  it("retries on P2034 write conflict and succeeds", async () => {
    let attempts = 0;

    const result = await withDbRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw createCodedError(
            "P2034",
            "Transaction failed due to write conflict",
          );
        }
        return "recovered-p2034";
      },
      { maxAttempts: 3, baseDelayMs: 1 },
    );

    assert.equal(result, "recovered-p2034");
    assert.equal(attempts, 2);
  });

  it("retries on 40001 serialization failure in error.code and error.meta.code", async () => {
    let attempts = 0;

    const result = await withDbRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw createCodedError("40001", "could not serialize access");
        }
        if (attempts === 2) {
          throw createMetaCodedError(
            "P2010",
            "40001",
            "serialization failure in meta",
          );
        }
        return "recovered-40001";
      },
      { maxAttempts: 3, baseDelayMs: 1 },
    );

    assert.equal(result, "recovered-40001");
    assert.equal(attempts, 3);
  });

  it("retries on 40P01 deadlock detected and succeeds", async () => {
    let attempts = 0;

    const result = await withDbRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw createCodedError("40P01", "deadlock detected");
        }
        return "recovered-40P01";
      },
      { maxAttempts: 3, baseDelayMs: 1 },
    );

    assert.equal(result, "recovered-40P01");
    assert.equal(attempts, 2);
  });

  it("throws the last error after exhausting maxAttempts", async () => {
    let attempts = 0;

    await assert.rejects(
      () =>
        withDbRetry(
          async () => {
            attempts += 1;
            throw createCodedError("P2034", `conflict attempt ${attempts}`);
          },
          { maxAttempts: 3, baseDelayMs: 1 },
        ),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, "conflict attempt 3");
        return true;
      },
    );

    assert.equal(attempts, 3);
  });

  it("rethrows ConflictError immediately without retrying", async () => {
    let attempts = 0;

    await assert.rejects(
      () =>
        withDbRetry(
          async () => {
            attempts += 1;
            throw new ConflictError("Bracket already generated");
          },
          { maxAttempts: 3, baseDelayMs: 1 },
        ),
      (error: unknown) => {
        assert.ok(error instanceof ConflictError);
        return true;
      },
    );

    assert.equal(attempts, 1);
  });

  it("rethrows Prisma P2002 unique constraint error immediately without retrying", async () => {
    let attempts = 0;

    await assert.rejects(
      () =>
        withDbRetry(
          async () => {
            attempts += 1;
            throw createCodedError("P2002", "Unique constraint failed");
          },
          { maxAttempts: 3, baseDelayMs: 1 },
        ),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal((error as { code?: string }).code, "P2002");
        return true;
      },
    );

    assert.equal(attempts, 1);
  });
});
