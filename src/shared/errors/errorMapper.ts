import { RegistrationDomainError } from "@node-project/registration";
import {
  AppError,
  ConflictError,
  DatabaseUnavailableError,
  NotFoundError,
  ValidationError,
} from "./AppError.js";

interface ZodLikeError {
  name?: unknown;
  issues?: unknown[];
}

interface FastifyClientError {
  name?: unknown;
  code?: unknown;
  statusCode: number;
  message?: unknown;
  validation?: unknown;
}

const DB_ERROR_FACTORIES = new Map<string, () => AppError>([
  ["P2002", () => new ConflictError("Resource already exists")],
  ["23505", () => new ConflictError("Resource already exists")],
  ["P2025", () => new NotFoundError("Resource not found")],
  ["P2003", () => new ConflictError("Foreign key constraint failed")],
  ["23503", () => new ConflictError("Foreign key constraint failed")],
  [
    "P1001",
    () => new DatabaseUnavailableError("Database is temporarily unavailable"),
  ],
  [
    "P1002",
    () => new DatabaseUnavailableError("Database is temporarily unavailable"),
  ],
  [
    "P2024",
    () => new DatabaseUnavailableError("Database is temporarily unavailable"),
  ],
  [
    "ECONNREFUSED",
    () => new DatabaseUnavailableError("Database is temporarily unavailable"),
  ],
  [
    "ETIMEDOUT",
    () => new DatabaseUnavailableError("Database is temporarily unavailable"),
  ],
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isZodLikeError(error: unknown): error is ZodLikeError {
  if (!isRecord(error)) {
    return false;
  }

  return error.name === "ZodError" || Array.isArray(error.issues);
}

function getErrorCode(error: unknown): string | undefined {
  if (!isRecord(error)) {
    return undefined;
  }

  if (typeof error.code === "string") {
    return error.code;
  }

  if (typeof error.errorCode === "string") {
    return error.errorCode;
  }

  return undefined;
}

function isPrismaInitializationError(error: unknown): boolean {
  return isRecord(error) && error.name === "PrismaClientInitializationError";
}

function isFastifyClientError(error: unknown): error is FastifyClientError {
  if (!isRecord(error)) {
    return false;
  }

  const isFastifyTagged =
    error.name === "FastifyError" ||
    (typeof error.code === "string" && error.code.startsWith("FST_ERR_"));

  if (!isFastifyTagged) {
    return false;
  }

  return (
    typeof error.statusCode === "number" &&
    error.statusCode >= 400 &&
    error.statusCode < 500
  );
}

/**
 * Maps any thrown value to a normalized {@link AppError} instance without
 * leaking internal details for unexpected failures.
 */
export function mapToAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof RegistrationDomainError) {
    if (error.statusCode === 404 && error.code === "NOT_FOUND") {
      return new NotFoundError(error.message, error.details);
    }
    if (error.statusCode === 409 && error.code === "CONFLICT") {
      return new ConflictError(error.message, error.details);
    }
    return new AppError(
      error.message,
      error.statusCode,
      error.code,
      true,
      error.details,
    );
  }

  if (isZodLikeError(error)) {
    const issues = Array.isArray(error.issues) ? error.issues : undefined;
    return new ValidationError("Validation failed", issues);
  }

  const code = getErrorCode(error);
  if (code !== undefined) {
    const createError = DB_ERROR_FACTORIES.get(code);
    if (createError !== undefined) {
      return createError();
    }
  }

  if (isPrismaInitializationError(error)) {
    return new DatabaseUnavailableError("Database is temporarily unavailable");
  }

  if (isFastifyClientError(error)) {
    const message =
      typeof error.message === "string" && error.message.length > 0
        ? error.message
        : "Validation failed";
    const details = Array.isArray(error.validation)
      ? error.validation
      : undefined;
    return new ValidationError(message, details);
  }

  return new AppError("Internal server error", 500, "INTERNAL_ERROR", false);
}
