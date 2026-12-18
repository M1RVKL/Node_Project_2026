import {
  getMatchWinner,
  type SetScore,
  validateMatchScore,
} from "../rules-engine/index.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../shared/errors/AppError.js";
import { logger } from "../shared/logger.js";
import type {
  CanonicalScorePayload,
  IMatchRepository,
  MatchDetails,
  MatchWithSets,
  RegisterDisputeResult,
  SubmitScoreInput,
  SubmitScoreResult,
} from "./match.types.js";

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function canonicalizeScorePayload(sets: SetScore[]): CanonicalScorePayload {
  return {
    sets: sets.map(({ player1, player2 }) => ({
      player1,
      player2,
    })),
  };
}

function serializeNormalizedPayload(value: unknown): string {
  if (isRecord(value) && Array.isArray(value.sets)) {
    const allValidSets = value.sets.every(
      (set) =>
        isRecord(set) &&
        typeof set.player1 === "number" &&
        typeof set.player2 === "number",
    );

    if (allValidSets) {
      const normalized = canonicalizeScorePayload(value.sets as SetScore[]);
      return JSON.stringify(normalized);
    }
  }

  return JSON.stringify(value);
}

export class MatchService {
  constructor(private readonly matchRepository: IMatchRepository) {}

  async getMatch(matchId: string): Promise<MatchDetails> {
    logger.debug({ matchId }, "Fetching match details");

    const match = await this.matchRepository.findMatchDetailsById(matchId);
    if (match === null) {
      logger.warn({ matchId }, "Match not found");
      throw new NotFoundError("Match not found");
    }

    logger.debug(
      { matchId, setsCount: match.sets.length },
      "Match details fetched",
    );
    return match;
  }

  async getMatchesByTournament(tournamentId: string): Promise<MatchWithSets[]> {
    logger.debug({ tournamentId }, "Fetching tournament matches");

    const matches =
      await this.matchRepository.findMatchesByTournamentId(tournamentId);
    if (matches === null) {
      logger.warn({ tournamentId }, "Tournament not found");
      throw new NotFoundError("Tournament not found");
    }

    logger.debug(
      { tournamentId, matchCount: matches.length },
      "Tournament matches fetched",
    );
    return matches;
  }

