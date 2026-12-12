import Fastify from "fastify";
import { afterEach, describe, expect, it } from "vitest";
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

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Tournament not found",
        businessProcessId: "ctx-bp-999",
        details: { tournamentId: "t-42" },
      },
    });
    expect(warnings).toHaveLength(1);
    expect(errors).toHaveLength(0);
    expect((warnings[0].obj as Record<string, unknown>).businessProcessId).toBe(
      "ctx-bp-999",
    );
    expect((warnings[0].obj as Record<string, unknown>).err).toBeInstanceOf(
      NotFoundError,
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

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "User not found",
        businessProcessId: "bp-123",
        details: null,
      },
    });
    expect(warnings).toHaveLength(1);
    expect((warnings[0].obj as Record<string, unknown>).businessProcessId).toBe(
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

    expect(response.statusCode).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("Internal server error");
    expect(typeof body.error.businessProcessId).toBe("string");
    expect(body.error.businessProcessId.length).toBeGreaterThan(0);
    expect(body.error.details).toBeNull();
    expect(errors).toHaveLength(1);
    expect(warnings).toHaveLength(0);
    expect((errors[0].obj as Record<string, unknown>).businessProcessId).toBe(
      body.error.businessProcessId,
    );
    expect((errors[0].obj as Record<string, unknown>).err).toBeInstanceOf(
      Error,
    );
  });
});
