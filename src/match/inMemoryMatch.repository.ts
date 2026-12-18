import { randomUUID } from "node:crypto";
import type { MatchRecord } from "../bracket/bracket.types.js";
import type { InMemoryStore } from "../shared/inMemoryStore.js";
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
  MatchDisputeRecord,
  MatchEntity,
  MatchSetRecord,
  MatchWithSets,
} from "./match.types.js";

function toMatchEntity(record: MatchRecord): MatchEntity {
  return {
    id: record.id,
    tournamentId: record.tournamentId,
    player1Id: record.player1Id,
    player2Id: record.player2Id,
    scorePlayer1: record.scorePlayer1,
    scorePlayer2: record.scorePlayer2,
    status: record.status,
    round: record.round,
    bracketPosition: record.bracketPosition ?? null,
  };
}

function makeIdempotencyCompositeKey(
  key: string,
  userId: string,
  matchId: string,
): string {
  return JSON.stringify([key, userId, matchId]);
}

export class InMemoryMatchRepository implements IMatchRepository {
  private readonly tournamentLocks = new Map<string, Promise<void>>();

  constructor(private readonly store: InMemoryStore) {}

  async findMatchDetailsById(matchId: string): Promise<MatchDetails | null> {
    logger.debug({ matchId }, "InMemoryMatchRepository.findMatchDetailsById");
    const match = this.store.matches.get(matchId);
    if (!match) {
      return null;
    }

    return {
      ...toMatchEntity(match),
      sets: this.getOrderedSets(matchId),
      disputes: this.getDisputes(matchId),
    };
  }

  async findMatchesByTournamentId(
    tournamentId: string,
  ): Promise<MatchWithSets[] | null> {
    logger.debug(
      { tournamentId },
      "InMemoryMatchRepository.findMatchesByTournamentId",
    );
    if (!this.store.tournaments.has(tournamentId)) {
      return null;
    }

    const matches: MatchWithSets[] = [];
    for (const match of this.store.matches.values()) {
      if (match.tournamentId !== tournamentId) {
        continue;
      }

      matches.push({
        ...toMatchEntity(match),
        sets: this.getOrderedSets(match.id),
      });
    }

    return matches;
  }

