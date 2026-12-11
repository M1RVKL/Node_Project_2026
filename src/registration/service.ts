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
  TournamentStatus,
} from "./repository.interface.js";
import { type CreateTournamentInput, userIdSchema } from "./schemas.js";

export class TournamentService {
  constructor(private readonly repository: TournamentRepository) {}

  private requireUserId(): string {
    const rawUserId = requestContext.getStore()?.userId;
    if (!rawUserId) {
      throw new AppError("Missing x-user-id header", 401, "UNAUTHORIZED");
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

    logger.info(
      { tournamentId: tournament.id, maxPlayers: tournament.maxPlayers },
      "Tournament created",
    );

    return tournament;
  }

  public async listTournaments(
    status?: TournamentStatus,
  ): Promise<Tournament[]> {
    return this.repository.findAll(status);
  }

  public async getTournamentById(id: string): Promise<TournamentDetails> {
    const tournament = await this.repository.findById(id);
    if (!tournament) {
      throw new NotFoundError("Tournament not found", { tournamentId: id });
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
          throw new NotFoundError("Tournament not found", { tournamentId });
        }
        if (tournament.status !== "pending") {
          throw new ConflictError("Registration is closed for this tournament");
        }
        if (tournament.registrations.some((item) => item.userId === userId)) {
          throw new ConflictError(
            "User is already registered for this tournament",
          );
        }
        if (tournament.currentPlayers >= tournament.maxPlayers) {
          throw new ConflictError("Tournament has reached maximum capacity");
        }
      },
    );

    logger.info(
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
          throw new NotFoundError("Tournament not found", { tournamentId });
        }
        if (tournament.status !== "pending") {
          throw new ConflictError(
            "Cannot cancel registration when tournament is not pending",
          );
        }
        if (!tournament.registrations.some((item) => item.userId === userId)) {
          throw new NotFoundError("Registration not found", {
            tournamentId,
            userId,
          });
        }
      },
    );

    logger.info({ tournamentId }, "Player registration cancelled");
  }
}
