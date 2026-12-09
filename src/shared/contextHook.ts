import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { requestContext } from "./context.js";
import { logger } from "./logger.js";

export function registerContextHook(app: FastifyInstance): void {
  app.addHook("onRequest", (request, reply, done) => {
    const headerId = request.headers["x-request-id"];
    const businessProcessId =
      typeof headerId === "string" && headerId.trim() !== ""
        ? headerId
        : randomUUID();

    const headerUser = request.headers["x-user-id"];
    const userId = typeof headerUser === "string" ? headerUser : undefined;

    reply.header("x-request-id", businessProcessId);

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
