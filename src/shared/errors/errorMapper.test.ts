import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import {
  AppError,
  ConflictError,
  DatabaseUnavailableError,
  NotFoundError,
  ValidationError,
} from "./AppError.js";
import { mapToAppError } from "./errorMapper.js";

describe("mapToAppError", () => {
  it("returns an existing AppError instance unchanged", () => {
    const original = new NotFoundError("Player not found", { id: "p-1" });

    const mapped = mapToAppError(original);

    assert.equal(mapped, original);
    assert.equal(mapped.statusCode, 404);
    assert.equal(mapped.code, "NOT_FOUND");
    assert.equal(mapped.isOperational, true);
    assert.deepEqual(mapped.details, { id: "p-1" });
  });

  it("maps a ZodError to ValidationError with issues in details", () => {
    const schema = z.object({
      email: z.string().email(),
      rating: z.number().int().positive(),
    });
    const parsed = schema.safeParse({ email: "invalid", rating: -5 });
    assert.equal(parsed.success, false);

    const mapped = mapToAppError(parsed.error);

    assert.ok(mapped instanceof ValidationError);
    assert.equal(mapped.statusCode, 400);
    assert.equal(mapped.code, "VALIDATION_ERROR");
    assert.equal(mapped.isOperational, true);
    assert.deepEqual(mapped.details, parsed.error.issues);
  });

  it("maps a Zod-like error object with issues array to ValidationError", () => {
    const zodLike = {
      issues: [{ path: ["title"], message: "Required" }],
    };

    const mapped = mapToAppError(zodLike);

    assert.ok(mapped instanceof ValidationError);
    assert.equal(mapped.statusCode, 400);
    assert.equal(mapped.code, "VALIDATION_ERROR");
    assert.deepEqual(mapped.details, zodLike.issues);
  });

  it("maps Prisma P2002 and PostgreSQL 23505 to ConflictError (409)", () => {
    for (const code of ["P2002", "23505"]) {
      const dbError = Object.assign(new Error("Unique constraint failed"), {
        code,
      });

      const mapped = mapToAppError(dbError);

      assert.ok(mapped instanceof ConflictError);
      assert.equal(mapped.statusCode, 409);
      assert.equal(mapped.code, "CONFLICT");
      assert.equal(mapped.message, "Resource already exists");
      assert.equal(mapped.isOperational, true);
    }
  });

  it("maps Prisma P2025 to NotFoundError (404)", () => {
    const dbError = Object.assign(new Error("Record not found"), {
      code: "P2025",
    });

    const mapped = mapToAppError(dbError);

    assert.ok(mapped instanceof NotFoundError);
    assert.equal(mapped.statusCode, 404);
    assert.equal(mapped.code, "NOT_FOUND");
    assert.equal(mapped.message, "Resource not found");
    assert.equal(mapped.isOperational, true);
  });

  it("maps Prisma P2003 and PostgreSQL 23503 to ConflictError (409)", () => {
    for (const code of ["P2003", "23503"]) {
      const dbError = Object.assign(new Error("FK failed"), { code });

      const mapped = mapToAppError(dbError);

      assert.ok(mapped instanceof ConflictError);
      assert.equal(mapped.statusCode, 409);
      assert.equal(mapped.code, "CONFLICT");
      assert.equal(mapped.message, "Foreign key constraint failed");
      assert.equal(mapped.isOperational, true);
    }
  });

  it("maps database connectivity and timeout codes to DatabaseUnavailableError (503)", () => {
    for (const code of [
      "P1001",
      "P1002",
      "P2024",
      "ECONNREFUSED",
      "ETIMEDOUT",
    ]) {
      const dbError = Object.assign(new Error("Connection error"), { code });

      const mapped = mapToAppError(dbError);

      assert.ok(mapped instanceof DatabaseUnavailableError);
      assert.equal(mapped.statusCode, 503);
      assert.equal(mapped.code, "DATABASE_UNAVAILABLE");
      assert.equal(mapped.message, "Database is temporarily unavailable");
      assert.equal(mapped.isOperational, true);
    }
  });

  it("maps client FastifyError (statusCode 400-499) to ValidationError (400)", () => {
    const invalidJsonError = Object.assign(
      new Error(
        "Body is not valid JSON but content-type is set to 'application/json'",
      ),
      {
        name: "FastifyError",
        code: "FST_ERR_CTP_INVALID_JSON_BODY",
        statusCode: 400,
      },
    );

    const mappedInvalidJson = mapToAppError(invalidJsonError);

    assert.ok(mappedInvalidJson instanceof ValidationError);
    assert.equal(mappedInvalidJson.statusCode, 400);
    assert.equal(mappedInvalidJson.code, "VALIDATION_ERROR");
    assert.equal(mappedInvalidJson.message, invalidJsonError.message);
    assert.equal(mappedInvalidJson.isOperational, true);
    assert.equal(mappedInvalidJson.details, undefined);

    const unsupportedMediaError = Object.assign(
      new Error("Unsupported Media Type: text/plain"),
      {
        name: "FastifyError",
        code: "FST_ERR_CTP_INVALID_MEDIA_TYPE",
        statusCode: 415,
      },
    );

    const mappedMedia = mapToAppError(unsupportedMediaError);

    assert.ok(mappedMedia instanceof ValidationError);
    assert.equal(mappedMedia.statusCode, 400);
    assert.equal(mappedMedia.code, "VALIDATION_ERROR");
    assert.equal(mappedMedia.message, unsupportedMediaError.message);
    assert.equal(mappedMedia.isOperational, true);
  });

  it("maps FastifyError with validation array to ValidationError with details", () => {
    const validationIssues = [
      { instancePath: "/email", message: "must match format" },
    ];
    const fastifyValidationError = Object.assign(
      new Error("body/email must match format"),
      {
        name: "FastifyError",
        code: "FST_ERR_VALIDATION",
        statusCode: 400,
        validation: validationIssues,
      },
    );

    const mapped = mapToAppError(fastifyValidationError);

    assert.ok(mapped instanceof ValidationError);
    assert.equal(mapped.statusCode, 400);
    assert.equal(mapped.code, "VALIDATION_ERROR");
    assert.deepEqual(mapped.details, validationIssues);
  });

  it("maps server FastifyError (statusCode >= 500) to non-operational 500 AppError", () => {
    const serverFastifyError = Object.assign(
      new Error("Attempted to send payload of invalid type"),
      {
        name: "FastifyError",
        code: "FST_ERR_SEND_UNDEFINED_ERR",
        statusCode: 500,
      },
    );

    const mapped = mapToAppError(serverFastifyError);

    assert.ok(mapped instanceof AppError);
    assert.equal(mapped instanceof ValidationError, false);
    assert.equal(mapped.statusCode, 500);
    assert.equal(mapped.code, "INTERNAL_ERROR");
    assert.equal(mapped.message, "Internal server error");
    assert.equal(mapped.isOperational, false);
  });

  it("maps unknown Error and non-Error values to non-operational 500 AppError without leaking internals", () => {
    const unknownInputs: unknown[] = [
      new Error("postgres://user:secret@localhost:5432/db failed"),
      "unexpected string",
      null,
      { code: "UNMAPPED_CODE" },
    ];

    for (const input of unknownInputs) {
      const mapped = mapToAppError(input);

      assert.ok(mapped instanceof AppError);
      assert.equal(mapped.statusCode, 500);
      assert.equal(mapped.code, "INTERNAL_ERROR");
      assert.equal(mapped.message, "Internal server error");
      assert.equal(mapped.isOperational, false);
      assert.equal(mapped.details, undefined);
    }
  });
});
