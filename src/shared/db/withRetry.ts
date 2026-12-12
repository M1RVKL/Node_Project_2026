import { logger } from "../logger.js";

const RETRYABLE_DB_ERROR_CODES = new Set(["40001", "40P01", "P2034"]);
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 50;

export interface DbRetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractRetryableErrorCode(error: unknown): string | undefined {
  if (!isRecord(error)) {
    return undefined;
  }

  if (
    typeof error.code === "string" &&
    RETRYABLE_DB_ERROR_CODES.has(error.code)
  ) {
    return error.code;
  }

  if (
    isRecord(error.meta) &&
    typeof error.meta.code === "string" &&
    RETRYABLE_DB_ERROR_CODES.has(error.meta.code)
  ) {
    return error.meta.code;
  }

  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  options: DbRetryOptions = {},
): Promise<T> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error: unknown) {
      const errorCode = extractRetryableErrorCode(error);

      if (errorCode === undefined || attempt >= maxAttempts) {
        throw error;
      }

      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      logger.warn(
        {
          attempt,
          maxAttempts,
          errorCode,
          delayMs,
        },
        "Transient database error detected; retrying operation",
      );

      await sleep(delayMs);
    }
  }

  throw new Error("Unreachable retry loop termination");
}
