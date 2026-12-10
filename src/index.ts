import { randomUUID } from "node:crypto";
import Fastify, { type FastifyBaseLogger } from "fastify";
import { checkDatabaseConnection, prisma } from "./db.js";
import { InMemoryTournamentRepository } from "./registration/inMemory.repository.js";
import { PostgresTournamentRepository } from "./registration/postgres.repository.js";
import { registerTournamentRoutes } from "./registration/routes.js";
import { TournamentService } from "./registration/service.js";
import { registerContextHook } from "./shared/contextHook.js";
import { registerGlobalErrorHandler } from "./shared/http/globalErrorHandler.js";
import { logger } from "./shared/logger.js";

const app = Fastify({
  loggerInstance: logger as FastifyBaseLogger,
  disableRequestLogging: true,
  genReqId: (req) => {
    const headerId =
      req.headers["x-business-process-id"] ?? req.headers["x-request-id"];
    return typeof headerId === "string" && headerId.trim().length > 0
      ? headerId
      : randomUUID();
  },
});

// 1. Інфраструктура: контекст і глобальний обробник помилок
registerContextHook(app);
registerGlobalErrorHandler(app);

// 2. Composition Root (вибір сховища без змін у сервісі чи роутах)
const storageMode = process.env.STORAGE_MODE ?? "postgres";
const tournamentRepository =
  storageMode === "memory"
    ? new InMemoryTournamentRepository()
    : new PostgresTournamentRepository(prisma);
const tournamentService = new TournamentService(tournamentRepository);

// 3. Роути
app.get("/health", async () => {
  logger.info("Health check requested");
  return { status: "ok" };
});

registerTournamentRoutes(app, tournamentService);

app.addHook("onClose", async () => {
  if (storageMode !== "memory") {
    await prisma.$disconnect();
  }
});

async function main(): Promise<void> {
  if (storageMode !== "memory") {
    await checkDatabaseConnection();
  } else {
    logger.info("Running in static in-memory mode (DB check skipped)");
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen({ port, host: "0.0.0.0" });
  logger.info({ port, storageMode }, "Server started");
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "Application startup failed");
  process.exitCode = 1;
});
