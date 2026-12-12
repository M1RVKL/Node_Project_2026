import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { requestContext } from "../shared/context.js";
import {
  AppError,
  ConflictError,
  NotFoundError,
} from "../shared/errors/AppError.js";
import { logger } from "../shared/logger.js";
import type {
  Registration,
  Tournament,
  TournamentDetails,
  TournamentRepository,
} from "./repository.interface.js";
import { TournamentService } from "./service.js";

const TOURNAMENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333";
const REGISTRATION_ID = "44444444-4444-4444-8444-444444444444";
const NOW = new Date("2026-12-12T12:00:00.000Z");

function makeTournament(overrides: Partial<Tournament> = {}): Tournament {
  return {
    id: TOURNAMENT_ID,
    title: "Winter Cup",
    maxPlayers: 4,
    currentPlayers: 1,
    status: "pending",
    createdAt: NOW,
    ...overrides,
  };
}

function makeRegistration(overrides: Partial<Registration> = {}): Registration {
  return {
    id: REGISTRATION_ID,
    tournamentId: TOURNAMENT_ID,
    userId: OTHER_USER_ID,
    registeredAt: NOW,
    ...overrides,
  };
}

function makeDetails(
  overrides: Partial<TournamentDetails> = {},
): TournamentDetails {
  return {
    ...makeTournament(),
    registrations: [makeRegistration()],
    ...overrides,
  };
}

function createMockRepository() {
  return {
    create: vi.fn<TournamentRepository["create"]>(),
    findAll: vi.fn<TournamentRepository["findAll"]>(),
    findById: vi.fn<TournamentRepository["findById"]>(),
    registerPlayer: vi.fn<TournamentRepository["registerPlayer"]>(),
    cancelRegistration: vi.fn<TournamentRepository["cancelRegistration"]>(),
  };
}

function runWithUser<T>(
  userId: string | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  return requestContext.run({ businessProcessId: "bp-unit-test", userId }, fn);
}

describe("TournamentService", () => {
  let repo: ReturnType<typeof createMockRepository>;
  let service: TournamentService;

  beforeEach(() => {
    repo = createMockRepository();
    service = new TournamentService(repo);
    vi.spyOn(logger, "info").mockImplementation(() => undefined);
  });

  describe("createTournament", () => {
    it("creates a tournament via repository and returns it", async () => {
      const created = makeTournament({ currentPlayers: 0 });
      repo.create.mockResolvedValue(created);

      const result = await service.createTournament({
        title: "Winter Cup",
        maxPlayers: 4,
      });

      expect(repo.create).toHaveBeenCalledWith({
        title: "Winter Cup",
        maxPlayers: 4,
      });
      expect(result).toEqual(created);
    });
  });

  describe("listTournaments", () => {
    it("delegates listing with and without status filter", async () => {
      const items = [makeTournament()];
      repo.findAll.mockResolvedValue(items);

      expect(await service.listTournaments()).toEqual(items);
      expect(repo.findAll).toHaveBeenLastCalledWith(undefined);

      expect(await service.listTournaments("pending")).toEqual(items);
      expect(repo.findAll).toHaveBeenLastCalledWith("pending");
    });
  });

  describe("getTournamentById", () => {
    it("returns tournament details when found", async () => {
      const details = makeDetails();
      repo.findById.mockResolvedValue(details);

      const result = await service.getTournamentById(TOURNAMENT_ID);

      expect(result).toEqual(details);
    });

    it("throws NotFoundError when tournament does not exist", async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.getTournamentById(TOURNAMENT_ID)).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe("registerPlayer", () => {
    it("throws AppError when request context is missing", async () => {
      await expect(service.registerPlayer(TOURNAMENT_ID)).rejects.toThrow(
        AppError,
      );
      expect(repo.registerPlayer).not.toHaveBeenCalled();
    });

    it("throws AppError when userId is missing in context", async () => {
      await expect(
        runWithUser(undefined, () => service.registerPlayer(TOURNAMENT_ID)),
      ).rejects.toThrow(AppError);
      expect(repo.registerPlayer).not.toHaveBeenCalled();
    });

    it("throws ZodError when userId is not a valid UUID", async () => {
      await expect(
        runWithUser("invalid-uuid", () =>
          service.registerPlayer(TOURNAMENT_ID),
        ),
      ).rejects.toThrow(ZodError);
      expect(repo.registerPlayer).not.toHaveBeenCalled();
    });

    it("throws NotFoundError when tournament is missing during validation", async () => {
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(null);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.registerPlayer(TOURNAMENT_ID)),
      ).rejects.toThrow(NotFoundError);
    });

    it("throws ConflictError when tournament status is not pending", async () => {
      const details = makeDetails({ status: "active" });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.registerPlayer(TOURNAMENT_ID)),
      ).rejects.toThrow(ConflictError);
    });

    it("throws ConflictError when user is already registered", async () => {
      const details = makeDetails({
        registrations: [makeRegistration({ userId: USER_ID })],
      });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.registerPlayer(TOURNAMENT_ID)),
      ).rejects.toThrow(ConflictError);
    });

    it("throws ConflictError when tournament is full", async () => {
      const details = makeDetails({ currentPlayers: 5, maxPlayers: 4 });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.registerPlayer(TOURNAMENT_ID)),
      ).rejects.toThrow(ConflictError);
    });

    it("registers player when all domain rules pass", async () => {
      const details = makeDetails({ currentPlayers: 1, maxPlayers: 4 });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      const registration = await runWithUser(USER_ID, () =>
        service.registerPlayer(TOURNAMENT_ID),
      );

      expect(registration.tournamentId).toBe(TOURNAMENT_ID);
      expect(registration.userId).toBe(USER_ID);
    });
  });

  describe("cancelRegistration", () => {
    it("throws AppError when userId is missing", async () => {
      await expect(
        runWithUser(undefined, () => service.cancelRegistration(TOURNAMENT_ID)),
      ).rejects.toThrow(AppError);
      expect(repo.cancelRegistration).not.toHaveBeenCalled();
    });

    it("throws NotFoundError when tournament does not exist", async () => {
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(null);
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.cancelRegistration(TOURNAMENT_ID)),
      ).rejects.toThrow(NotFoundError);
    });

    it("throws ConflictError when tournament is not pending", async () => {
      const details = makeDetails({ status: "completed" });
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(details);
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.cancelRegistration(TOURNAMENT_ID)),
      ).rejects.toThrow(ConflictError);
    });

    it("throws NotFoundError when user is not registered", async () => {
      const details = makeDetails({
        registrations: [makeRegistration({ userId: OTHER_USER_ID })],
      });
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(details);
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.cancelRegistration(TOURNAMENT_ID)),
      ).rejects.toThrow(NotFoundError);
    });

    it("cancels registration when all domain rules pass", async () => {
      const details = makeDetails({
        registrations: [makeRegistration({ userId: USER_ID })],
      });
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(details);
        },
      );

      await expect(
        runWithUser(USER_ID, () => service.cancelRegistration(TOURNAMENT_ID)),
      ).resolves.toBeUndefined();
      expect(repo.cancelRegistration).toHaveBeenCalledTimes(1);
    });
  });
});
