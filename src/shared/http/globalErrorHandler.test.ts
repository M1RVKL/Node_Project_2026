import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { registerContextHook } from "../contextHook.js";
import { NotFoundError } from "../errors/AppError.js";
import { logger } from "../logger.js";
import { registerGlobalErrorHandler } from "./globalErrorHandler.js";

const originalWarn = logger.warn.bind(logger);
const originalError = logger.error.bind(logger);

describe("registerGlobalErrorHandler", () => {
  afterEach(() => {
    logger.warn = originalWarn;
    logger.error = originalError;
  });

  it("prefers businessProcessId from AsyncLocalStorage context and logs warn via shared logger", async () => {
    const app = Fastify({ logger: false });
    const warnings: Array<{ obj: unknown; msg?: string }> = [];
    const errors: Array<{ obj: unknown; msg?: string }> = [];

    logger.warn = ((obj: unknown, msg?: string) => {
      warnings.push({ obj, msg });
    }) as typeof logger.warn;
    logger.error = ((obj: unknown, msg?: string) => {
      errors.push({ obj, msg });
    }) as typeof logger.error;

    registerContextHook(app);
    registerGlobalErrorHandler(app);
    app.get("/not-found", async () => {
      throw new NotFoundError("Tournament not found", { tournamentId: "t-42" });
    });

    const response = await app.inject({
      method: "GET",
      url: "/not-found",
      headers: {
        "x-request-id": "ctx-bp-999",
        "x-business-process-id": "fallback-header",
      },
    });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.json(), {
      error: {
        code: "NOT_FOUND",
        message: "Tournament not found",
        businessProcessId: "ctx-bp-999",
        details: { tournamentId: "t-42" },
      },
    });
    assert.equal(warnings.length, 1);
    assert.equal(errors.length, 0);
    assert.equal(
      (warnings[0].obj as Record<string, unknown>).businessProcessId,
      "ctx-bp-999",
    );
    assert.ok(
      (warnings[0].obj as Record<string, unknown>).err instanceof NotFoundError,
    );
  });

  it("falls back to x-business-process-id header when AsyncLocalStorage context is absent", async () => {
    const app = Fastify({ logger: false });
    const warnings: Array<{ obj: unknown; msg?: string }> = [];

    logger.warn = ((obj: unknown, msg?: string) => {
      warnings.push({ obj, msg });
    }) as typeof logger.warn;

    registerGlobalErrorHandler(app);
    app.get("/not-found", async () => {
      throw new NotFoundError("User not found");
    });

    const response = await app.inject({
      method: "GET",
      url: "/not-found",
      headers: {
        "x-business-process-id": "bp-123",
      },
    });

    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.json(), {
      error: {
        code: "NOT_FOUND",
        message: "User not found",
        businessProcessId: "bp-123",
        details: null,
      },
    });
    assert.equal(warnings.length, 1);
    assert.equal(
      (warnings[0].obj as Record<string, unknown>).businessProcessId,
      "bp-123",
    );
  });

  it("falls back to request.id and logs error via shared logger for 500 responses", async () => {
    const app = Fastify({ logger: false });
    const warnings: Array<{ obj: unknown; msg?: string }> = [];
    const errors: Array<{ obj: unknown; msg?: string }> = [];

    logger.warn = ((obj: unknown, msg?: string) => {
      warnings.push({ obj, msg });
    }) as typeof logger.warn;
    logger.error = ((obj: unknown, msg?: string) => {
      errors.push({ obj, msg });
    }) as typeof logger.error;

    registerGlobalErrorHandler(app);
    app.get("/boom", async () => {
      throw new Error("sensitive internal stack");
    });

    const response = await app.inject({
      method: "GET",
      url: "/boom",
    });

    const body = response.json() as {
      error: {
        code: string;
        message: string;
        businessProcessId: string;
        details: unknown;
      };
    };

    assert.equal(response.statusCode, 500);
    assert.equal(body.error.code, "INTERNAL_ERROR");
    assert.equal(body.error.message, "Internal server error");
    assert.equal(typeof body.error.businessProcessId, "string");
    assert.ok(body.error.businessProcessId.length > 0);
    assert.equal(body.error.details, null);
    assert.equal(errors.length, 1);
    assert.equal(warnings.length, 0);
    assert.equal(
      (errors[0].obj as Record<string, unknown>).businessProcessId,
      body.error.businessProcessId,
    );
    assert.ok((errors[0].obj as Record<string, unknown>).err instanceof Error);
  });
});
