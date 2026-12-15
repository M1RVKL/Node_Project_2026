import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import {
  RegistrationConflictError,
  RegistrationDomainError,
  RegistrationNotFoundError,
  RegistrationUnauthorizedError,
} from "./errors.js";
import { InMemoryTournamentRepository } from "./inMemory.repository.js";
import {
  DEFAULT_TOURNAMENTS_LIMIT,
  type Registration,
  type RegistrationLogger,
  type RegistrationUserContext,
  type Tournament,
  type TournamentDetails,
  type TournamentRepository,
} from "./ports.js";
import { TournamentService } from "./service.js";

const TOURNAMENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333";
const REGISTRATION_ID = "44444444-4444-4444-8444-444444444444";
const SECOND_REGISTRATION_ID = "55555555-5555-4555-8555-555555555555";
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

async function expectDomainError(
  promise: Promise<unknown>,
  errorClass: new (...args: never[]) => RegistrationDomainError,
  expected: {
    message: string;
    statusCode?: number;
    code?: string;
    details?: unknown;
  },
): Promise<void> {
  try {
    await promise;
    expect.unreachable("Expected promise to reject");
  } catch (error) {
    expect(error).toBeInstanceOf(errorClass);
    expect(error).toMatchObject(expected);
  }
}

describe("TournamentService (pure DI)", () => {
  let repo: ReturnType<typeof createMockRepository>;
  let currentUserId: string | undefined;
  let userContext: RegistrationUserContext;
  let logger: RegistrationLogger & {
    info: ReturnType<typeof vi.fn<RegistrationLogger["info"]>>;
  };
  let service: TournamentService;

  beforeEach(() => {
    repo = createMockRepository();
    currentUserId = undefined;
    userContext = {
      getCurrentUserId: () => currentUserId,
    };
    logger = {
      info: vi.fn<RegistrationLogger["info"]>(),
    };
    service = new TournamentService({
      repository: repo,
      userContext,
      logger,
    });
  });

  describe("createTournament", () => {
    it("creates a tournament via repository, logs event, and returns it", async () => {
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
      expect(logger.info).toHaveBeenCalledWith(
        { tournamentId: created.id, maxPlayers: created.maxPlayers },
        "Tournament created",
      );
      expect(result).toEqual(created);
    });

    it("works safely with the default no-op logger when logger is omitted", async () => {
      const created = makeTournament({ currentPlayers: 0 });
      repo.create.mockResolvedValue(created);
      const serviceWithoutLogger = new TournamentService({
        repository: repo,
        userContext,
      });

      await expect(
        serviceWithoutLogger.createTournament({
          title: "Winter Cup",
          maxPlayers: 4,
        }),
      ).resolves.toEqual(created);
    });
  });

  describe("listTournaments", () => {
    it("normalizes default pagination when called without arguments or with status only", async () => {
      const items = [makeTournament()];
      repo.findAll.mockResolvedValue(items);

      expect(await service.listTournaments()).toEqual(items);
      expect(repo.findAll).toHaveBeenLastCalledWith({
        status: undefined,
        limit: DEFAULT_TOURNAMENTS_LIMIT,
        offset: 0,
      });

      expect(await service.listTournaments({ status: "pending" })).toEqual(
        items,
      );
      expect(repo.findAll).toHaveBeenLastCalledWith({
        status: "pending",
        limit: DEFAULT_TOURNAMENTS_LIMIT,
        offset: 0,
      });
    });

    it("passes custom limit, offset, and status filter to repository", async () => {
      const items = [makeTournament({ status: "active" })];
      repo.findAll.mockResolvedValue(items);

      expect(
        await service.listTournaments({
          status: "active",
          limit: 20,
          offset: 40,
        }),
      ).toEqual(items);
      expect(repo.findAll).toHaveBeenLastCalledWith({
        status: "active",
        limit: 20,
        offset: 40,
      });
    });
  });

  describe("getTournamentById", () => {
    it("returns tournament details when found", async () => {
      const details = makeDetails();
      repo.findById.mockResolvedValue(details);

      const result = await service.getTournamentById(TOURNAMENT_ID);

      expect(result).toEqual(details);
    });

    it("throws RegistrationNotFoundError with details when tournament does not exist", async () => {
      repo.findById.mockResolvedValue(null);

      await expectDomainError(
        service.getTournamentById(TOURNAMENT_ID),
        RegistrationNotFoundError,
        {
          message: "Tournament not found",
          statusCode: 404,
          code: "NOT_FOUND",
          details: { tournamentId: TOURNAMENT_ID },
        },
      );
    });
  });

  describe("registerPlayer", () => {
    it("throws RegistrationUnauthorizedError when userId is missing in context", async () => {
      await expectDomainError(
        service.registerPlayer(TOURNAMENT_ID),
        RegistrationUnauthorizedError,
        {
          message: "Missing x-user-id header",
          statusCode: 401,
          code: "UNAUTHORIZED",
        },
      );
      expect(repo.registerPlayer).not.toHaveBeenCalled();
    });

    it("throws ZodError when userId is not a valid UUID", async () => {
      currentUserId = "invalid-uuid";

      await expect(service.registerPlayer(TOURNAMENT_ID)).rejects.toThrow(
        ZodError,
      );
      expect(repo.registerPlayer).not.toHaveBeenCalled();
    });

    it("throws RegistrationNotFoundError with tournamentId when tournament is missing during validation", async () => {
      currentUserId = USER_ID;
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(null);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expectDomainError(
        service.registerPlayer(TOURNAMENT_ID),
        RegistrationNotFoundError,
        {
          message: "Tournament not found",
          statusCode: 404,
          code: "NOT_FOUND",
          details: { tournamentId: TOURNAMENT_ID },
        },
      );
    });

    it("throws RegistrationConflictError when tournament status is not pending", async () => {
      currentUserId = USER_ID;
      const details = makeDetails({ status: "active" });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expectDomainError(
        service.registerPlayer(TOURNAMENT_ID),
        RegistrationConflictError,
        {
          message: "Registration is closed for this tournament",
          statusCode: 409,
          code: "CONFLICT",
        },
      );
    });

    it("throws RegistrationConflictError when user is already registered among multiple players", async () => {
      currentUserId = USER_ID;
      const details = makeDetails({
        currentPlayers: 2,
        registrations: [
          makeRegistration({ userId: OTHER_USER_ID }),
          makeRegistration({ id: SECOND_REGISTRATION_ID, userId: USER_ID }),
        ],
      });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expectDomainError(
        service.registerPlayer(TOURNAMENT_ID),
        RegistrationConflictError,
        {
          message: "User is already registered for this tournament",
          statusCode: 409,
          code: "CONFLICT",
        },
      );
    });

    it("throws RegistrationConflictError when currentPlayers equals maxPlayers (exact capacity boundary)", async () => {
      currentUserId = USER_ID;
      const details = makeDetails({ currentPlayers: 4, maxPlayers: 4 });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      await expectDomainError(
        service.registerPlayer(TOURNAMENT_ID),
        RegistrationConflictError,
        {
          message: "Tournament has reached maximum capacity",
          statusCode: 409,
          code: "CONFLICT",
        },
      );
    });

    it("registers player on the last available slot (maxPlayers - 1) and logs event", async () => {
      currentUserId = USER_ID;
      const details = makeDetails({ currentPlayers: 3, maxPlayers: 4 });
      repo.registerPlayer.mockImplementation(
        async (tournamentId, userId, validate) => {
          validate(details);
          return makeRegistration({ tournamentId, userId });
        },
      );

      const registration = await service.registerPlayer(TOURNAMENT_ID);

      expect(registration.tournamentId).toBe(TOURNAMENT_ID);
      expect(registration.userId).toBe(USER_ID);
      expect(logger.info).toHaveBeenCalledWith(
        { tournamentId: TOURNAMENT_ID, registrationId: registration.id },
        "Player registered for tournament",
      );
    });
  });

  describe("cancelRegistration", () => {
    it("throws RegistrationUnauthorizedError when userId is missing", async () => {
      await expectDomainError(
        service.cancelRegistration(TOURNAMENT_ID),
        RegistrationUnauthorizedError,
        {
          message: "Missing x-user-id header",
          statusCode: 401,
          code: "UNAUTHORIZED",
        },
      );
      expect(repo.cancelRegistration).not.toHaveBeenCalled();
    });

    it("throws RegistrationNotFoundError with tournamentId when tournament does not exist", async () => {
      currentUserId = USER_ID;
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(null);
        },
      );

      await expectDomainError(
        service.cancelRegistration(TOURNAMENT_ID),
        RegistrationNotFoundError,
        {
          message: "Tournament not found",
          statusCode: 404,
          code: "NOT_FOUND",
          details: { tournamentId: TOURNAMENT_ID },
        },
      );
    });

    it("throws RegistrationConflictError when tournament is not pending", async () => {
      currentUserId = USER_ID;
      const details = makeDetails({ status: "completed" });
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(details);
        },
      );

      await expectDomainError(
        service.cancelRegistration(TOURNAMENT_ID),
        RegistrationConflictError,
        {
          message: "Cannot cancel registration when tournament is not pending",
          statusCode: 409,
          code: "CONFLICT",
        },
      );
    });

    it("throws RegistrationNotFoundError with details when user is not registered", async () => {
      currentUserId = USER_ID;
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

      await expectDomainError(
        service.cancelRegistration(TOURNAMENT_ID),
        RegistrationNotFoundError,
        {
          message: "Registration not found",
          statusCode: 404,
          code: "NOT_FOUND",
          details: { tournamentId: TOURNAMENT_ID, userId: USER_ID },
        },
      );
    });

    it("cancels registration when multiple players are registered and logs event", async () => {
      currentUserId = USER_ID;
      const details = makeDetails({
        currentPlayers: 2,
        registrations: [
          makeRegistration({ userId: OTHER_USER_ID }),
          makeRegistration({ id: SECOND_REGISTRATION_ID, userId: USER_ID }),
        ],
      });
      repo.cancelRegistration.mockImplementation(
        async (tournamentId, userId, validate) => {
          expect(tournamentId).toBe(TOURNAMENT_ID);
          expect(userId).toBe(USER_ID);
          validate(details);
        },
      );

      await expect(
        service.cancelRegistration(TOURNAMENT_ID),
      ).resolves.toBeUndefined();
      expect(repo.cancelRegistration).toHaveBeenCalledTimes(1);
      expect(logger.info).toHaveBeenCalledWith(
        { tournamentId: TOURNAMENT_ID },
        "Player registration cancelled",
      );
    });
  });

  describe("isolated lifecycle with InMemoryTournamentRepository", () => {
    it("executes full registration lifecycle with injected deterministic IDs and clock", async () => {
      const ids = [TOURNAMENT_ID, REGISTRATION_ID, SECOND_REGISTRATION_ID];
      let idCursor = 0;
      let tick = 0;
      let activeUser: string | undefined;

      const inMemoryRepo = new InMemoryTournamentRepository({
        idGenerator: {
          nextId: () => ids[idCursor++] ?? SECOND_REGISTRATION_ID,
        },
        clock: {
          now: () => new Date(NOW.getTime() + tick++ * 1000),
        },
      });

      const inMemoryService = new TournamentService({
        repository: inMemoryRepo,
        userContext: { getCurrentUserId: () => activeUser },
      });

      const created = await inMemoryService.createTournament({
        title: "DI Isolated Cup",
        maxPlayers: 2,
      });
      expect(created.id).toBe(TOURNAMENT_ID);
      expect(created.createdAt).toEqual(NOW);

      activeUser = USER_ID;
      const reg1 = await inMemoryService.registerPlayer(created.id);
      expect(reg1.id).toBe(REGISTRATION_ID);

      await expectDomainError(
        inMemoryService.registerPlayer(created.id),
        RegistrationConflictError,
        {
          message: "User is already registered for this tournament",
          statusCode: 409,
          code: "CONFLICT",
        },
      );

      activeUser = OTHER_USER_ID;
      const reg2 = await inMemoryService.registerPlayer(created.id);
      expect(reg2.id).toBe(SECOND_REGISTRATION_ID);

      const thirdUser = "66666666-6666-4666-8666-666666666666";
      activeUser = thirdUser;
      await expectDomainError(
        inMemoryService.registerPlayer(created.id),
        RegistrationConflictError,
        {
          message: "Tournament has reached maximum capacity",
          statusCode: 409,
          code: "CONFLICT",
        },
      );

      activeUser = USER_ID;
      await inMemoryService.cancelRegistration(created.id);

      const details = await inMemoryService.getTournamentById(created.id);
      expect(details.currentPlayers).toBe(1);
      expect(details.registrations).toHaveLength(1);
      expect(details.registrations[0]?.userId).toBe(OTHER_USER_ID);
    });

    it("applies default limit (50) and custom limit/offset after createdAt DESC sorting", async () => {
      let tick = 0;
      let idSeq = 0;
      const inMemoryRepo = new InMemoryTournamentRepository({
        idGenerator: {
          nextId: () => `t-${++idSeq}`,
        },
        clock: {
          now: () => new Date(NOW.getTime() + tick++ * 1000),
        },
      });
      const inMemoryService = new TournamentService({
        repository: inMemoryRepo,
        userContext: { getCurrentUserId: () => undefined },
      });

      for (let i = 1; i <= 55; i += 1) {
        await inMemoryService.createTournament({
          title: `Cup #${i}`,
          maxPlayers: 8,
        });
      }

      const defaultPage = await inMemoryService.listTournaments();
      expect(defaultPage).toHaveLength(DEFAULT_TOURNAMENTS_LIMIT);
      expect(defaultPage[0]?.title).toBe("Cup #55");
      expect(defaultPage[49]?.title).toBe("Cup #6");

      const secondPage = await inMemoryService.listTournaments({
        limit: 10,
        offset: 50,
      });
      expect(secondPage).toHaveLength(5);
      expect(secondPage[0]?.title).toBe("Cup #5");
      expect(secondPage[4]?.title).toBe("Cup #1");

      const directSlice = await inMemoryRepo.findAll({
        status: "pending",
        limit: 3,
        offset: 2,
      });
      expect(directSlice.map((t) => t.title)).toEqual([
        "Cup #53",
        "Cup #52",
        "Cup #51",
      ]);

      const activeOnly = await inMemoryService.listTournaments({
        status: "active",
        limit: 10,
        offset: 0,
      });
      expect(activeOnly).toEqual([]);
    });
  });
});
