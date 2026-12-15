import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db.js";

describe("Match routes integration", () => {
  let app: FastifyInstance;

  const createdTournamentIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    app = buildApp({ storageMode: "prisma", prisma });
    await app.ready();
  });

  afterAll(async () => {
    if (createdTournamentIds.length > 0) {
      const testMatches = await prisma.match.findMany({
        where: { tournamentId: { in: createdTournamentIds } },
        select: { id: true },
      });
      const testMatchIds = testMatches.map(({ id }) => id);

      if (testMatchIds.length > 0) {
        await prisma.idempotencyKey.deleteMany({
          where: { matchId: { in: testMatchIds } },
        });

        await prisma.matchDispute.deleteMany({
          where: { matchId: { in: testMatchIds } },
        });

        await prisma.matchSet.deleteMany({
          where: { matchId: { in: testMatchIds } },
        });
      }

      await prisma.match.deleteMany({
        where: { tournamentId: { in: createdTournamentIds } },
      });

      await prisma.registration.deleteMany({
        where: { tournamentId: { in: createdTournamentIds } },
      });

      await prisma.tournament.deleteMany({
        where: { id: { in: createdTournamentIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await app.close();
  });

  async function createTestMatch() {
    const suffix = randomUUID();

    const player1 = await prisma.user.create({
      data: {
        email: `match-p1-${suffix}@example.com`,
        name: "Match Player 1",
      },
    });
    createdUserIds.push(player1.id);

    const player2 = await prisma.user.create({
      data: {
        email: `match-p2-${suffix}@example.com`,
        name: "Match Player 2",
      },
    });
    createdUserIds.push(player2.id);

    const tournament = await prisma.tournament.create({
      data: {
        title: `Match Test Tournament ${suffix}`,
        maxPlayers: 2,
        currentPlayers: 2,
      },
    });
    createdTournamentIds.push(tournament.id);

    const match = await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        player1Id: player1.id,
        player2Id: player2.id,
        status: "pending",
      },
    });
    return { match, player1, player2, tournament };
  }

  it("saves match score to PostgreSQL", async () => {
    const { match, player1 } = await createTestMatch();

    const response = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": player1.id,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      },
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(body.message).toBe("Score saved");
    expect(body.match.status).toBe("completed");
    expect(body.match.scorePlayer1).toBe(2);
    expect(body.match.scorePlayer2).toBe(0);
    expect(body.match.sets).toHaveLength(2);

    const savedSets = await prisma.matchSet.findMany({
      where: { matchId: match.id },
      orderBy: { setNumber: "asc" },
    });

    expect(savedSets).toHaveLength(2);
    expect(savedSets[0].player1).toBe(11);
    expect(savedSets[0].player2).toBe(7);
    expect(savedSets[1].player1).toBe(11);
    expect(savedSets[1].player2).toBe(9);
  });
  it("does not save the same score twice with the same idempotency key", async () => {
    const { match, player1 } = await createTestMatch();
    const idempotencyKey = randomUUID();

    const payload = {
      sets: [
        { player1: 11, player2: 7 },
        { player1: 11, player2: 9 },
      ],
    };

    const headers = {
      "x-idempotency-key": idempotencyKey,
      "x-user-id": player1.id,
    };

    await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers,
      payload,
    });

    const secondResponse = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers,
      payload,
    });

    expect(secondResponse.statusCode).toBe(200);
    expect(secondResponse.json().message).toBe("Request already processed");

    const savedSets = await prisma.matchSet.findMany({
      where: { matchId: match.id },
    });

    expect(savedSets).toHaveLength(2);
  });
  it("returns conflict when the same idempotency key is used with a different score", async () => {
    const { match, player1 } = await createTestMatch();
    const idempotencyKey = randomUUID();

    const headers = {
      "x-idempotency-key": idempotencyKey,
      "x-user-id": player1.id,
    };

    await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers,
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      },
    });

    const secondResponse = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers,
      payload: {
        sets: [
          { player1: 11, player2: 9 },
          { player1: 11, player2: 8 },
        ],
      },
    });

    expect(secondResponse.statusCode).toBe(409);
    expect(secondResponse.json().error).toBe("Idempotency key conflict");
  });
  it("registers a dispute for a match", async () => {
    const { match } = await createTestMatch();

    const response = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/dispute`,
      payload: {
        reason: "The players disagree about the final score",
      },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json().message).toBe("Dispute registered");

    const updatedMatch = await prisma.match.findUnique({
      where: { id: match.id },
    });

    expect(updatedMatch?.status).toBe("disputed");

    const dispute = await prisma.matchDispute.findFirst({
      where: { matchId: match.id },
    });

    expect(dispute?.reason).toBe("The players disagree about the final score");
  });

  it("advances winners and completes the tournament after the final", async () => {
    const first = await createTestMatch();
    const suffix = randomUUID();
    const p3 = await prisma.user.create({
      data: { email: `match-p3-${suffix}@example.com` },
    });
    const p4 = await prisma.user.create({
      data: { email: `match-p4-${suffix}@example.com` },
    });
    createdUserIds.push(p3.id, p4.id);

    await prisma.match.update({
      where: { id: first.match.id },
      data: { round: 1, bracketPosition: 0 },
    });
    const second = await prisma.match.create({
      data: {
        tournamentId: first.tournament.id,
        player1Id: p3.id,
        player2Id: p4.id,
        status: "pending",
        round: 1,
        bracketPosition: 1,
      },
    });
    const submit = (matchId: string, playerId: string) =>
      app.inject({
        method: "POST",
        url: `/matches/${matchId}/score`,
        headers: { "x-idempotency-key": randomUUID(), "x-user-id": playerId },
        payload: {
          sets: [
            { player1: 11, player2: 7 },
            { player1: 11, player2: 9 },
          ],
        },
      });

    expect((await submit(first.match.id, first.player1.id)).statusCode).toBe(
      200,
    );
    expect((await submit(second.id, p3.id)).statusCode).toBe(200);
    const final = await prisma.match.findFirst({
      where: {
        tournamentId: first.tournament.id,
        round: 2,
        bracketPosition: 0,
      },
    });
    expect(final).not.toBeNull();
    expect(final?.player1Id).toBe(first.player1.id);
    expect(final?.player2Id).toBe(p3.id);

    expect((await submit(final!.id, first.player1.id)).statusCode).toBe(200);
    const tournament = await prisma.tournament.findUnique({
      where: { id: first.tournament.id },
    });
    expect(tournament?.status).toBe("completed");
  });
});
