import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { prisma } from "../db.js";
import type { UserRecord, UserStats } from "../users/user.types.js";
import type { BracketView, GeneratedBracketResult } from "./bracket.types.js";
import { PrismaBracketRepository } from "./prismaBracket.repository.js";

describe(
  "Prisma Users & Bracket integration",
  { skip: process.env.RUN_DB_TESTS !== "1" },
  () => {
    let app: FastifyInstance;
    const createdTournamentIds: string[] = [];
    const createdUserIds: string[] = [];

    before(async () => {
      app = buildApp({ storageMode: "prisma", prisma });
      await app.ready();
    });

    after(async () => {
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
      assert.equal(createUser1Res.statusCode, 201);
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
      assert.equal(createUser2Res.statusCode, 201);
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
      assert.equal(generateRes.statusCode, 201);
      const generated = generateRes.json<GeneratedBracketResult>();
      assert.equal(generated.tournamentId, tournament.id);
      assert.equal(generated.status, "in_progress");
      assert.equal(generated.matches.length, 1);
      assert.equal(generated.matches[0].round, 1);
      assert.equal(generated.matches[0].status, "pending");

      const getBracketRes = await app.inject({
        method: "GET",
        url: `/tournaments/${tournament.id}/bracket`,
      });
      assert.equal(getBracketRes.statusCode, 200);
      const bracketView = getBracketRes.json<BracketView>();
      assert.equal(bracketView.tournamentId, tournament.id);
      assert.equal(bracketView.status, "in_progress");
      assert.equal(bracketView.matches.length, 1);
      assert.equal(bracketView.matches[0].player1.email, user1.email);
      assert.equal(bracketView.matches[0].player2.email, user2.email);

      const statsRes = await app.inject({
        method: "GET",
        url: `/users/${user1.id}/stats`,
      });
      assert.equal(statsRes.statusCode, 200);
      const stats = statsRes.json<UserStats>();
      assert.equal(stats.userId, user1.id);
      assert.equal(stats.email, user1.email);
      assert.equal(stats.tournamentsParticipated, 1);
      assert.equal(stats.matchesPlayed, 0);
      assert.equal(stats.wins, 0);
      assert.equal(stats.losses, 0);
      assert.equal(stats.winRate, 0);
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

      await assert.rejects(() =>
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
      );

      const persistedMatchesCount = await prisma.match.count({
        where: { tournamentId: tournament.id },
      });
      assert.equal(persistedMatchesCount, 0);

      const reloadedTournament = await prisma.tournament.findUnique({
        where: { id: tournament.id },
      });
      assert.notEqual(reloadedTournament, null);
      assert.equal(reloadedTournament?.status, "pending");
    });
  },
);
