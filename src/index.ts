import { buildApp, type StorageMode } from "./app.js";
import { checkDatabaseConnection, prisma } from "./db.js";
import { logger } from "./shared/logger.js";

async function main(): Promise<void> {
  const rawStorageMode = process.env.STORAGE_MODE;
  const storageMode: StorageMode =
    rawStorageMode === "prisma" || rawStorageMode === "postgres"
      ? "prisma"
      : "memory";

  if (storageMode === "prisma") {
    await checkDatabaseConnection();
  }

  const app = buildApp({
    storageMode,
    ...(storageMode === "prisma" ? { prisma } : {}),
  });

  if (storageMode === "prisma") {
    app.addHook("onClose", async () => {
      await prisma.$disconnect();
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen({ port, host: "0.0.0.0" });
  logger.info({ port, storageMode }, "Server started");

  let isClosing = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (isClosing) return;
    isClosing = true;
    logger.info({ signal }, "Server shutdown requested");
    try {
      await app.close();
    } catch (error) {
      logger.error({ err: error, signal }, "Server shutdown failed");
      process.exitCode = 1;
    }
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "Application startup failed");
  process.exitCode = 1;
});
