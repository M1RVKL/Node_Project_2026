import Fastify, { type FastifyInstance } from "fastify";
import { registerBracketRoutes } from "./bracket/bracket.routes.js";
import { BracketService } from "./bracket/bracket.service.js";
import type { IBracketRepository } from "./bracket/bracket.types.js";
import { InMemoryBracketRepository } from "./bracket/inMemoryBracket.repository.js";
import { registerContextHook } from "./shared/contextHook.js";
import { registerGlobalErrorHandler } from "./shared/http/globalErrorHandler.js";
import {
  createSeededInMemoryStore,
  type InMemoryStore,
} from "./shared/inMemoryStore.js";
import { logger } from "./shared/logger.js";
import { InMemoryUserRepository } from "./users/inMemoryUser.repository.js";
import { registerUserRoutes } from "./users/user.routes.js";
import { UserService } from "./users/user.service.js";
import type { IUserRepository } from "./users/user.types.js";

export type StorageMode = "memory" | "prisma";

export interface BuildAppOptions {
  storageMode?: StorageMode;
  store?: InMemoryStore;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const storageMode: StorageMode = options.storageMode ?? "memory";

  let userRepository: IUserRepository;
  let bracketRepository: IBracketRepository;

  if (storageMode === "memory") {
    const store = options.store ?? createSeededInMemoryStore();
    userRepository = new InMemoryUserRepository(store);
    bracketRepository = new InMemoryBracketRepository(store);
  } else {
    throw new Error("Prisma storage mode is not implemented yet");
  }

  const userService = new UserService(userRepository);
  const bracketService = new BracketService(bracketRepository);

  const app = Fastify({ logger: false });
  registerContextHook(app);
  registerGlobalErrorHandler(app);

  app.get("/health", async () => {
    logger.info("Health check requested");
    return { status: "ok" };
  });

  registerUserRoutes(app, userService);
  registerBracketRoutes(app, bracketService);

  return app;
}
