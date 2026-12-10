import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export async function checkDatabaseConnection(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT now()`;
    console.log("Database connection established");
  } catch (error) {
    console.error("Database connection failed:", error);
    await prisma.$disconnect();
    throw error;
  }
}
