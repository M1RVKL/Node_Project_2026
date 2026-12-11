import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { requestContext } from "./context.js";
import { logger } from "./logger.js";

export function registerContextHook(app: FastifyInstance): void {
  app.addHook("onRequest", (request, reply, done) => {
    const headerRequestId = request.headers["x-request-id"];
    const headerBusinessProcessId = request.headers["x-business-process-id"];

    const businessProcessId =
      (typeof headerRequestId === "string" && headerRequestId.trim().length > 0
        ? headerRequestId.trim()
        : undefined) ??
      (typeof headerBusinessProcessId === "string" &&
      headerBusinessProcessId.trim().length > 0
        ? headerBusinessProcessId.trim()
        : undefined) ??
      (typeof request.id === "string" && request.id.trim().length > 0
        ? request.id
        : randomUUID());

    const headerUser = request.headers["x-user-id"];
    const userId =
      typeof headerUser === "string" && headerUser.trim() !== ""
        ? headerUser
        : undefined;

    reply.header("x-request-id", businessProcessId);
    reply.header("x-business-process-id", businessProcessId);

    requestContext.run({ businessProcessId, userId }, () => {
      done();
    });
  });

  app.addHook("onResponse", (request, reply, done) => {
    logger.info(
      {
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        durationMs: Math.round(reply.elapsedTime),
      },
      "HTTP request completed",
    );
    done();
  });
}
