
import { PrismaClient } from "@prisma/client";
import { getBusinessProcessId } from "./request-context.js";

const basePrisma = new PrismaClient();

export const prisma = basePrisma.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const startedAt = Date.now();
        const businessProcessId = getBusinessProcessId();

        try {
          const result = await query(args);

          console.log(
            JSON.stringify({
              level: "info",
              businessProcessId,
              type: "db-query",
              model,
              operation,
              duration: Date.now() - startedAt,
            }),
          );

          return result;
        } catch (error) {
          console.error(
            JSON.stringify({
              level: "error",
              businessProcessId,
              type: "db-error",
              model,
              operation,
              message:
                error instanceof Error ? error.message : "Unknown error",
            }),
          );

          throw error;
        }
      },
    },
  },
});

export async function disconnectDatabase(): Promise<void> {
  await basePrisma.$disconnect();
}

export async function checkDatabaseConnection(): Promise<void> {
  try {
    await basePrisma.$queryRaw`SELECT now()`;

    console.log(
      JSON.stringify({
        level: "info",
        businessProcessId: "startup",
        message: "Database connection established",
      }),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        businessProcessId: "startup",
        message: "Database connection failed",
      }),
    );

    await basePrisma.$disconnect();
    throw error;
  }
}
