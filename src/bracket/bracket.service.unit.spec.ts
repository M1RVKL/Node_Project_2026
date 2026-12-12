import { describe, expect, it, vi } from "vitest";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../shared/errors/AppError.js";
import { BracketService } from "./bracket.service.js";
import type {
  BracketView,
  IBracketRepository,
  MatchRecord,
  RegistrationRecord,
  TournamentRecord,
} from "./bracket.types.js";

function createMockBracketRepository() {
  return {
    findTournamentById: vi.fn<IBracketRepository["findTournamentById"]>(),
    countMatchesByTournamentId:
      vi.fn<IBracketRepository["countMatchesByTournamentId"]>(),
    findRegistrationsByTournamentId:
      vi.fn<IBracketRepository["findRegistrationsByTournamentId"]>(),
    createBracketAndStartTournament:
      vi.fn<IBracketRepository["createBracketAndStartTournament"]>(),
    findBracketViewByTournamentId:
      vi.fn<IBracketRepository["findBracketViewByTournamentId"]>(),
  } satisfies IBracketRepository;
}

function makeTournament(
  overrides: Partial<TournamentRecord> = {},
): TournamentRecord {
  return {
    id: "tournament-1",
    title: "Spring Cup",
    maxPlayers: 8,
    currentPlayers: 4,
    status: "pending",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeRegistration(userId: string, index: number): RegistrationRecord {
  return {
    id: `reg-${index}`,
    tournamentId: "tournament-1",
    userId,
    registeredAt: new Date(`2026-01-01T00:0${index}:00.000Z`),
  };
}

describe("BracketService", () => {
  describe("generateBracket", () => {
    it("throws NotFoundError when tournament does not exist", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findTournamentById.mockResolvedValue(null);

      const error = await service
        .generateBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(NotFoundError);
      expect((error as NotFoundError).message).toBe("Tournament not found");
      expect(repo.countMatchesByTournamentId).not.toHaveBeenCalled();
    });

    it("throws ConflictError when tournament status is not pending", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findTournamentById.mockResolvedValue(
        makeTournament({ status: "in_progress" }),
      );
      repo.countMatchesByTournamentId.mockResolvedValue(0);

      const error = await service
        .generateBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(ConflictError);
      expect((error as ConflictError).message).toBe(
        "Bracket already generated or tournament is not in pending status",
      );
      expect(repo.findRegistrationsByTournamentId).not.toHaveBeenCalled();
    });

    it("throws ConflictError when matches already exist for a pending tournament", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findTournamentById.mockResolvedValue(
        makeTournament({ status: "pending" }),
      );
      repo.countMatchesByTournamentId.mockResolvedValue(1);

      const error = await service
        .generateBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(ConflictError);
      expect((error as ConflictError).message).toBe(
        "Bracket already generated or tournament is not in pending status",
      );
      expect(repo.findRegistrationsByTournamentId).not.toHaveBeenCalled();
    });

    it("throws ValidationError when 0 players are registered", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findTournamentById.mockResolvedValue(
        makeTournament({ currentPlayers: 0 }),
      );
      repo.countMatchesByTournamentId.mockResolvedValue(0);
      repo.findRegistrationsByTournamentId.mockResolvedValue([]);

      const error = await service
        .generateBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).message).toBe(
        "Tournament must have an even number of at least 2 registered players",
      );
      expect(repo.createBracketAndStartTournament).not.toHaveBeenCalled();
    });

    it("throws ValidationError when fewer than 2 players are registered", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findTournamentById.mockResolvedValue(makeTournament());
      repo.countMatchesByTournamentId.mockResolvedValue(0);
      repo.findRegistrationsByTournamentId.mockResolvedValue([
        makeRegistration("user-1", 1),
      ]);

      const error = await service
        .generateBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).message).toBe(
        "Tournament must have an even number of at least 2 registered players",
      );
      expect(repo.createBracketAndStartTournament).not.toHaveBeenCalled();
    });

    it("throws ValidationError when an odd number of players is registered", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findTournamentById.mockResolvedValue(makeTournament());
      repo.countMatchesByTournamentId.mockResolvedValue(0);
      repo.findRegistrationsByTournamentId.mockResolvedValue([
        makeRegistration("user-1", 1),
        makeRegistration("user-2", 2),
        makeRegistration("user-3", 3),
      ]);

      const error = await service
        .generateBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).message).toBe(
        "Tournament must have an even number of at least 2 registered players",
      );
      expect(repo.createBracketAndStartTournament).not.toHaveBeenCalled();
    });

    it("generates a single round 1 match when exactly 2 players are registered", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      const registrations = [
        makeRegistration("user-1", 1),
        makeRegistration("user-2", 2),
      ];
      const createdMatches: MatchRecord[] = [
        {
          id: "match-1",
          tournamentId: "tournament-1",
          player1Id: "user-1",
          player2Id: "user-2",
          scorePlayer1: null,
          scorePlayer2: null,
          status: "pending",
          round: 1,
        },
      ];

      repo.findTournamentById.mockResolvedValue(
        makeTournament({ currentPlayers: 2 }),
      );
      repo.countMatchesByTournamentId.mockResolvedValue(0);
      repo.findRegistrationsByTournamentId.mockResolvedValue(registrations);
      repo.createBracketAndStartTournament.mockResolvedValue(createdMatches);

      const result = await service.generateBracket("tournament-1");

      expect(repo.createBracketAndStartTournament).toHaveBeenCalledTimes(1);
      expect(repo.createBracketAndStartTournament).toHaveBeenCalledWith(
        "tournament-1",
        [
          {
            tournamentId: "tournament-1",
            player1Id: "user-1",
            player2Id: "user-2",
            round: 1,
            status: "pending",
          },
        ],
      );
      expect(result).toEqual({
        tournamentId: "tournament-1",
        status: "in_progress",
        matches: createdMatches,
      });
      expect(result.matches).toHaveLength(1);
    });

    it("generates round 1 matches and starts tournament for an even number of players (>= 2)", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      const registrations = [
        makeRegistration("user-1", 1),
        makeRegistration("user-2", 2),
        makeRegistration("user-3", 3),
        makeRegistration("user-4", 4),
      ];
      const createdMatches: MatchRecord[] = [
        {
          id: "match-1",
          tournamentId: "tournament-1",
          player1Id: "user-1",
          player2Id: "user-2",
          scorePlayer1: null,
          scorePlayer2: null,
          status: "pending",
          round: 1,
        },
        {
          id: "match-2",
          tournamentId: "tournament-1",
          player1Id: "user-3",
          player2Id: "user-4",
          scorePlayer1: null,
          scorePlayer2: null,
          status: "pending",
          round: 1,
        },
      ];

      repo.findTournamentById.mockResolvedValue(makeTournament());
      repo.countMatchesByTournamentId.mockResolvedValue(0);
      repo.findRegistrationsByTournamentId.mockResolvedValue(registrations);
      repo.createBracketAndStartTournament.mockResolvedValue(createdMatches);

      const result = await service.generateBracket("tournament-1");

      expect(repo.createBracketAndStartTournament).toHaveBeenCalledWith(
        "tournament-1",
        [
          {
            tournamentId: "tournament-1",
            player1Id: "user-1",
            player2Id: "user-2",
            round: 1,
            status: "pending",
          },
          {
            tournamentId: "tournament-1",
            player1Id: "user-3",
            player2Id: "user-4",
            round: 1,
            status: "pending",
          },
        ],
      );
      expect(result).toEqual({
        tournamentId: "tournament-1",
        status: "in_progress",
        matches: createdMatches,
      });
    });
  });

  describe("getBracket", () => {
    it("throws NotFoundError when tournament bracket is not found", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      repo.findBracketViewByTournamentId.mockResolvedValue(null);

      const error = await service
        .getBracket("tournament-1")
        .catch((err: unknown) => err);

      expect(error).toBeInstanceOf(NotFoundError);
      expect((error as NotFoundError).message).toBe("Tournament not found");
    });

    it("returns BracketView when tournament exists", async () => {
      const repo = createMockBracketRepository();
      const service = new BracketService(repo);
      const bracketView: BracketView = {
        tournamentId: "tournament-1",
        title: "Spring Cup",
        status: "in_progress",
        matches: [
          {
            id: "match-1",
            tournamentId: "tournament-1",
            round: 1,
            status: "pending",
            scorePlayer1: null,
            scorePlayer2: null,
            player1: {
              id: "user-1",
              email: "alice@example.com",
              name: "Alice",
            },
            player2: {
              id: "user-2",
              email: "bob@example.com",
              name: "Bob",
            },
          },
        ],
      };

      repo.findBracketViewByTournamentId.mockResolvedValue(bracketView);

      const result = await service.getBracket("tournament-1");

      expect(repo.findBracketViewByTournamentId).toHaveBeenCalledWith(
        "tournament-1",
      );
      expect(result).toEqual(bracketView);
    });
  });
});
