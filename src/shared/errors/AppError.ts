/**
 * Base application error representing both expected operational failures and
 * unexpected internal errors.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly isOperational: boolean;
  readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    isOperational = true,
    details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, new.target);
  }
}

/**
 * Error raised when request input or domain data fails validation (HTTP 400).
 */
export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", true, details);
  }
}

/**
 * Error raised when a requested resource cannot be found (HTTP 404).
 */
export class NotFoundError extends AppError {
  constructor(message = "Resource not found", details?: unknown) {
    super(message, 404, "NOT_FOUND", true, details);
  }
}

/**
 * Error raised on state or uniqueness conflicts (HTTP 409).
 */
export class ConflictError extends AppError {
  constructor(message = "Conflict", details?: unknown) {
    super(message, 409, "CONFLICT", true, details);
  }
}

/**
 * Error raised when the database is unreachable or connection pool times out (HTTP 503).
 */
export class DatabaseUnavailableError extends AppError {
  constructor(
    message = "Database is temporarily unavailable",
    details?: unknown,
  ) {
    super(message, 503, "DATABASE_UNAVAILABLE", true, details);
  }
}