  async submitScore(input: SubmitScoreInput): Promise<SubmitScoreResult> {
    const idempotencyKey =
      typeof input.idempotencyKey === "string"
        ? input.idempotencyKey.trim()
        : "";
    if (!idempotencyKey) {
      throw new ValidationError("X-Idempotency-Key is required");
    }

    const userId = typeof input.userId === "string" ? input.userId.trim() : "";
    if (!userId) {
      throw new ValidationError("X-User-Id is required");
    }

    if (
      !Array.isArray(input.sets) ||
      input.sets.some((set) => typeof set !== "object" || set === null)
    ) {
      throw new ValidationError("Invalid set scores");
    }

    const validation = validateMatchScore(input.sets);
    if (!validation.valid) {
      throw new ValidationError(validation.error ?? "Invalid set scores");
    }

    const winner = getMatchWinner(input.sets);
    if (winner === null) {
      throw new ValidationError("A best-of-three match must have a winner");
    }

    const canonicalPayload = canonicalizeScorePayload(input.sets);
    const canonicalPayloadJson = JSON.stringify(canonicalPayload);
    const scorePlayer1 = canonicalPayload.sets.filter(
      (set) => set.player1 > set.player2,
    ).length;
    const scorePlayer2 = canonicalPayload.sets.length - scorePlayer1;

    logger.info(
      {
        matchId: input.matchId,
        userId,
        setsCount: canonicalPayload.sets.length,
      },
      "Submitting match score",
    );

    return this.matchRepository.runInTransaction(async (tx) => {
      const match = await tx.findMatchById(input.matchId);
      if (match === null) {
        logger.warn({ matchId: input.matchId }, "Match not found for score");
        throw new NotFoundError("Match not found");
      }

      await tx.lockTournament(match.tournamentId);

      const claimed = await tx.claimPendingMatch(
        input.matchId,
        scorePlayer1,
        scorePlayer2,
      );

      if (!claimed) {
        const previous = await tx.findIdempotencyKey(
          idempotencyKey,
          userId,
          input.matchId,
        );

        if (previous !== null) {
          if (
            serializeNormalizedPayload(previous.responsePayload) !==
            canonicalPayloadJson
          ) {
            logger.warn(
              { matchId: input.matchId, userId },
              "Idempotency key conflict detected",
            );
            throw new ConflictError("Idempotency key conflict");
          }

          const existingMatch = await tx.findMatchWithSetsById(input.matchId);
          if (existingMatch === null) {
            throw new NotFoundError("Match not found");
          }

          logger.info(
            { matchId: input.matchId, userId },
            "Score submission replayed idempotently",
          );
          return {
            message: "Request already processed",
            match: existingMatch,
          };
        }

        logger.warn(
          { matchId: input.matchId, userId },
          "Match is no longer pending",
        );
        throw new ConflictError("Match is no longer pending");
      }

      await tx.createIdempotencyKey({
        key: idempotencyKey,
        userId,
        matchId: input.matchId,
        status: "IN_PROGRESS",
        expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
      });

      await tx.createMatchSets(
        input.matchId,
        canonicalPayload.sets.map((set, index) => ({
          setNumber: index + 1,
          player1: set.player1,
          player2: set.player2,
        })),
      );

      const currentMatch = (await tx.findMatchById(input.matchId)) ?? match;
      const winnerId =
        winner === "player1" ? currentMatch.player1Id : currentMatch.player2Id;

      if (
        currentMatch.round !== null &&
        currentMatch.bracketPosition !== null
      ) {
        const siblingPosition =
          currentMatch.bracketPosition % 2 === 0
            ? currentMatch.bracketPosition + 1
            : currentMatch.bracketPosition - 1;

        const sibling = await tx.findSiblingMatchWithSets(
          currentMatch.tournamentId,
          currentMatch.round,
          siblingPosition,
        );

        if (sibling !== null && sibling.status === "completed") {
          const siblingWinner = getMatchWinner(
            sibling.sets.map((set) => ({
              player1: set.player1,
              player2: set.player2,
            })),
          );

          if (siblingWinner !== null) {
            const siblingWinnerId =
              siblingWinner === "player1"
                ? sibling.player1Id
                : sibling.player2Id;
            const position = Math.floor(currentMatch.bracketPosition / 2);
            const [nextPlayer1Id, nextPlayer2Id] =
              currentMatch.bracketPosition % 2 === 0
                ? [winnerId, siblingWinnerId]
                : [siblingWinnerId, winnerId];

            const nextRoundMatch = await tx.findMatchBySlot(
              currentMatch.tournamentId,
              currentMatch.round + 1,
              position,
            );

            if (nextRoundMatch === null) {
              await tx.createMatch({
                tournamentId: currentMatch.tournamentId,
                player1Id: nextPlayer1Id,
                player2Id: nextPlayer2Id,
                round: currentMatch.round + 1,
                bracketPosition: position,
                status: "pending",
              });
              logger.info(
                {
                  tournamentId: currentMatch.tournamentId,
                  round: currentMatch.round + 1,
                  bracketPosition: position,
                },
                "Advanced winners to next bracket round",
              );
            }
          }
        }
      }

      const outstanding = await tx.countNonCompletedMatches(
        currentMatch.tournamentId,
      );
      if (outstanding === 0) {
        await tx.completeTournament(currentMatch.tournamentId);
        logger.info(
          { tournamentId: currentMatch.tournamentId },
          "Tournament completed after final match",
        );
      }

      const updatedMatch = await tx.findMatchWithSetsById(input.matchId);
      if (updatedMatch === null) {
        throw new NotFoundError("Match not found");
      }

      await tx.completeIdempotencyKey(
        idempotencyKey,
        userId,
        input.matchId,
        canonicalPayload,
      );

      logger.info(
        {
          matchId: input.matchId,
          tournamentId: currentMatch.tournamentId,
          scorePlayer1,
          scorePlayer2,
        },
        "Match score saved",
      );

      return {
        message: "Score saved",
        match: updatedMatch,
      };
    });
  }

  async registerDispute(
    matchId: string,
    reason: string,
  ): Promise<RegisterDisputeResult> {
    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if (!trimmedReason) {
      throw new ValidationError("Dispute reason is required");
    }

    logger.info({ matchId }, "Registering match dispute");

    await this.matchRepository.runInTransaction(async (tx) => {
      const match = await tx.findMatchById(matchId);
      if (match === null) {
        logger.warn({ matchId }, "Match not found for dispute");
        throw new NotFoundError("Match not found");
      }

      await tx.createDisputeAndMarkDisputed(match.id, trimmedReason);
    });

    logger.info({ matchId }, "Match dispute registered");
    return { message: "Dispute registered" };
  }
}