  async runInTransaction<T>(
    fn: (tx: IMatchTransaction) => Promise<T>,
  ): Promise<T> {
    const acquiredLocks = new Map<string, () => void>();

    const tx: IMatchTransaction = {
      findMatchById: async (matchId: string): Promise<MatchEntity | null> => {
        const match = this.store.matches.get(matchId);
        return match ? toMatchEntity(match) : null;
      },

      lockTournament: async (tournamentId: string): Promise<void> => {
        if (acquiredLocks.has(tournamentId)) {
          return;
        }
        const release = await this.acquireTournamentLock(tournamentId);
        acquiredLocks.set(tournamentId, release);
      },

      claimPendingMatch: async (
        matchId: string,
        scorePlayer1: number,
        scorePlayer2: number,
      ): Promise<boolean> => {
        const match = this.store.matches.get(matchId);
        if (!match || match.status !== "pending") {
          return false;
        }

        match.status = "completed";
        match.scorePlayer1 = scorePlayer1;
        match.scorePlayer2 = scorePlayer2;
        this.store.matches.set(matchId, match);
        return true;
      },

      findIdempotencyKey: async (
        key: string,
        userId: string,
        matchId: string,
      ): Promise<IdempotencyKeyRecord | null> => {
        const compositeKey = makeIdempotencyCompositeKey(key, userId, matchId);
        const record = this.store.idempotencyKeys.get(compositeKey);
        return record ? { ...record } : null;
      },

      createIdempotencyKey: async (
        input: CreateIdempotencyKeyInput,
      ): Promise<void> => {
        const compositeKey = makeIdempotencyCompositeKey(
          input.key,
          input.userId,
          input.matchId,
        );
        if (this.store.idempotencyKeys.has(compositeKey)) {
          throw Object.assign(new Error("Unique constraint failed"), {
            code: "P2002",
          });
        }

        this.store.idempotencyKeys.set(compositeKey, {
          id: randomUUID(),
          key: input.key,
          userId: input.userId,
          matchId: input.matchId,
          responsePayload: null,
          status: input.status,
          createdAt: new Date(),
          expiresAt: input.expiresAt,
        });
      },

      completeIdempotencyKey: async (
        key: string,
        userId: string,
        matchId: string,
        responsePayload: CanonicalScorePayload,
      ): Promise<void> => {
        const compositeKey = makeIdempotencyCompositeKey(key, userId, matchId);
        const existing = this.store.idempotencyKeys.get(compositeKey);
        if (!existing) {
          throw Object.assign(new Error("Record not found"), {
            code: "P2025",
          });
        }

        existing.status = "COMPLETED";
        existing.responsePayload = structuredClone(responsePayload);
        this.store.idempotencyKeys.set(compositeKey, existing);
      },

      createMatchSets: async (
        matchId: string,
        sets: CreateMatchSetInput[],
      ): Promise<void> => {
        for (const set of sets) {
          const id = randomUUID();
          this.store.matchSets.set(id, {
            id,
            matchId,
            setNumber: set.setNumber,
            player1: set.player1,
            player2: set.player2,
          });
        }
      },

      findSiblingMatchWithSets: async (
        tournamentId: string,
        round: number,
        bracketPosition: number,
      ): Promise<MatchWithSets | null> => {
        for (const match of this.store.matches.values()) {
          if (
            match.tournamentId === tournamentId &&
            match.round === round &&
            (match.bracketPosition ?? null) === bracketPosition
          ) {
            return {
              ...toMatchEntity(match),
              sets: this.getOrderedSets(match.id),
            };
          }
        }
        return null;
      },

      findMatchBySlot: async (
        tournamentId: string,
        round: number,
        bracketPosition: number,
      ): Promise<MatchEntity | null> => {
        for (const match of this.store.matches.values()) {
          if (
            match.tournamentId === tournamentId &&
            match.round === round &&
            (match.bracketPosition ?? null) === bracketPosition
          ) {
            return toMatchEntity(match);
          }
        }
        return null;
      },

      createMatch: async (
        input: CreateNextRoundMatchInput,
      ): Promise<MatchEntity> => {
        for (const existing of this.store.matches.values()) {
          if (
            existing.tournamentId === input.tournamentId &&
            existing.round === input.round &&
            (existing.bracketPosition ?? null) === input.bracketPosition
          ) {
            throw Object.assign(new Error("Unique constraint failed"), {
              code: "P2002",
            });
          }
        }

        const created: MatchRecord = {
          id: randomUUID(),
          tournamentId: input.tournamentId,
          player1Id: input.player1Id,
          player2Id: input.player2Id,
          scorePlayer1: null,
          scorePlayer2: null,
          status: input.status,
          round: input.round,
          bracketPosition: input.bracketPosition,
        };
        this.store.matches.set(created.id, created);
        return toMatchEntity(created);
      },

      countNonCompletedMatches: async (
        tournamentId: string,
      ): Promise<number> => {
        let count = 0;
        for (const match of this.store.matches.values()) {
          if (
            match.tournamentId === tournamentId &&
            match.status !== "completed"
          ) {
            count += 1;
          }
        }
        return count;
      },

      completeTournament: async (tournamentId: string): Promise<void> => {
        const tournament = this.store.tournaments.get(tournamentId);
        if (tournament) {
          tournament.status = "completed";
          this.store.tournaments.set(tournamentId, tournament);
        }
      },

      findMatchWithSetsById: async (
        matchId: string,
      ): Promise<MatchWithSets | null> => {
        const match = this.store.matches.get(matchId);
        if (!match) {
          return null;
        }
        return {
          ...toMatchEntity(match),
          sets: this.getOrderedSets(matchId),
        };
      },

      createDisputeAndMarkDisputed: async (
        matchId: string,
        reason: string,
      ): Promise<void> => {
        const match = this.store.matches.get(matchId);
        if (!match) {
          throw Object.assign(new Error("Record not found"), {
            code: "P2025",
          });
        }

        const dispute: MatchDisputeRecord = {
          id: randomUUID(),
          matchId,
          reason,
          status: "open",
          createdAt: new Date(),
        };
        this.store.matchDisputes.set(dispute.id, dispute);
        match.status = "disputed";
        this.store.matches.set(matchId, match);
      },
    };

    try {
      return await fn(tx);
    } finally {
      for (const release of acquiredLocks.values()) {
        release();
      }
      acquiredLocks.clear();
    }
  }

  private async acquireTournamentLock(
    tournamentId: string,
  ): Promise<() => void> {
    const previous =
      this.tournamentLocks.get(tournamentId) ?? Promise.resolve();
    let releaseLock!: () => void;
    const current = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    const chained = previous.then(() => current);
    this.tournamentLocks.set(tournamentId, chained);

    await previous;

    let released = false;
    return () => {
      if (released) {
        return;
      }
      released = true;
      releaseLock();
      if (this.tournamentLocks.get(tournamentId) === chained) {
        this.tournamentLocks.delete(tournamentId);
      }
    };
  }

  private getOrderedSets(matchId: string): MatchSetRecord[] {
    const sets: MatchSetRecord[] = [];
    for (const set of this.store.matchSets.values()) {
      if (set.matchId === matchId) {
        sets.push({ ...set });
      }
    }
    return sets.sort((a, b) => a.setNumber - b.setNumber);
  }

  private getDisputes(matchId: string): MatchDisputeRecord[] {
    const disputes: MatchDisputeRecord[] = [];
    for (const dispute of this.store.matchDisputes.values()) {
      if (dispute.matchId === matchId) {
        disputes.push({ ...dispute });
      }
    }
    return disputes;
  }
}
