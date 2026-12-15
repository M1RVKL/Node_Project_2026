import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../shared/errors/AppError.js";
import { logger } from "../shared/logger.js";
import type {
  BracketView,
  CreateMatchInput,
  GeneratedBracketResult,
  IBracketRepository,
} from "./bracket.types.js";

export class BracketService {
  constructor(private readonly bracketRepository: IBracketRepository) {}

  async generateBracket(tournamentId: string): Promise<GeneratedBracketResult> {
    logger.info({ tournamentId }, "Generating tournament bracket");

    const tournament =
      await this.bracketRepository.findTournamentById(tournamentId);
    if (tournament === null) {
      throw new NotFoundError("Tournament not found");
    }

    const existingMatchesCount =
      await this.bracketRepository.countMatchesByTournamentId(tournamentId);
    if (tournament.status !== "pending" || existingMatchesCount > 0) {
      throw new ConflictError(
        "Bracket already generated or tournament is not in pending status",
      );
    }

    const registrations =
      await this.bracketRepository.findRegistrationsByTournamentId(
        tournamentId,
      );

    if (registrations.length < 2 || registrations.length % 2 !== 0) {
      throw new ValidationError(
        "Tournament must have an even number of at least 2 registered players",
        { registeredPlayers: registrations.length },
      );
    }

    const matchInputs: CreateMatchInput[] = [];
    for (let i = 0; i < registrations.length; i += 2) {
      matchInputs.push({
        tournamentId,
        player1Id: registrations[i].userId,
        player2Id: registrations[i + 1].userId,
        round: 1,
        status: "pending",
      });
    }

    const matches =
      await this.bracketRepository.createBracketAndStartTournament(
        tournamentId,
        matchInputs,
      );

    logger.info(
      { tournamentId, matchCount: matches.length },
      "Tournament bracket generated",
    );

    return {
      tournamentId,
      status: "in_progress",
      matches,
    };
  }

  async getBracket(tournamentId: string): Promise<BracketView> {
    logger.debug({ tournamentId }, "Fetching tournament bracket");

    const bracket =
      await this.bracketRepository.findBracketViewByTournamentId(tournamentId);
    if (bracket === null) {
      throw new NotFoundError("Tournament not found");
    }

    logger.debug(
      { tournamentId, matchCount: bracket.matches.length },
      "Tournament bracket fetched",
    );
    return bracket;
  }
}
