
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { Prisma } from "@prisma/client";
import { checkDatabaseConnection, disconnectDatabase } from "./db.js";
import { requestContext } from "./request-context.js";
import matchRoutes from "./match/routes.js";

async function main(): Promise<void> {
  await checkDatabaseConnection();

  const app = Fastify({
    logger: true,
    genReqId: (request) => {
      const id = request.headers["x-business-process-id"];

      return typeof id === "string" && id.trim()
        ? id
        : randomUUID();
    },
  });

app.addHook("onRequest", async (request) => {
  requestContext.enterWith({
    businessProcessId: request.id,
  });

  request.log.info(
    { businessProcessId: request.id },
    "Request received",
  );
});

  app.setErrorHandler((error, request, reply) => {
    request.log.error(
      { err: error, businessProcessId: request.id },
      "Request failed",
    );

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return reply.code(409).send({ error: "Resource already exists" });
      }

      if (error.code === "P2003") {
        return reply.code(400).send({ error: "Related resource not found" });
      }

      if (error.code === "P2025") {
        return reply.code(404).send({ error: "Resource not found" });
      }
    }

    return reply.code(500).send({
      error: "Internal server error",
      businessProcessId: request.id,
    });
  });

  await app.register(matchRoutes);

  app.addHook("onClose", async () => {
  await disconnectDatabase();
});

  await app.listen({ port: 3000, host: "0.0.0.0" });

  app.log.info(
    { businessProcessId: "startup" },
    "Application started on port 3000",
  );
}

main().catch((error: unknown) => {
  console.error("Application startup failed:", error);
  process.exitCode = 1;
});
