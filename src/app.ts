import { randomUUID } from "node:crypto";
import {
  InMemoryTournamentRepository,
  type TournamentRepository,
  TournamentService,
} from "@node-project/registration";
import type { PrismaClient } from "@prisma/client";
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";
import { registerBracketRoutes } from "./bracket/bracket.routes.js";
import { BracketService } from "./bracket/bracket.service.js";
import type { IBracketRepository } from "./bracket/bracket.types.js";
import { InMemoryBracketRepository } from "./bracket/inMemoryBracket.repository.js";
import { PrismaBracketRepository } from "./bracket/prismaBracket.repository.js";
import { type DbClient, prisma as defaultPrisma } from "./db.js";
import { InMemoryMatchRepository } from "./match/inMemoryMatch.repository.js";
import { MatchService } from "./match/match.service.js";
import type { IMatchRepository } from "./match/match.types.js";
import { registerMatchRoutes } from "./match/routes.js";
import { PostgresTournamentRepository } from "./registration/postgres.repository.js";
import { registerTournamentRoutes } from "./registration/routes.js";
import { requestContext } from "./shared/context.js";
import { registerContextHook } from "./shared/contextHook.js";
import { registerGlobalErrorHandler } from "./shared/http/globalErrorHandler.js";
import {
  createSeededInMemoryStore,
  type InMemoryStore,
} from "./shared/inMemoryStore.js";
import { logger } from "./shared/logger.js";
import { InMemoryUserRepository } from "./users/inMemoryUser.repository.js";
import { PrismaUserRepository } from "./users/prismaUser.repository.js";
import { registerUserRoutes } from "./users/user.routes.js";
import { UserService } from "./users/user.service.js";
import type { IUserRepository } from "./users/user.types.js";

export type StorageMode = "memory" | "prisma";

export interface BuildAppOptions {
  storageMode?: StorageMode;
  store?: InMemoryStore;
  prisma?: DbClient | PrismaClient;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const storageMode: StorageMode = options.storageMode ?? "memory";

  let userRepository: IUserRepository;
  let bracketRepository: IBracketRepository;
  let matchRepository: IMatchRepository;
  let tournamentRepository: TournamentRepository;
  const prismaClient = options.prisma ?? defaultPrisma;

  if (storageMode === "memory") {
    const store = options.store ?? createSeededInMemoryStore();
    userRepository = new InMemoryUserRepository(store);
    bracketRepository = new InMemoryBracketRepository(store);
    matchRepository = new InMemoryMatchRepository(store);
    tournamentRepository = new InMemoryTournamentRepository();
  } else {
    userRepository = new PrismaUserRepository(prismaClient as PrismaClient);
    bracketRepository = new PrismaBracketRepository(
      prismaClient as PrismaClient,
    );
    matchRepository = {
      findMatchDetailsById: async () => {
        throw new Error("PrismaMatchRepository is not wired yet");
      },
      findMatchesByTournamentId: async () => {
        throw new Error("PrismaMatchRepository is not wired yet");
      },
      runInTransaction: async () => {
        throw new Error("PrismaMatchRepository is not wired yet");
      },
    };
    tournamentRepository = new PostgresTournamentRepository(
      prismaClient as DbClient,
    );
  }

  const userService = new UserService(userRepository);
  const bracketService = new BracketService(bracketRepository);
  const matchService = new MatchService(matchRepository);
  const tournamentService = new TournamentService({
    repository: tournamentRepository,
    logger: {
      info: (bindings, message) => logger.info(bindings, message),
    },
    userContext: {
      getCurrentUserId: () => requestContext.getStore()?.userId,
    },
  });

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

  registerContextHook(app);
  registerGlobalErrorHandler(app);

  app.get("/health", async () => {
    logger.info("Health check requested");
    return { status: "ok" };
  });

  app.get("/version", async () => ({
    sha: process.env.GIT_SHA?.slice(0, 7) || "dev",
  }));

  registerUserRoutes(app, userService);
  registerBracketRoutes(app, bracketService);
  registerTournamentRoutes(app, tournamentService);
  registerMatchRoutes(app, matchService);

  return app;
}
