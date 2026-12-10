import Fastify from "fastify";
import { checkDatabaseConnection, prisma } from "./db.js";
import { registerContextHook } from "./shared/contextHook.js";
import { logger } from "./shared/logger.js";

const app = Fastify({ logger: false });
registerContextHook(app);

app.get("/health", async () => {
  logger.info("Health check requested");
  return { status: "ok" };
});

app.addHook("onClose", async () => {
  await prisma.$disconnect();
});

async function main(): Promise<void> {
  await checkDatabaseConnection();

  const port = Number(process.env.PORT ?? 3000);
  await app.listen({ port, host: "0.0.0.0" });
  logger.info({ port }, "Server started");
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "Application startup failed");
  process.exitCode = 1;
});
