import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user1 = await prisma.user.upsert({
    where: { id: "user-1" },
    update: {},
    create: {
      id: "user-1",
      email: "player1@example.test",
      name: "Test Player 1",
    },
  });

  const user2 = await prisma.user.upsert({
    where: { id: "user-2" },
    update: {},
    create: {
      id: "user-2",
      email: "player2@example.test",
      name: "Test Player 2",
    },
  });

  await prisma.tournament.upsert({
    where: { id: "tournament-1" },
    update: {},
    create: {
      id: "tournament-1",
      title: "Test Tournament",
      maxPlayers: 16,
    },
  });

  await prisma.match.upsert({
    where: { id: "match-1" },
    update: {},
    create: {
      id: "match-1",
      tournamentId: "tournament-1",
      player1Id: user1.id,
      player2Id: user2.id,
      status: "pending",
    },
  });

  console.log("Test data seeded successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
