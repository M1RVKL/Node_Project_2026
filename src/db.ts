import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { logger } from "./shared/logger.js";

if (
  process.env.NODE_ENV !== "test" &&
  !process.env.DATABASE_URL &&
  existsSync(".env")
) {
  process.loadEnvFile(".env");
}

const basePrisma = new PrismaClient();

export const prisma = basePrisma.$extends({
  name: "queryLogger",
  query: {
    async $allOperations({ model, operation, args, query }) {
      const start = performance.now();
      try {
        const result = await query(args);
        logger.info(
          {
            dbModel: model ?? "raw",
            dbOperation: operation,
            durationMs: Number((performance.now() - start).toFixed(2)),
          },
          "DB query executed",
        );
        return result;
      } catch (error) {
        logger.warn(
          {
            dbModel: model ?? "raw",
            dbOperation: operation,
            durationMs: Number((performance.now() - start).toFixed(2)),
          },
          "DB query failed",
        );
        throw error;
      }
    },
  },
}) as unknown as PrismaClient;

export type DbClient = typeof prisma;

export async function disconnectDatabase(): Promise<void> {
  await basePrisma.$disconnect();
}

export async function checkDatabaseConnection(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT now()`;
    logger.info("Database connection established");
  } catch (error) {
    logger.error({ err: error }, "Database connection failed");
    await prisma.$disconnect();
    throw error;
  }
}
