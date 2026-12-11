import type { FastifyInstance, FastifyRequest } from "fastify";
import { getContext } from "../context.js";
import { mapToAppError } from "../errors/errorMapper.js";
import { logger } from "../logger.js";

function resolveBusinessProcessId(request: FastifyRequest): string {
  const contextId = getContext()?.businessProcessId;
  if (typeof contextId === "string" && contextId.trim().length > 0) {
    return contextId;
  }

  const headerValue = request.headers["x-business-process-id"];
  if (typeof headerValue === "string" && headerValue.trim().length > 0) {
    return headerValue;
  }

  return request.id;
}

/**
 * Registers the global Fastify error handler that normalizes errors,
 * logs them via the shared Pino logger with businessProcessId correlation,
 * and returns a uniform JSON body.
 */
export function registerGlobalErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const appError = mapToAppError(error);
    const businessProcessId = resolveBusinessProcessId(request);
    const logContext = {
      err: error,
      businessProcessId,
      code: appError.code,
      statusCode: appError.statusCode,
    };

    if (appError.statusCode >= 500) {
      logger.error(logContext, appError.message);
    } else {
      logger.warn(logContext, appError.message);
    }

    return reply.status(appError.statusCode).send({
      error: {
        code: appError.code,
        message: appError.message,
        businessProcessId,
        details: appError.details ?? null,
      },
    });
  });
}
