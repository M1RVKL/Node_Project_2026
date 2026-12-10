import { buildApp, type StorageMode } from "./app.js";
import { checkDatabaseConnection, prisma } from "./db.js";
import { logger } from "./shared/logger.js";

async function main(): Promise<void> {
  const storageMode: StorageMode =
    process.env.STORAGE_MODE === "prisma" ? "prisma" : "memory";

  if (storageMode !== "memory") {
    await checkDatabaseConnection();
  }

  const app = buildApp({ storageMode });

  if (storageMode !== "memory") {
    app.addHook("onClose", async () => {
      await prisma.$disconnect();
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen({ port, host: "0.0.0.0" });
  logger.info({ port, storageMode }, "Server started");
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "Application startup failed");
  process.exitCode = 1;
});
