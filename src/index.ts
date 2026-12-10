import { checkDatabaseConnection, prisma } from "./db";

async function main(): Promise<void> {
  await checkDatabaseConnection();
  console.log("Application started");
}

main()
  .catch((error: unknown) => {
    console.error("Application startup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });