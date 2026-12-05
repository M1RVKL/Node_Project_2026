import Fastify from "fastify";
import { registerContextHook } from "./shared/contextHook.js";
import { logger } from "./shared/logger.js";

const app = Fastify({ logger: false });
registerContextHook(app);

app.get("/health", async () => {
  logger.info("Health check requested");
  return { status: "ok" };
});

const port = Number(process.env.PORT ?? 3000);

app.listen({ port, host: "0.0.0.0" }).then(() => {
  logger.info({ port }, "Server started");
});
