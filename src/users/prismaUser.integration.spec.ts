import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db.js";
import type { UserRecord, UserStats } from "./user.types.js";

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    businessProcessId: string;
    details: unknown;
  };
}

describe("Prisma Users integration", () => {
  let app: FastifyInstance;
  const createdTournamentIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    app = buildApp({ storageMode: "prisma", prisma });
    await app.ready();
  });

  afterEach(async () => {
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
      createdTournamentIds.length = 0;
    }

    if (createdUserIds.length > 0) {
      await prisma.match.deleteMany({
        where: {
          OR: [
            { player1Id: { in: createdUserIds } },
            { player2Id: { in: createdUserIds } },
          ],
        },
      });
      await prisma.registration.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it("creates a user in PostgreSQL (201) and rejects duplicate email with 409 CONFLICT", async () => {
    const suffix = randomUUID();
    const email = `user-integration-${suffix}@example.com`;

    const createRes = await app.inject({
      method: "POST",
      url: "/users",
      payload: {
        email,
        name: "Integration User",
      },
    });

    expect(createRes.statusCode).toBe(201);
    const createdUser = createRes.json<UserRecord>();
    createdUserIds.push(createdUser.id);

    expect(createdUser.email).toBe(email);
    expect(createdUser.name).toBe("Integration User");

    const persistedUser = await prisma.user.findUnique({
      where: { id: createdUser.id },
    });
    expect(persistedUser).not.toBeNull();
    expect(persistedUser?.email).toBe(email);

    const duplicateRes = await app.inject({
      method: "POST",
      url: "/users",
      payload: {
        email,
        name: "Duplicate User",
      },
    });

    expect(duplicateRes.statusCode).toBe(409);
    const errorBody = duplicateRes.json<ErrorResponseBody>();
    expect(errorBody.error.code).toBe("CONFLICT");
  });

  it("aggregates user stats from PostgreSQL across registrations and completed matches only", async () => {
    const suffix = randomUUID();

    const targetUser = await prisma.user.create({
      data: {
        email: `stats-target-${suffix}@example.com`,
        name: "Stats Target",
      },
    });
    createdUserIds.push(targetUser.id);

    const opponentUser = await prisma.user.create({
      data: {
        email: `stats-opponent-${suffix}@example.com`,
        name: "Stats Opponent",
      },
    });
    createdUserIds.push(opponentUser.id);

    const tournament1 = await prisma.tournament.create({
      data: {
        title: `Stats Cup 1 ${suffix}`,
        maxPlayers: 4,
        currentPlayers: 2,
        status: "in_progress",
      },
    });
    createdTournamentIds.push(tournament1.id);

    const tournament2 = await prisma.tournament.create({
      data: {
        title: `Stats Cup 2 ${suffix}`,
        maxPlayers: 4,
        currentPlayers: 2,
        status: "in_progress",
      },
    });
    createdTournamentIds.push(tournament2.id);

    await prisma.registration.createMany({
      data: [
        { tournamentId: tournament1.id, userId: targetUser.id },
        { tournamentId: tournament1.id, userId: opponentUser.id },
        { tournamentId: tournament2.id, userId: targetUser.id },
        { tournamentId: tournament2.id, userId: opponentUser.id },
      ],
    });

    await prisma.match.createMany({
      data: [
        // Completed win as player1
        {
          tournamentId: tournament1.id,
          player1Id: targetUser.id,
          player2Id: opponentUser.id,
          scorePlayer1: 3,
          scorePlayer2: 1,
          status: "completed",
          round: 1,
        },
        // Completed loss as player1
        {
          tournamentId: tournament1.id,
          player1Id: targetUser.id,
          player2Id: opponentUser.id,
          scorePlayer1: 0,
          scorePlayer2: 2,
          status: "completed",
          round: 2,
        },
        // Completed win as player2
        {
          tournamentId: tournament2.id,
          player1Id: opponentUser.id,
          player2Id: targetUser.id,
          scorePlayer1: 1,
          scorePlayer2: 2,
          status: "completed",
          round: 1,
        },
        // Completed loss as player2
        {
          tournamentId: tournament2.id,
          player1Id: opponentUser.id,
          player2Id: targetUser.id,
          scorePlayer1: 4,
          scorePlayer2: 2,
          status: "completed",
          round: 2,
        },
        // Non-completed matches that must be ignored
        {
          tournamentId: tournament2.id,
          player1Id: targetUser.id,
          player2Id: opponentUser.id,
          scorePlayer1: null,
          scorePlayer2: null,
          status: "scheduled",
          round: 3,
        },
        {
          tournamentId: tournament2.id,
          player1Id: opponentUser.id,
          player2Id: targetUser.id,
          scorePlayer1: 1,
          scorePlayer2: 0,
          status: "in_progress",
          round: 3,
        },
      ],
    });

    const statsRes = await app.inject({
      method: "GET",
      url: `/users/${targetUser.id}/stats`,
    });

    expect(statsRes.statusCode).toBe(200);
    const stats = statsRes.json<UserStats>();
    expect(stats).toEqual({
      userId: targetUser.id,
      email: targetUser.email,
      name: targetUser.name,
      tournamentsParticipated: 2,
      matchesPlayed: 4,
      wins: 2,
      losses: 2,
      winRate: 0.5,
    });
  });

  it("returns 404 NOT_FOUND when requesting stats for a non-existent UUID", async () => {
    const missingUserId = randomUUID();

    const res = await app.inject({
      method: "GET",
      url: `/users/${missingUserId}/stats`,
    });

    expect(res.statusCode).toBe(404);
    const errorBody = res.json<ErrorResponseBody>();
    expect(errorBody.error.code).toBe("NOT_FOUND");
  });
});
