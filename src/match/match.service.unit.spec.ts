import Fastify from "fastify";
import { describe, expect, it, vi } from "vitest";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../shared/errors/AppError.js";
import { registerContextHook } from "../shared/contextHook.js";
import { registerGlobalErrorHandler } from "../shared/http/globalErrorHandler.js";
import {
  createEmptyInMemoryStore,
  type InMemoryStore,
} from "../shared/inMemoryStore.js";
import { InMemoryMatchRepository } from "./inMemoryMatch.repository.js";
import { MatchService } from "./match.service.js";
import type { IMatchRepository } from "./match.types.js";
import { registerMatchRoutes } from "./routes.js";

function createTestSetup() {
  const store: InMemoryStore = createEmptyInMemoryStore();
  const now = new Date("2026-12-01T10:00:00.000Z");

  store.tournaments.set("t-1", {
    id: "t-1",
    title: "Unit Cup",
    maxPlayers: 4,
    currentPlayers: 4,
    status: "in_progress",
    createdAt: now,
  });

  store.matches.set("m-1", {
    id: "m-1",
    tournamentId: "t-1",
    player1Id: "p-1",
    player2Id: "p-2",
    scorePlayer1: null,
    scorePlayer2: null,
    status: "pending",
    round: 1,
    bracketPosition: 0,
  });

  const repository = new InMemoryMatchRepository(store);
  const service = new MatchService(repository);

  return { store, repository, service };
}

