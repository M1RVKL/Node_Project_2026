import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db.js";
import type { UserRecord, UserStats } from "../users/user.types.js";
import type { BracketView, GeneratedBracketResult } from "./bracket.types.js";
import { PrismaBracketRepository } from "./prismaBracket.repository.js";

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    businessProcessId: string;
    details: unknown;
  };
}

describe("Prisma Users & Bracket integration", () => {
  let app: FastifyInstance;
  const createdTournamentIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    app = buildApp({ storageMode: "prisma", prisma });
    await app.ready();
  });

  afterAll(async () => {
    if (createdTournamentIds.length > 0) {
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
    await prisma.$disconnect();
  });

  it("executes full cycle: POST /users -> bracket generation -> GET bracket -> GET stats", async () => {
    const suffix = randomUUID();

    const createUser1Res = await app.inject({
      method: "POST",
      url: "/users",
      payload: {
        email: `player1-${suffix}@example.com`,
        name: "Integration Player 1",
      },
    });
    expect(createUser1Res.statusCode).toBe(201);
    const user1 = createUser1Res.json<UserRecord>();
    createdUserIds.push(user1.id);

    const createUser2Res = await app.inject({
      method: "POST",
      url: "/users",
      payload: {
        email: `player2-${suffix}@example.com`,
        name: "Integration Player 2",
      },
    });
    expect(createUser2Res.statusCode).toBe(201);
    const user2 = createUser2Res.json<UserRecord>();
    createdUserIds.push(user2.id);

    const tournament = await prisma.tournament.create({
      data: {
        title: `Integration Open ${suffix}`,
        maxPlayers: 4,
        currentPlayers: 2,
        status: "pending",
      },
    });
    createdTournamentIds.push(tournament.id);

    await prisma.registration.createMany({
      data: [
        { tournamentId: tournament.id, userId: user1.id },
        { tournamentId: tournament.id, userId: user2.id },
      ],
    });

    const generateRes = await app.inject({
      method: "POST",
      url: `/tournaments/${tournament.id}/bracket`,
    });
    expect(generateRes.statusCode).toBe(201);
    const generated = generateRes.json<GeneratedBracketResult>();
    expect(generated.tournamentId).toBe(tournament.id);
    expect(generated.status).toBe("in_progress");
    expect(generated.matches).toHaveLength(1);
    expect(generated.matches[0].round).toBe(1);
    expect(generated.matches[0].status).toBe("pending");

    const getBracketRes = await app.inject({
      method: "GET",
      url: `/tournaments/${tournament.id}/bracket`,
    });
    expect(getBracketRes.statusCode).toBe(200);
    const bracketView = getBracketRes.json<BracketView>();
    expect(bracketView.tournamentId).toBe(tournament.id);
    expect(bracketView.status).toBe("in_progress");
    expect(bracketView.matches).toHaveLength(1);
    expect(bracketView.matches[0].player1.email).toBe(user1.email);
    expect(bracketView.matches[0].player2.email).toBe(user2.email);

    const statsRes = await app.inject({
      method: "GET",
      url: `/users/${user1.id}/stats`,
    });
    expect(statsRes.statusCode).toBe(200);
    const stats = statsRes.json<UserStats>();
    expect(stats.userId).toBe(user1.id);
    expect(stats.email).toBe(user1.email);
    expect(stats.tournamentsParticipated).toBe(1);
    expect(stats.matchesPlayed).toBe(0);
    expect(stats.wins).toBe(0);
    expect(stats.losses).toBe(0);
    expect(stats.winRate).toBe(0);
  });

  it("rolls back tournament status and all matches if any match insert fails", async () => {
    const suffix = randomUUID();

    const player1 = await prisma.user.create({
      data: {
        email: `rollback-p1-${suffix}@example.com`,
        name: "Rollback Player 1",
      },
    });
    createdUserIds.push(player1.id);

    const player2 = await prisma.user.create({
      data: {
        email: `rollback-p2-${suffix}@example.com`,
        name: "Rollback Player 2",
      },
    });
    createdUserIds.push(player2.id);

    const tournament = await prisma.tournament.create({
      data: {
        title: `Rollback Cup ${suffix}`,
        maxPlayers: 4,
        currentPlayers: 2,
        status: "pending",
      },
    });
    createdTournamentIds.push(tournament.id);

    const bracketRepository = new PrismaBracketRepository(prisma);
    const nonExistentPlayerId = randomUUID();

    await expect(
      bracketRepository.createBracketAndStartTournament(tournament.id, [
        {
          tournamentId: tournament.id,
          player1Id: player1.id,
          player2Id: player2.id,
          round: 1,
          status: "pending",
        },
        {
          tournamentId: tournament.id,
          player1Id: player1.id,
          player2Id: nonExistentPlayerId,
          round: 1,
          status: "pending",
        },
      ]),
    ).rejects.toThrow();

    const persistedMatchesCount = await prisma.match.count({
      where: { tournamentId: tournament.id },
    });
    expect(persistedMatchesCount).toBe(0);

    const reloadedTournament = await prisma.tournament.findUnique({
      where: { id: tournament.id },
    });
    expect(reloadedTournament).not.toBeNull();
    expect(reloadedTournament?.status).toBe("pending");
  });

  it("handles concurrent bracket generation without duplicate matches (one 201, one 409)", async () => {
    const suffix = randomUUID();

    const players = await Promise.all(
      [1, 2, 3, 4].map((index) =>
        prisma.user.create({
          data: {
            email: `race-p${index}-${suffix}@example.com`,
            name: `Race Player ${index}`,
          },
        }),
      ),
    );
    for (const player of players) {
      createdUserIds.push(player.id);
    }

    const tournament = await prisma.tournament.create({
      data: {
        title: `Race Condition Cup ${suffix}`,
        maxPlayers: 4,
        currentPlayers: 4,
        status: "pending",
      },
    });
    createdTournamentIds.push(tournament.id);

    await prisma.registration.createMany({
      data: players.map((player) => ({
        tournamentId: tournament.id,
        userId: player.id,
      })),
    });

    const responses = await Promise.all([
      app.inject({
        method: "POST",
        url: `/tournaments/${tournament.id}/bracket`,
      }),
      app.inject({
        method: "POST",
        url: `/tournaments/${tournament.id}/bracket`,
      }),
    ]);

    const sortedStatusCodes = responses
      .map((response) => response.statusCode)
      .sort((a, b) => a - b);
    expect(sortedStatusCodes).toEqual([201, 409]);

    const createdResponse = responses.find(
      (response) => response.statusCode === 201,
    );
    const conflictResponse = responses.find(
      (response) => response.statusCode === 409,
    );

    expect(createdResponse).toBeDefined();
    expect(conflictResponse).toBeDefined();

    if (createdResponse) {
      const generated = createdResponse.json<GeneratedBracketResult>();
      expect(generated.tournamentId).toBe(tournament.id);
      expect(generated.status).toBe("in_progress");
      expect(generated.matches).toHaveLength(2);
    }

    if (conflictResponse) {
      const errorBody = conflictResponse.json<ErrorResponseBody>();
      expect(errorBody.error.code).toBe("CONFLICT");
    }

    const persistedMatchesCount = await prisma.match.count({
      where: { tournamentId: tournament.id },
    });
    expect(persistedMatchesCount).toBe(2);

    const updatedTournament = await prisma.tournament.findUnique({
      where: { id: tournament.id },
    });
    expect(updatedTournament).not.toBeNull();
    expect(updatedTournament?.status).toBe("in_progress");
  });
});
