import {
  RegistrationConflictError,
  RegistrationNotFoundError,
  RegistrationUnauthorizedError,
} from "@node-project/registration";
import { describe, expect, it } from "vitest";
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

    expect(mapped).toBe(original);
    expect(mapped.statusCode).toBe(404);
    expect(mapped.code).toBe("NOT_FOUND");
    expect(mapped.isOperational).toBe(true);
    expect(mapped.details).toEqual({ id: "p-1" });
  });

  it("maps RegistrationDomainError subclasses preserving statusCode, code, message, and details", () => {
    const unauthorized = mapToAppError(
      new RegistrationUnauthorizedError("Missing x-user-id header"),
    );
    expect(unauthorized).toBeInstanceOf(AppError);
    expect(unauthorized.statusCode).toBe(401);
    expect(unauthorized.code).toBe("UNAUTHORIZED");
    expect(unauthorized.message).toBe("Missing x-user-id header");
    expect(unauthorized.isOperational).toBe(true);

    const notFound = mapToAppError(
      new RegistrationNotFoundError("Tournament not found", {
        tournamentId: "t-1",
      }),
    );
    expect(notFound).toBeInstanceOf(NotFoundError);
    expect(notFound.statusCode).toBe(404);
    expect(notFound.code).toBe("NOT_FOUND");
    expect(notFound.details).toEqual({ tournamentId: "t-1" });

    const conflict = mapToAppError(
      new RegistrationConflictError("Tournament has reached maximum capacity"),
    );
    expect(conflict).toBeInstanceOf(ConflictError);
    expect(conflict.statusCode).toBe(409);
    expect(conflict.code).toBe("CONFLICT");
  });

  it("maps a ZodError to ValidationError with issues in details", () => {
    const schema = z.object({
      email: z.string().email(),
      rating: z.number().int().positive(),
    });
    const parsed = schema.safeParse({ email: "invalid", rating: -5 });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      throw new Error("Expected schema.safeParse to fail");
    }

    const mapped = mapToAppError(parsed.error);

    expect(mapped).toBeInstanceOf(ValidationError);
    expect(mapped.statusCode).toBe(400);
    expect(mapped.code).toBe("VALIDATION_ERROR");
    expect(mapped.isOperational).toBe(true);
    expect(mapped.details).toEqual(parsed.error.issues);
  });

  it("maps a Zod-like error object with issues array to ValidationError", () => {
    const zodLike = {
      issues: [{ path: ["title"], message: "Required" }],
    };

    const mapped = mapToAppError(zodLike);

    expect(mapped).toBeInstanceOf(ValidationError);
    expect(mapped.statusCode).toBe(400);
    expect(mapped.code).toBe("VALIDATION_ERROR");
    expect(mapped.details).toEqual(zodLike.issues);
  });

  it("maps Prisma P2002 and PostgreSQL 23505 to ConflictError (409)", () => {
    for (const code of ["P2002", "23505"]) {
      const dbError = Object.assign(new Error("Unique constraint failed"), {
        code,
      });

      const mapped = mapToAppError(dbError);

      expect(mapped).toBeInstanceOf(ConflictError);
      expect(mapped.statusCode).toBe(409);
      expect(mapped.code).toBe("CONFLICT");
      expect(mapped.message).toBe("Resource already exists");
      expect(mapped.isOperational).toBe(true);
    }
  });

  it("maps Prisma P2025 to NotFoundError (404)", () => {
    const dbError = Object.assign(new Error("Record not found"), {
      code: "P2025",
    });

    const mapped = mapToAppError(dbError);

    expect(mapped).toBeInstanceOf(NotFoundError);
    expect(mapped.statusCode).toBe(404);
    expect(mapped.code).toBe("NOT_FOUND");
    expect(mapped.message).toBe("Resource not found");
    expect(mapped.isOperational).toBe(true);
  });

  it("maps Prisma P2003 and PostgreSQL 23503 to ConflictError (409)", () => {
    for (const code of ["P2003", "23503"]) {
      const dbError = Object.assign(new Error("FK failed"), { code });

      const mapped = mapToAppError(dbError);

      expect(mapped).toBeInstanceOf(ConflictError);
      expect(mapped.statusCode).toBe(409);
      expect(mapped.code).toBe("CONFLICT");
      expect(mapped.message).toBe("Foreign key constraint failed");
      expect(mapped.isOperational).toBe(true);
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

      expect(mapped).toBeInstanceOf(DatabaseUnavailableError);
      expect(mapped.statusCode).toBe(503);
      expect(mapped.code).toBe("DATABASE_UNAVAILABLE");
      expect(mapped.message).toBe("Database is temporarily unavailable");
      expect(mapped.isOperational).toBe(true);
    }
  });

  it("maps PrismaClientInitializationError with errorCode or without code to DatabaseUnavailableError (503)", () => {
    const withErrorCode = Object.assign(
      new Error("Can't reach database server"),
      {
        name: "PrismaClientInitializationError",
        errorCode: "P1001",
      },
    );
    const withoutErrorCode = Object.assign(
      new Error("Unable to connect to database"),
      {
        name: "PrismaClientInitializationError",
      },
    );

    for (const dbError of [withErrorCode, withoutErrorCode]) {
      const mapped = mapToAppError(dbError);

      expect(mapped).toBeInstanceOf(DatabaseUnavailableError);
      expect(mapped.statusCode).toBe(503);
      expect(mapped.code).toBe("DATABASE_UNAVAILABLE");
      expect(mapped.message).toBe("Database is temporarily unavailable");
      expect(mapped.isOperational).toBe(true);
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

    expect(mappedInvalidJson).toBeInstanceOf(ValidationError);
    expect(mappedInvalidJson.statusCode).toBe(400);
    expect(mappedInvalidJson.code).toBe("VALIDATION_ERROR");
    expect(mappedInvalidJson.message).toBe(invalidJsonError.message);
    expect(mappedInvalidJson.isOperational).toBe(true);
    expect(mappedInvalidJson.details).toBeUndefined();

    const unsupportedMediaError = Object.assign(
      new Error("Unsupported Media Type: text/plain"),
      {
        name: "FastifyError",
        code: "FST_ERR_CTP_INVALID_MEDIA_TYPE",
        statusCode: 415,
      },
    );

    const mappedMedia = mapToAppError(unsupportedMediaError);

    expect(mappedMedia).toBeInstanceOf(ValidationError);
    expect(mappedMedia.statusCode).toBe(400);
    expect(mappedMedia.code).toBe("VALIDATION_ERROR");
    expect(mappedMedia.message).toBe(unsupportedMediaError.message);
    expect(mappedMedia.isOperational).toBe(true);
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

    expect(mapped).toBeInstanceOf(ValidationError);
    expect(mapped.statusCode).toBe(400);
    expect(mapped.code).toBe("VALIDATION_ERROR");
    expect(mapped.details).toEqual(validationIssues);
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

    expect(mapped).toBeInstanceOf(AppError);
    expect(mapped).not.toBeInstanceOf(ValidationError);
    expect(mapped.statusCode).toBe(500);
    expect(mapped.code).toBe("INTERNAL_ERROR");
    expect(mapped.message).toBe("Internal server error");
    expect(mapped.isOperational).toBe(false);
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

      expect(mapped).toBeInstanceOf(AppError);
      expect(mapped.statusCode).toBe(500);
      expect(mapped.code).toBe("INTERNAL_ERROR");
      expect(mapped.message).toBe("Internal server error");
      expect(mapped.isOperational).toBe(false);
      expect(mapped.details).toBeUndefined();
    }
  });
});
