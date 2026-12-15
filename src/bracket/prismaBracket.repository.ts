import type { PrismaClient } from "@prisma/client";
import { withDbRetry } from "../shared/db/withRetry.js";
import { ConflictError } from "../shared/errors/AppError.js";
import { logger } from "../shared/logger.js";
import type {
  BracketView,
  CreateMatchInput,
  IBracketRepository,
  MatchRecord,
  RegistrationRecord,
  TournamentRecord,
} from "./bracket.types.js";

export class PrismaBracketRepository implements IBracketRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findTournamentById(
    tournamentId: string,
  ): Promise<TournamentRecord | null> {
    logger.debug(
      { tournamentId },
      "PrismaBracketRepository.findTournamentById started",
    );

    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: {
        id: true,
        title: true,
        maxPlayers: true,
        currentPlayers: true,
        status: true,
        createdAt: true,
      },
    });

    logger.debug(
      { tournamentId, found: tournament !== null },
      "PrismaBracketRepository.findTournamentById completed",
    );
    return tournament;
  }

  async countMatchesByTournamentId(tournamentId: string): Promise<number> {
    logger.debug(
      { tournamentId },
      "PrismaBracketRepository.countMatchesByTournamentId started",
    );

    const count = await this.prisma.match.count({
      where: { tournamentId },
    });

    logger.debug(
      { tournamentId, count },
      "PrismaBracketRepository.countMatchesByTournamentId completed",
    );
    return count;
  }

  async findRegistrationsByTournamentId(
    tournamentId: string,
  ): Promise<RegistrationRecord[]> {
    logger.debug(
      { tournamentId },
      "PrismaBracketRepository.findRegistrationsByTournamentId started",
    );

    const registrations = await this.prisma.registration.findMany({
      where: { tournamentId },
      orderBy: { registeredAt: "asc" },
      select: {
        id: true,
        tournamentId: true,
        userId: true,
        registeredAt: true,
      },
    });

    logger.debug(
      { tournamentId, count: registrations.length },
      "PrismaBracketRepository.findRegistrationsByTournamentId completed",
    );
    return registrations;
  }

  async createBracketAndStartTournament(
    tournamentId: string,
    matches: CreateMatchInput[],
  ): Promise<MatchRecord[]> {
    logger.info(
      { tournamentId, matchCount: matches.length },
      "PrismaBracketRepository.createBracketAndStartTournament started",
    );

    const createdMatches = await withDbRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const updated = await tx.tournament.updateMany({
          where: {
            id: tournamentId,
            status: "pending",
          },
          data: {
            status: "in_progress",
          },
        });

        if (updated.count === 0) {
          throw new ConflictError(
            "Bracket already generated or tournament is not in pending status",
          );
        }

        return tx.match.createManyAndReturn({
          data: matches.map((match, index) => ({
            tournamentId: match.tournamentId,
            player1Id: match.player1Id,
            player2Id: match.player2Id,
            round: match.round,
            bracketPosition: index,
            status: match.status,
          })),
          select: {
            id: true,
            tournamentId: true,
            player1Id: true,
            player2Id: true,
            scorePlayer1: true,
            scorePlayer2: true,
            status: true,
            round: true,
            bracketPosition: true,
          },
        });
      }),
    );

    logger.info(
      { tournamentId, matchesCreated: createdMatches.length },
      "PrismaBracketRepository.createBracketAndStartTournament completed",
    );
    return createdMatches;
  }

  async findBracketViewByTournamentId(
    tournamentId: string,
  ): Promise<BracketView | null> {
    logger.debug(
      { tournamentId },
      "PrismaBracketRepository.findBracketViewByTournamentId started",
    );

    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: {
        id: true,
        title: true,
        status: true,
        matches: {
          orderBy: [{ round: "asc" }, { bracketPosition: "asc" }],
          select: {
            id: true,
            tournamentId: true,
            round: true,
            bracketPosition: true,
            status: true,
            scorePlayer1: true,
            scorePlayer2: true,
            player1: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
            player2: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (tournament === null) {
      logger.debug(
        { tournamentId, found: false },
        "PrismaBracketRepository.findBracketViewByTournamentId completed",
      );
      return null;
    }

    const view: BracketView = {
      tournamentId: tournament.id,
      title: tournament.title,
      status: tournament.status,
      matches: tournament.matches.map((match, index) => ({
        id: match.id,
        tournamentId: match.tournamentId,
        round: match.round,
        bracketPosition: index,
        status: match.status,
        scorePlayer1: match.scorePlayer1,
        scorePlayer2: match.scorePlayer2,
        player1: {
          id: match.player1.id,
          email: match.player1.email,
          name: match.player1.name,
        },
        player2: {
          id: match.player2.id,
          email: match.player2.email,
          name: match.player2.name,
        },
      })),
    };

    logger.debug(
      { tournamentId, matchesCount: view.matches.length },
      "PrismaBracketRepository.findBracketViewByTournamentId completed",
    );
    return view;
  }
}
