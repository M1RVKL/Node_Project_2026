import { describe, it } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { NotFoundError } from "../errors/AppError.js";
import { registerGlobalErrorHandler } from "./globalErrorHandler.js";

describe("registerGlobalErrorHandler", () => {
  it("returns operational error payload with x-business-process-id and logs warn", async () => {
    const app = Fastify({ logger: false });
    const warnings: Array<{ obj: unknown; msg?: string }> = [];
    const errors: Array<{ obj: unknown; msg?: string }> = [];

    app.log.warn = ((obj: unknown, msg?: string) => {
      warnings.push({ obj, msg });
    }) as typeof app.log.warn;
    app.log.error = ((obj: unknown, msg?: string) => {
      errors.push({ obj, msg });
    }) as typeof app.log.error;

    registerGlobalErrorHandler(app);
    app.get("/not-found", async () => {
      throw new NotFoundError("Tournament not found", { tournamentId: "t-42" });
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
        message: "Tournament not found",
        businessProcessId: "bp-123",
        details: { tournamentId: "t-42" },
      },
    });
    assert.equal(warnings.length, 1);
    assert.equal(errors.length, 0);
    assert.equal(
      (warnings[0].obj as Record<string, unknown>).businessProcessId,
      "bp-123",
    );
    assert.ok(
      (warnings[0].obj as Record<string, unknown>).err instanceof NotFoundError,
    );
  });

  it("falls back to request.id and logs error for 500 responses", async () => {
    const app = Fastify({ logger: false });
    const warnings: Array<{ obj: unknown; msg?: string }> = [];
    const errors: Array<{ obj: unknown; msg?: string }> = [];

    app.log.warn = ((obj: unknown, msg?: string) => {
      warnings.push({ obj, msg });
    }) as typeof app.log.warn;
    app.log.error = ((obj: unknown, msg?: string) => {
      errors.push({ obj, msg });
    }) as typeof app.log.error;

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
