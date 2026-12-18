import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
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
    expect(secondResponse.json()).toEqual({
      error: {
        code: "CONFLICT",
        message: "Idempotency key conflict",
        businessProcessId: expect.any(String),
        details: null,
      },
    });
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

  it("handles concurrent duplicate score submissions with the same idempotency key idempotently", async () => {
    const { match, player1 } = await createTestMatch();
    const idempotencyKey = randomUUID();
    const headers = {
      "x-idempotency-key": idempotencyKey,
      "x-user-id": player1.id,
    };
    const payload = {
      sets: [
        { player1: 11, player2: 7 },
        { player1: 11, player2: 9 },
      ],
    };

    const [first, second] = await Promise.all([
      app.inject({
        method: "POST",
        url: `/matches/${match.id}/score`,
        headers,
        payload,
      }),
      app.inject({
        method: "POST",
        url: `/matches/${match.id}/score`,
        headers,
        payload,
      }),
    ]);

    expect([first.statusCode, second.statusCode]).toEqual([200, 200]);

    const messages = [first.json().message, second.json().message].sort();
    expect(messages).toEqual(["Request already processed", "Score saved"]);

    const savedSets = await prisma.matchSet.findMany({
      where: { matchId: match.id },
    });
    expect(savedSets).toHaveLength(2);

    const idempotencyKeys = await prisma.idempotencyKey.findMany({
      where: { matchId: match.id },
    });
    expect(idempotencyKeys).toHaveLength(1);
  });

  it("returns idempotency key conflict for concurrent submissions with the same key and different payloads", async () => {
    const { match, player1 } = await createTestMatch();
    const idempotencyKey = randomUUID();
    const headers = {
      "x-idempotency-key": idempotencyKey,
      "x-user-id": player1.id,
    };

    const responses = await Promise.all([
      app.inject({
        method: "POST",
        url: `/matches/${match.id}/score`,
        headers,
        payload: {
          sets: [
            { player1: 11, player2: 7 },
            { player1: 11, player2: 9 },
          ],
        },
      }),
      app.inject({
        method: "POST",
        url: `/matches/${match.id}/score`,
        headers,
        payload: {
          sets: [
            { player1: 11, player2: 5 },
            { player1: 11, player2: 6 },
          ],
        },
      }),
    ]);

    const statuses = responses.map((r) => r.statusCode).sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const conflictResponse = responses.find((r) => r.statusCode === 409);
    expect(conflictResponse?.json()).toEqual({
      error: {
        code: "CONFLICT",
        message: "Idempotency key conflict",
        businessProcessId: expect.any(String),
        details: null,
      },
    });
  });

  it("rejects concurrent score submission with a different idempotency key once match is claimed", async () => {
    const { match, player1, player2 } = await createTestMatch();

    const responses = await Promise.all([
      app.inject({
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
      }),
      app.inject({
        method: "POST",
        url: `/matches/${match.id}/score`,
        headers: {
          "x-idempotency-key": randomUUID(),
          "x-user-id": player2.id,
        },
        payload: {
          sets: [
            { player1: 7, player2: 11 },
            { player1: 9, player2: 11 },
          ],
        },
      }),
    ]);

    const statuses = responses.map((r) => r.statusCode).sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const conflictResponse = responses.find((r) => r.statusCode === 409);
    expect(conflictResponse?.json()).toEqual({
      error: {
        code: "CONFLICT",
        message: "Match is no longer pending",
        businessProcessId: expect.any(String),
        details: null,
      },
    });

    const savedSets = await prisma.matchSet.findMany({
      where: { matchId: match.id },
    });
    expect(savedSets).toHaveLength(2);
  });

  it("creates exactly one final and keeps tournament in_progress when both semifinals finish concurrently", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const suffix = `${attempt}-${randomUUID()}`;
      const players = await Promise.all(
        [1, 2, 3, 4].map((index) =>
          prisma.user.create({
            data: {
              email: `semi-race-p${index}-${suffix}@example.com`,
              name: `Semi Race Player ${index}`,
            },
          }),
        ),
      );
      for (const player of players) {
        createdUserIds.push(player.id);
      }

      const tournament = await prisma.tournament.create({
        data: {
          title: `Concurrent Semis Cup ${suffix}`,
          maxPlayers: 4,
          currentPlayers: 4,
          status: "in_progress",
        },
      });
      createdTournamentIds.push(tournament.id);

      const semi1 = await prisma.match.create({
        data: {
          tournamentId: tournament.id,
          player1Id: players[0].id,
          player2Id: players[1].id,
          status: "pending",
          round: 1,
          bracketPosition: 0,
        },
      });
      const semi2 = await prisma.match.create({
        data: {
          tournamentId: tournament.id,
          player1Id: players[2].id,
          player2Id: players[3].id,
          status: "pending",
          round: 1,
          bracketPosition: 1,
        },
      });

      const [res1, res2] = await Promise.all([
        app.inject({
          method: "POST",
          url: `/matches/${semi1.id}/score`,
          headers: {
            "x-idempotency-key": randomUUID(),
            "x-user-id": players[0].id,
          },
          payload: {
            sets: [
              { player1: 11, player2: 7 },
              { player1: 11, player2: 8 },
            ],
          },
        }),
        app.inject({
          method: "POST",
          url: `/matches/${semi2.id}/score`,
          headers: {
            "x-idempotency-key": randomUUID(),
            "x-user-id": players[2].id,
          },
          payload: {
            sets: [
              { player1: 11, player2: 6 },
              { player1: 11, player2: 9 },
            ],
          },
        }),
      ]);

      expect(res1.statusCode).toBe(200);
      expect(res2.statusCode).toBe(200);

      const finals = await prisma.match.findMany({
        where: {
          tournamentId: tournament.id,
          round: 2,
          bracketPosition: 0,
        },
      });
      expect(finals).toHaveLength(1);
      expect(finals[0]?.player1Id).toBe(players[0].id);
      expect(finals[0]?.player2Id).toBe(players[2].id);
      expect(finals[0]?.status).toBe("pending");

      const updatedTournament = await prisma.tournament.findUnique({
        where: { id: tournament.id },
      });
      expect(updatedTournament?.status).toBe("in_progress");
    }
  });

  it("enforces unique bracket slot at database level to prevent duplicate finals", async () => {
    const { match, player1, player2, tournament } = await createTestMatch();

    await prisma.match.update({
      where: { id: match.id },
      data: { round: 2, bracketPosition: 0 },
    });

    await expect(
      prisma.match.create({
        data: {
          tournamentId: tournament.id,
          player1Id: player1.id,
          player2Id: player2.id,
          status: "pending",
          round: 2,
          bracketPosition: 0,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("rejects incomplete match scores without completing or advancing the bracket", async () => {
    const first = await createTestMatch();
    const suffix = randomUUID();
    const p3 = await prisma.user.create({
      data: { email: `incomplete-p3-${suffix}@example.com` },
    });
    const p4 = await prisma.user.create({
      data: { email: `incomplete-p4-${suffix}@example.com` },
    });
    createdUserIds.push(p3.id, p4.id);

    await prisma.tournament.update({
      where: { id: first.tournament.id },
      data: { status: "in_progress", maxPlayers: 4, currentPlayers: 4 },
    });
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

    const firstRes = await app.inject({
      method: "POST",
      url: `/matches/${first.match.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": first.player1.id,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 8 },
        ],
      },
    });
    expect(firstRes.statusCode).toBe(200);

    const oneSetRes = await app.inject({
      method: "POST",
      url: `/matches/${second.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": p3.id,
      },
      payload: {
        sets: [{ player1: 11, player2: 7 }],
      },
    });
    expect(oneSetRes.statusCode).toBe(400);

    const tiedRes = await app.inject({
      method: "POST",
      url: `/matches/${second.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": p3.id,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 7, player2: 11 },
        ],
      },
    });
    expect(tiedRes.statusCode).toBe(400);

    const unchangedSecond = await prisma.match.findUnique({
      where: { id: second.id },
      include: { sets: true },
    });
    expect(unchangedSecond?.status).toBe("pending");
    expect(unchangedSecond?.sets).toHaveLength(0);

    const finals = await prisma.match.findMany({
      where: { tournamentId: first.tournament.id, round: 2 },
    });
    expect(finals).toHaveLength(0);
  });

  it("rejects overplayed best-of-three scores with extra sets and persists exact 2:1 set totals", async () => {
    const { match, player1 } = await createTestMatch();

    const overplayedRes = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": player1.id,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 8 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(overplayedRes.statusCode).toBe(400);

    const pendingMatch = await prisma.match.findUnique({
      where: { id: match.id },
      include: { sets: true },
    });
    expect(pendingMatch?.status).toBe("pending");
    expect(pendingMatch?.sets).toHaveLength(0);

    const validTwoToOneRes = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": player1.id,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 7, player2: 11 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(validTwoToOneRes.statusCode).toBe(200);

    const body = validTwoToOneRes.json();
    expect(body.match.scorePlayer1).toBe(2);
    expect(body.match.scorePlayer2).toBe(1);
    expect(body.match.sets).toHaveLength(3);
  });

  it("GET /tournaments/:id/matches returns 404 for missing tournament and ordered sets for existing tournament", async () => {
    const missingRes = await app.inject({
      method: "GET",
      url: `/tournaments/${randomUUID()}/matches`,
      headers: {
        "x-business-process-id": "bp-int-missing-tournament",
      },
    });

    expect(missingRes.statusCode).toBe(404);
    expect(missingRes.json()).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Tournament not found",
        businessProcessId: "bp-int-missing-tournament",
        details: null,
      },
    });

    const { match, player1, tournament } = await createTestMatch();

    const scoreRes = await app.inject({
      method: "POST",
      url: `/matches/${match.id}/score`,
      headers: {
        "x-idempotency-key": randomUUID(),
        "x-user-id": player1.id,
      },
      payload: {
        sets: [
          { player1: 11, player2: 6 },
          { player1: 8, player2: 11 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(scoreRes.statusCode).toBe(200);

    const listRes = await app.inject({
      method: "GET",
      url: `/tournaments/${tournament.id}/matches`,
    });

    expect(listRes.statusCode).toBe(200);
    const matches = listRes.json() as Array<{
      id: string;
      sets: Array<{ setNumber: number }>;
    }>;
    expect(matches).toHaveLength(1);
    expect(matches[0]?.id).toBe(match.id);
    expect(matches[0]?.sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);
  });

  it("GET /tournaments/:id/matches executes a constant number of SQL queries (no N+1)", async () => {
    const createTournamentWithMatches = async (matchCount: number) => {
      const suffix = randomUUID();
      const player1 = await prisma.user.create({
        data: {
          email: `nplus1-p1-${suffix}@example.com`,
          name: "N+1 Player 1",
        },
      });
      const player2 = await prisma.user.create({
        data: {
          email: `nplus1-p2-${suffix}@example.com`,
          name: "N+1 Player 2",
        },
      });
      createdUserIds.push(player1.id, player2.id);

      const tournament = await prisma.tournament.create({
        data: {
          title: `N+1 Check ${matchCount} ${suffix}`,
          maxPlayers: 16,
          currentPlayers: 2,
          status: "in_progress",
        },
      });
      createdTournamentIds.push(tournament.id);

      for (let i = 0; i < matchCount; i += 1) {
        const match = await prisma.match.create({
          data: {
            tournamentId: tournament.id,
            player1Id: player1.id,
            player2Id: player2.id,
            status: "completed",
            round: 1,
            bracketPosition: i,
            scorePlayer1: 2,
            scorePlayer2: 0,
          },
        });
        await prisma.matchSet.createMany({
          data: [
            { matchId: match.id, setNumber: 1, player1: 11, player2: 6 },
            { matchId: match.id, setNumber: 2, player1: 11, player2: 8 },
          ],
        });
      }

      return tournament.id;
    };

    const smallTournamentId = await createTournamentWithMatches(2);
    const largeTournamentId = await createTournamentWithMatches(6);

    const trackedPrisma = new PrismaClient({
      log: [{ emit: "event", level: "query" }],
    });
    let sqlQueryCount = 0;
    trackedPrisma.$on("query", () => {
      sqlQueryCount += 1;
    });

    const trackedApp = buildApp({
      storageMode: "prisma",
      prisma: trackedPrisma,
    });
    await trackedApp.ready();

    try {
      sqlQueryCount = 0;
      const smallRes = await trackedApp.inject({
        method: "GET",
        url: `/tournaments/${smallTournamentId}/matches`,
      });
      expect(smallRes.statusCode).toBe(200);
      expect(smallRes.json()).toHaveLength(2);
      const queriesForTwoMatches = sqlQueryCount;

      sqlQueryCount = 0;
      const largeRes = await trackedApp.inject({
        method: "GET",
        url: `/tournaments/${largeTournamentId}/matches`,
      });
      expect(largeRes.statusCode).toBe(200);
      expect(largeRes.json()).toHaveLength(6);
      const queriesForSixMatches = sqlQueryCount;

      expect(queriesForTwoMatches).toBeGreaterThan(0);
      expect(queriesForTwoMatches).toBeLessThanOrEqual(4);
      expect(queriesForSixMatches).toBe(queriesForTwoMatches);
    } finally {
      await trackedApp.close();
      await trackedPrisma.$disconnect();
    }
  });
});
