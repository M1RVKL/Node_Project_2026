import type { FastifyInstance, FastifyRequest } from "fastify";
import { mapToAppError } from "../errors/errorMapper.js";

function resolveBusinessProcessId(request: FastifyRequest): string {
  const headerValue = request.headers["x-business-process-id"];
  if (typeof headerValue === "string" && headerValue.trim().length > 0) {
    return headerValue;
  }

  return request.id;
}

/**
 * Registers the global Fastify error handler that normalizes errors,
 * logs them with businessProcessId correlation, and returns a uniform JSON body.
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
      app.log.error(logContext, appError.message);
    } else {
      app.log.warn(logContext, appError.message);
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
