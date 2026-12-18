import type { Prisma, PrismaClient } from "@prisma/client";
import { withDbRetry } from "../shared/db/withRetry.js";
import { logger } from "../shared/logger.js";
import type {
  CanonicalScorePayload,
  CreateIdempotencyKeyInput,
  CreateMatchSetInput,
  CreateNextRoundMatchInput,
  IMatchRepository,
  IMatchTransaction,
  IdempotencyKeyRecord,
  MatchDetails,
  MatchEntity,
  MatchWithSets,
} from "./match.types.js";

const TRANSACTION_OPTIONS = {
  maxWait: 10_000,
  timeout: 15_000,
} as const;

export class PrismaMatchRepository implements IMatchRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findMatchDetailsById(matchId: string): Promise<MatchDetails | null> {
    logger.debug({ matchId }, "PrismaMatchRepository.findMatchDetailsById");

    return this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        sets: {
          orderBy: { setNumber: "asc" },
        },
        disputes: true,
      },
    });
  }

  async findMatchesByTournamentId(
    tournamentId: string,
  ): Promise<MatchWithSets[] | null> {
    logger.debug(
      { tournamentId },
      "PrismaMatchRepository.findMatchesByTournamentId",
    );

    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { id: true },
    });

    if (tournament === null) {
      return null;
    }

    return this.prisma.match.findMany({
      where: { tournamentId },
      include: {
        sets: {
          orderBy: { setNumber: "asc" },
        },
      },
    });
  }

  async runInTransaction<T>(
    fn: (tx: IMatchTransaction) => Promise<T>,
  ): Promise<T> {
    return withDbRetry(
      () =>
        this.prisma.$transaction(async (prismaTx) => {
          const tx: IMatchTransaction = {
            findMatchById: async (
              matchId: string,
            ): Promise<MatchEntity | null> => {
              return prismaTx.match.findUnique({
                where: { id: matchId },
              });
            },

            lockTournament: async (tournamentId: string): Promise<void> => {
              await prismaTx.$queryRaw`
                SELECT id
                FROM tournaments
                WHERE id = ${tournamentId}
                FOR UPDATE
              `;
            },

            claimPendingMatch: async (
              matchId: string,
              scorePlayer1: number,
              scorePlayer2: number,
            ): Promise<boolean> => {
              const claimed = await prismaTx.match.updateMany({
                where: { id: matchId, status: "pending" },
                data: {
                  status: "completed",
                  scorePlayer1,
                  scorePlayer2,
                },
              });
              return claimed.count > 0;
            },

            findIdempotencyKey: async (
              key: string,
              userId: string,
              matchId: string,
            ): Promise<IdempotencyKeyRecord | null> => {
              return prismaTx.idempotencyKey.findUnique({
                where: {
                  key_userId_matchId: {
                    key,
                    userId,
                    matchId,
                  },
                },
              });
            },

            createIdempotencyKey: async (
              input: CreateIdempotencyKeyInput,
            ): Promise<void> => {
              await prismaTx.idempotencyKey.create({
                data: {
                  key: input.key,
                  userId: input.userId,
                  matchId: input.matchId,
                  status: input.status,
                  expiresAt: input.expiresAt,
                },
              });
            },

            completeIdempotencyKey: async (
              key: string,
              userId: string,
              matchId: string,
              responsePayload: CanonicalScorePayload,
            ): Promise<void> => {
              await prismaTx.idempotencyKey.update({
                where: {
                  key_userId_matchId: {
                    key,
                    userId,
                    matchId,
                  },
                },
                data: {
                  status: "COMPLETED",
                  responsePayload:
                    responsePayload as unknown as Prisma.InputJsonValue,
                },
              });
            },

            createMatchSets: async (
              matchId: string,
              sets: CreateMatchSetInput[],
            ): Promise<void> => {
              await prismaTx.matchSet.createMany({
                data: sets.map((set) => ({
                  matchId,
                  setNumber: set.setNumber,
                  player1: set.player1,
                  player2: set.player2,
                })),
              });
            },

            findSiblingMatchWithSets: async (
              tournamentId: string,
              round: number,
              bracketPosition: number,
            ): Promise<MatchWithSets | null> => {
              return prismaTx.match.findFirst({
                where: {
                  tournamentId,
                  round,
                  bracketPosition,
                },
                include: {
                  sets: {
                    orderBy: { setNumber: "asc" },
                  },
                },
              });
            },

            findMatchBySlot: async (
              tournamentId: string,
              round: number,
              bracketPosition: number,
            ): Promise<MatchEntity | null> => {
              return prismaTx.match.findFirst({
                where: {
                  tournamentId,
                  round,
                  bracketPosition,
                },
              });
            },

            createMatch: async (
              input: CreateNextRoundMatchInput,
            ): Promise<MatchEntity> => {
              return prismaTx.match.create({
                data: {
                  tournamentId: input.tournamentId,
                  player1Id: input.player1Id,
                  player2Id: input.player2Id,
                  round: input.round,
                  bracketPosition: input.bracketPosition,
                  status: input.status,
                },
              });
            },

            countNonCompletedMatches: async (
              tournamentId: string,
            ): Promise<number> => {
              return prismaTx.match.count({
                where: {
                  tournamentId,
                  status: { not: "completed" },
                },
              });
            },

            completeTournament: async (tournamentId: string): Promise<void> => {
              await prismaTx.tournament.update({
                where: { id: tournamentId },
                data: { status: "completed" },
              });
            },

            findMatchWithSetsById: async (
              matchId: string,
            ): Promise<MatchWithSets | null> => {
              return prismaTx.match.findUnique({
                where: { id: matchId },
                include: {
                  sets: {
                    orderBy: { setNumber: "asc" },
                  },
                },
              });
            },

            createDisputeAndMarkDisputed: async (
              matchId: string,
              reason: string,
            ): Promise<void> => {
              await prismaTx.matchDispute.create({
                data: {
                  matchId,
                  reason,
                },
              });

              await prismaTx.match.update({
                where: { id: matchId },
                data: { status: "disputed" },
              });
            },
          };

          return fn(tx);
        }, TRANSACTION_OPTIONS),
      { maxAttempts: 3 },
    );
  }
}
