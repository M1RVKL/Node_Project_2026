import {
  RegistrationConflictError,
  RegistrationNotFoundError,
  RegistrationUnauthorizedError,
} from "./errors.js";
import {
  DEFAULT_TOURNAMENTS_LIMIT,
  type Registration,
  type RegistrationLogger,
  type RegistrationUserContext,
  type Tournament,
  type TournamentDetails,
  type TournamentRepository,
  type TournamentServiceDeps,
} from "./ports.js";
import {
  type CreateTournamentInput,
  type ListTournamentsQuery,
  userIdSchema,
} from "./schemas.js";

const NOOP_LOGGER: RegistrationLogger = {
  info: () => undefined,
};

export class TournamentService {
  private readonly repository: TournamentRepository;
  private readonly userContext: RegistrationUserContext;
  private readonly logger: RegistrationLogger;

  constructor(deps: TournamentServiceDeps) {
    this.repository = deps.repository;
    this.userContext = deps.userContext;
    this.logger = deps.logger ?? NOOP_LOGGER;
  }

  private requireUserId(): string {
    const rawUserId = this.userContext.getCurrentUserId();
    if (!rawUserId) {
      throw new RegistrationUnauthorizedError("Missing x-user-id header");
    }
    return userIdSchema.parse(rawUserId);
  }

  public async createTournament(
    input: CreateTournamentInput,
  ): Promise<Tournament> {
    const tournament = await this.repository.create({
      title: input.title,
      maxPlayers: input.maxPlayers,
    });

    this.logger.info(
      { tournamentId: tournament.id, maxPlayers: tournament.maxPlayers },
      "Tournament created",
    );

    return tournament;
  }

  public async listTournaments(
    query?: Partial<ListTournamentsQuery>,
  ): Promise<Tournament[]> {
    return this.repository.findAll({
      status: query?.status,
      limit: query?.limit ?? DEFAULT_TOURNAMENTS_LIMIT,
      offset: query?.offset ?? 0,
    });
  }

  public async getTournamentById(id: string): Promise<TournamentDetails> {
    const tournament = await this.repository.findById(id);
    if (!tournament) {
      throw new RegistrationNotFoundError("Tournament not found", {
        tournamentId: id,
      });
    }

    return tournament;
  }

  public async registerPlayer(tournamentId: string): Promise<Registration> {
    const userId = this.requireUserId();

    const registration = await this.repository.registerPlayer(
      tournamentId,
      userId,
      (tournament) => {
        if (!tournament) {
          throw new RegistrationNotFoundError("Tournament not found", {
            tournamentId,
          });
        }
        if (tournament.status !== "pending") {
          throw new RegistrationConflictError(
            "Registration is closed for this tournament",
          );
        }
        if (tournament.registrations.some((item) => item.userId === userId)) {
          throw new RegistrationConflictError(
            "User is already registered for this tournament",
          );
        }
        if (tournament.currentPlayers >= tournament.maxPlayers) {
          throw new RegistrationConflictError(
            "Tournament has reached maximum capacity",
          );
        }
      },
    );

    this.logger.info(
      { tournamentId, registrationId: registration.id },
      "Player registered for tournament",
    );

    return registration;
  }

  public async cancelRegistration(tournamentId: string): Promise<void> {
    const userId = this.requireUserId();

    await this.repository.cancelRegistration(
      tournamentId,
      userId,
      (tournament) => {
        if (!tournament) {
          throw new RegistrationNotFoundError("Tournament not found", {
            tournamentId,
          });
        }
        if (tournament.status !== "pending") {
          throw new RegistrationConflictError(
            "Cannot cancel registration when tournament is not pending",
          );
        }
        if (!tournament.registrations.some((item) => item.userId === userId)) {
          throw new RegistrationNotFoundError("Registration not found", {
            tournamentId,
            userId,
          });
        }
      },
    );

    this.logger.info({ tournamentId }, "Player registration cancelled");
  }
}