describe("MatchService", () => {
  describe("getMatch", () => {
    it("returns match details with sets sorted by setNumber and disputes", async () => {
      const { store, service } = createTestSetup();
      store.matchSets.set("s-2", {
        id: "s-2",
        matchId: "m-1",
        setNumber: 2,
        player1: 11,
        player2: 9,
      });
      store.matchSets.set("s-1", {
        id: "s-1",
        matchId: "m-1",
        setNumber: 1,
        player1: 11,
        player2: 7,
      });
      store.matchDisputes.set("d-1", {
        id: "d-1",
        matchId: "m-1",
        reason: "Wrong score reported",
        status: "open",
        createdAt: new Date("2026-12-01T12:00:00.000Z"),
      });

      const match = await service.getMatch("m-1");

      expect(match.id).toBe("m-1");
      expect(match.sets.map((s) => s.setNumber)).toEqual([1, 2]);
      expect(match.disputes).toHaveLength(1);
      expect(match.disputes[0]?.reason).toBe("Wrong score reported");
    });

    it("throws NotFoundError when match does not exist", async () => {
      const { service } = createTestSetup();

      await expect(service.getMatch("missing-match")).rejects.toThrow(
        NotFoundError,
      );
      await expect(service.getMatch("missing-match")).rejects.toThrow(
        "Match not found",
      );
    });
  });

  describe("getMatchesByTournament", () => {
    it("throws NotFoundError when tournament does not exist", async () => {
      const { service } = createTestSetup();

      await expect(
        service.getMatchesByTournament("missing-tournament"),
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.getMatchesByTournament("missing-tournament"),
      ).rejects.toThrow("Tournament not found");
    });

    it("returns tournament matches with ordered sets", async () => {
      const { store, service } = createTestSetup();
      store.matchSets.set("s-2", {
        id: "s-2",
        matchId: "m-1",
        setNumber: 2,
        player1: 11,
        player2: 8,
      });
      store.matchSets.set("s-1", {
        id: "s-1",
        matchId: "m-1",
        setNumber: 1,
        player1: 11,
        player2: 5,
      });

      const matches = await service.getMatchesByTournament("t-1");

      expect(matches).toHaveLength(1);
      expect(matches[0]?.id).toBe("m-1");
      expect(matches[0]?.sets.map((s) => s.setNumber)).toEqual([1, 2]);
    });
  });

  describe("submitScore", () => {
    it("saves a valid 2:0 match score and completes single-match tournament", async () => {
      const { store, service } = createTestSetup();

      const result = await service.submitScore({
        matchId: "m-1",
        idempotencyKey: "key-2-0",
        userId: "p-1",
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      });

      expect(result.message).toBe("Score saved");
      expect(result.match.status).toBe("completed");
      expect(result.match.scorePlayer1).toBe(2);
      expect(result.match.scorePlayer2).toBe(0);
      expect(result.match.sets).toHaveLength(2);
      expect(store.tournaments.get("t-1")?.status).toBe("completed");
    });

    it("saves a valid 2:1 match score with exact set totals", async () => {
      const { service } = createTestSetup();

      const result = await service.submitScore({
        matchId: "m-1",
        idempotencyKey: "key-2-1",
        userId: "p-2",
        sets: [
          { player1: 11, player2: 8 },
          { player1: 7, player2: 11 },
          { player1: 9, player2: 11 },
        ],
      });

      expect(result.message).toBe("Score saved");
      expect(result.match.scorePlayer1).toBe(1);
      expect(result.match.scorePlayer2).toBe(2);
      expect(result.match.sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);
    });

    it("rejects invalid, incomplete, and overplayed set scores with ValidationError", async () => {
      const { service } = createTestSetup();

      await expect(
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "k-invalid-set",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 10 },
            { player1: 11, player2: 5 },
          ],
        }),
      ).rejects.toThrow(ValidationError);

      await expect(
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "k-incomplete",
          userId: "p-1",
          sets: [{ player1: 11, player2: 7 }],
        }),
      ).rejects.toThrow(ValidationError);

      await expect(
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "k-overplayed",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 7 },
            { player1: 11, player2: 8 },
            { player1: 11, player2: 9 },
          ],
        }),
      ).rejects.toThrow(ValidationError);
    });

    it("replays idempotent requests and normalizes key order and extra properties", async () => {
      const { service } = createTestSetup();

      const first = await service.submitScore({
        matchId: "m-1",
        idempotencyKey: "same-key",
        userId: "p-1",
        sets: [
          { player1: 11, player2: 7, extra: "ignored" } as unknown as {
            player1: number;
            player2: number;
          },
          { player2: 9, player1: 11 },
        ],
      });
      expect(first.message).toBe("Score saved");

      const replay = await service.submitScore({
        matchId: "m-1",
        idempotencyKey: "same-key",
        userId: "p-1",
        sets: [
          { player2: 7, player1: 11 },
          { player1: 11, player2: 9 },
        ],
      });

      expect(replay.message).toBe("Request already processed");
      expect(replay.match.id).toBe("m-1");
      expect(replay.match.sets).toHaveLength(2);
    });

    it("throws ConflictError when the same idempotency key is reused with different scores", async () => {
      const { service } = createTestSetup();

      await service.submitScore({
        matchId: "m-1",
        idempotencyKey: "reuse-key",
        userId: "p-1",
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      });

      await expect(
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "reuse-key",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 5 },
            { player1: 11, player2: 6 },
          ],
        }),
      ).rejects.toThrow(ConflictError);
    });

    it("handles concurrent duplicate submissions idempotently under tournament lock", async () => {
      const { store, service } = createTestSetup();
      const input = {
        matchId: "m-1",
        idempotencyKey: "concurrent-same",
        userId: "p-1",
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      };

      const [first, second] = await Promise.all([
        service.submitScore(input),
        service.submitScore(input),
      ]);

      expect([first.message, second.message].sort()).toEqual([
        "Request already processed",
        "Score saved",
      ]);
      expect(store.matchSets.size).toBe(2);
      expect(store.idempotencyKeys.size).toBe(1);
    });

    it("throws Idempotency key conflict on concurrent same-key different-payload submissions", async () => {
      const { service } = createTestSetup();

      const results = await Promise.allSettled([
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "concurrent-conflict",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 7 },
            { player1: 11, player2: 9 },
          ],
        }),
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "concurrent-conflict",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 4 },
            { player1: 11, player2: 5 },
          ],
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0]?.reason).toBeInstanceOf(ConflictError);
      expect((rejected[0]?.reason as ConflictError).message).toBe(
        "Idempotency key conflict",
      );
    });

    it("rejects concurrent submission with a different idempotency key once match is claimed", async () => {
      const { store, service } = createTestSetup();

      const results = await Promise.allSettled([
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "key-a",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 7 },
            { player1: 11, player2: 9 },
          ],
        }),
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "key-b",
          userId: "p-2",
          sets: [
            { player1: 7, player2: 11 },
            { player1: 9, player2: 11 },
          ],
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0]?.reason).toBeInstanceOf(ConflictError);
      expect((rejected[0]?.reason as ConflictError).message).toBe(
        "Match is no longer pending",
      );
      expect(store.matchSets.size).toBe(2);
    });

    it("creates a single final when both semifinals finish concurrently and completes tournament after final", async () => {
      const { store, service } = createTestSetup();
      store.matches.set("m-2", {
        id: "m-2",
        tournamentId: "t-1",
        player1Id: "p-3",
        player2Id: "p-4",
        scorePlayer1: null,
        scorePlayer2: null,
        status: "pending",
        round: 1,
        bracketPosition: 1,
      });

      const [res1, res2] = await Promise.all([
        service.submitScore({
          matchId: "m-1",
          idempotencyKey: "semi-1",
          userId: "p-1",
          sets: [
            { player1: 11, player2: 6 },
            { player1: 11, player2: 8 },
          ],
        }),
        service.submitScore({
          matchId: "m-2",
          idempotencyKey: "semi-2",
          userId: "p-4",
          sets: [
            { player1: 7, player2: 11 },
            { player1: 8, player2: 11 },
          ],
        }),
      ]);

      expect(res1.message).toBe("Score saved");
      expect(res2.message).toBe("Score saved");

      const finals = [...store.matches.values()].filter(
        (m) =>
          m.tournamentId === "t-1" && m.round === 2 && m.bracketPosition === 0,
      );
      expect(finals).toHaveLength(1);
      expect(finals[0]?.player1Id).toBe("p-1");
      expect(finals[0]?.player2Id).toBe("p-4");
      expect(finals[0]?.status).toBe("pending");
      expect(store.tournaments.get("t-1")?.status).toBe("in_progress");

      const finalResult = await service.submitScore({
        matchId: finals[0]!.id,
        idempotencyKey: "final-key",
        userId: "p-4",
        sets: [
          { player1: 8, player2: 11 },
          { player1: 9, player2: 11 },
        ],
      });

      expect(finalResult.message).toBe("Score saved");
      expect(store.tournaments.get("t-1")?.status).toBe("completed");
    });
  });

  describe("registerDispute", () => {
    it("registers a dispute, trims reason, and marks match disputed", async () => {
      const { store, service } = createTestSetup();

      const result = await service.registerDispute(
        "m-1",
        "  Score mismatch in set 2  ",
      );

      expect(result).toEqual({ message: "Dispute registered" });
      expect(store.matches.get("m-1")?.status).toBe("disputed");
      const disputes = [...store.matchDisputes.values()];
      expect(disputes).toHaveLength(1);
      expect(disputes[0]?.reason).toBe("Score mismatch in set 2");
    });

    it("throws NotFoundError when match does not exist", async () => {
      const { service } = createTestSetup();

      await expect(
        service.registerDispute("missing-match", "Disagreement"),
      ).rejects.toThrow(NotFoundError);
    });

    it("throws ValidationError when dispute reason is blank", async () => {
      const { service } = createTestSetup();

      await expect(service.registerDispute("m-1", "   ")).rejects.toThrow(
        ValidationError,
      );
    });
  });

  describe("database error propagation", () => {
    it("bubbles simulated database connectivity errors to globalErrorHandler as HTTP 503", async () => {
      const dbError = Object.assign(
        new Error("Can't reach database server at localhost:5439"),
        {
          name: "PrismaClientInitializationError",
          errorCode: "P1001",
        },
      );

      const failingRepo: IMatchRepository = {
        findMatchDetailsById: vi.fn().mockRejectedValue(dbError),
        findMatchesByTournamentId: vi.fn().mockRejectedValue(dbError),
        runInTransaction: vi.fn().mockRejectedValue(dbError),
      };

      const service = new MatchService(failingRepo);
      const app = Fastify();
      registerContextHook(app);
      registerGlobalErrorHandler(app);
      registerMatchRoutes(app, service);

      const response = await app.inject({
        method: "GET",
        url: "/matches/m-1",
        headers: {
          "x-business-process-id": "bp-db-down",
        },
      });

      expect(response.statusCode).toBe(503);
      expect(response.json()).toEqual({
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Database is temporarily unavailable",
          businessProcessId: "bp-db-down",
          details: null,
        },
      });
    });
  });
});
