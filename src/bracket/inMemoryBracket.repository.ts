import { randomUUID } from "node:crypto";
import type { InMemoryStore } from "../shared/inMemoryStore.js";
import { logger } from "../shared/logger.js";
import type {
  BracketMatchView,
  BracketPlayer,
  BracketView,
  CreateMatchInput,
  IBracketRepository,
  MatchRecord,
  RegistrationRecord,
  TournamentRecord,
} from "./bracket.types.js";

export class InMemoryBracketRepository implements IBracketRepository {
  constructor(private readonly store: InMemoryStore) {}

  async findTournamentById(
    tournamentId: string,
  ): Promise<TournamentRecord | null> {
    logger.debug(
      { tournamentId },
      "InMemoryBracketRepository.findTournamentById",
    );
    const tournament = this.store.tournaments.get(tournamentId);
    return tournament ? { ...tournament } : null;
  }

  async countMatchesByTournamentId(tournamentId: string): Promise<number> {
    logger.debug(
      { tournamentId },
      "InMemoryBracketRepository.countMatchesByTournamentId",
    );
    let count = 0;
    for (const match of this.store.matches.values()) {
      if (match.tournamentId === tournamentId) {
        count += 1;
      }
    }
    return count;
  }

  async findRegistrationsByTournamentId(
    tournamentId: string,
  ): Promise<RegistrationRecord[]> {
    logger.debug(
      { tournamentId },
      "InMemoryBracketRepository.findRegistrationsByTournamentId",
    );
    const result: RegistrationRecord[] = [];
    for (const registration of this.store.registrations.values()) {
      if (registration.tournamentId === tournamentId) {
        result.push({ ...registration });
      }
    }
    return result.sort(
      (a, b) => a.registeredAt.getTime() - b.registeredAt.getTime(),
    );
  }

  async createBracketAndStartTournament(
    tournamentId: string,
    matches: CreateMatchInput[],
  ): Promise<MatchRecord[]> {
    const tournament = this.store.tournaments.get(tournamentId);
    if (!tournament) {
      throw new Error(`Tournament ${tournamentId} not found in memory store`);
    }

    const created: MatchRecord[] = matches.map((input) => ({
      id: randomUUID(),
      tournamentId: input.tournamentId,
      player1Id: input.player1Id,
      player2Id: input.player2Id,
      scorePlayer1: null,
      scorePlayer2: null,
      status: input.status,
      round: input.round,
    }));

    for (const match of created) {
      this.store.matches.set(match.id, match);
    }

    tournament.status = "in_progress";
    this.store.tournaments.set(tournamentId, tournament);

    logger.info(
      { tournamentId, matchesCreated: created.length },
      "InMemoryBracketRepository.createBracketAndStartTournament",
    );
    return created.map((match) => ({ ...match }));
  }

  async findBracketViewByTournamentId(
    tournamentId: string,
  ): Promise<BracketView | null> {
    logger.debug(
      { tournamentId },
      "InMemoryBracketRepository.findBracketViewByTournamentId",
    );
    const tournament = this.store.tournaments.get(tournamentId);
    if (!tournament) {
      return null;
    }

    const matches: BracketMatchView[] = [];
    for (const match of this.store.matches.values()) {
      if (match.tournamentId !== tournamentId) {
        continue;
      }

      matches.push({
        id: match.id,
        tournamentId: match.tournamentId,
        round: match.round,
        status: match.status,
        scorePlayer1: match.scorePlayer1,
        scorePlayer2: match.scorePlayer2,
        player1: this.resolvePlayer(match.player1Id),
        player2: this.resolvePlayer(match.player2Id),
      });
    }

    matches.sort(
      (a, b) =>
        (a.round ?? Number.MAX_SAFE_INTEGER) -
        (b.round ?? Number.MAX_SAFE_INTEGER),
    );

    return {
      tournamentId: tournament.id,
      title: tournament.title,
      status: tournament.status,
      matches,
    };
  }

  private resolvePlayer(userId: string): BracketPlayer {
    const user = this.store.users.get(userId);
    return {
      id: userId,
      email: user?.email ?? "",
      name: user?.name ?? null,
    };
  }
}
