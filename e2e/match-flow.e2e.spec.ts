import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

test("plays a tournament through the final match", async ({ request }) => {
  const prisma = new PrismaClient();
  const suffix = randomUUID();
  const users: { id: string; email: string }[] = [];
  let tournamentId: string | undefined;
  try {
    for (let index = 0; index < 4; index += 1) {
      const email = `match-flow-${index}-${suffix}@example.com`;
      const response = await request.post("/users", {
        data: { email, name: `Match Flow ${index}` },
      });
      expect(response.status()).toBe(201);
      users.push(await response.json());
    }

    const tournamentResponse = await request.post("/tournaments", {
      data: { title: `Match Flow ${suffix}`, maxPlayers: 4 },
    });
    expect(tournamentResponse.status()).toBe(201);
    const tournament = await tournamentResponse.json();
    tournamentId = tournament.id;

    for (const user of users) {
      const response = await request.post(
        `/tournaments/${tournamentId}/register`,
        {
          headers: { "x-user-id": user.id },
        },
      );
      expect(response.status()).toBe(201);
    }

    const bracketResponse = await request.post(
      `/tournaments/${tournamentId}/bracket`,
    );
    expect(bracketResponse.status()).toBe(201);
    const bracket = await bracketResponse.json();
    expect(bracket.matches).toHaveLength(2);

    const reportWin = async (match: { id: string; player1Id: string }) => {
      const response = await request.post(`/matches/${match.id}/score`, {
        headers: {
          "x-idempotency-key": randomUUID(),
          "x-user-id": match.player1Id,
        },
        data: {
          sets: [
            { player1: 11, player2: 8 },
            { player1: 11, player2: 9 },
          ],
        },
      });
      expect(response.status()).toBe(200);
      expect((await response.json()).match.status).toBe("completed");
    };

    await reportWin(bracket.matches[0]);
    await reportWin(bracket.matches[1]);
    const final = await prisma.match.findFirst({
      where: { tournamentId, round: 2, bracketPosition: 0 },
    });
    expect(final).not.toBeNull();
    await reportWin(final!);

    const completed = await request.get(`/tournaments/${tournamentId}`);
    expect(completed.status()).toBe(200);
    expect((await completed.json()).status).toBe("completed");
  } finally {
    if (tournamentId) {
      const matches = await prisma.match.findMany({
        where: { tournamentId },
        select: { id: true },
      });
      const matchIds = matches.map(({ id }) => id);

      if (matchIds.length > 0) {
        await prisma.idempotencyKey.deleteMany({
          where: { matchId: { in: matchIds } },
        });
        await prisma.matchDispute.deleteMany({
          where: { matchId: { in: matchIds } },
        });
        await prisma.matchSet.deleteMany({
          where: { matchId: { in: matchIds } },
        });
      }
      await prisma.match.deleteMany({ where: { tournamentId } });
      await prisma.registration.deleteMany({ where: { tournamentId } });
      await prisma.tournament.deleteMany({ where: { id: tournamentId } });
    }
    if (users.length) {
      await prisma.user.deleteMany({
        where: { id: { in: users.map(({ id }) => id) } },
      });
    }
    await prisma.$disconnect();
  }
});
