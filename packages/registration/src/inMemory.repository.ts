import { randomUUID } from "node:crypto";
import { RegistrationNotFoundError } from "./errors.js";
import {
  type Clock,
  type CreateTournamentData,
  DEFAULT_TOURNAMENTS_LIMIT,
  type IdGenerator,
  type InMemoryTournamentRepositoryDeps,
  type ListTournamentsFilter,
  type Registration,
  type Tournament,
  type TournamentDetails,
  type TournamentRepository,
  type TournamentRuleCheck,
} from "./ports.js";

const DEFAULT_ID_GENERATOR: IdGenerator = {
  nextId: () => randomUUID(),
};

const DEFAULT_CLOCK: Clock = {
  now: () => new Date(),
};

export class InMemoryTournamentRepository implements TournamentRepository {
  private readonly tournaments = new Map<string, Tournament>();
  private readonly registrations = new Map<string, Registration[]>();
  private readonly idGenerator: IdGenerator;
  private readonly clock: Clock;

  constructor(deps: InMemoryTournamentRepositoryDeps = {}) {
    this.idGenerator = deps.idGenerator ?? DEFAULT_ID_GENERATOR;
    this.clock = deps.clock ?? DEFAULT_CLOCK;
  }

  public async create(data: CreateTournamentData): Promise<Tournament> {
    const tournament: Tournament = {
      id: this.idGenerator.nextId(),
      title: data.title,
      maxPlayers: data.maxPlayers,
      currentPlayers: 0,
      status: "pending",
      createdAt: this.clock.now(),
    };

    this.tournaments.set(tournament.id, tournament);
    this.registrations.set(tournament.id, []);

    return { ...tournament };
  }

  public async findAll(filter?: ListTournamentsFilter): Promise<Tournament[]> {
    const status = filter?.status;
    const limit = filter?.limit ?? DEFAULT_TOURNAMENTS_LIMIT;
    const offset = filter?.offset ?? 0;
    const items: Tournament[] = [];

    for (const tournament of this.tournaments.values()) {
      if (status && tournament.status !== status) {
        continue;
      }

      const list = this.registrations.get(tournament.id) ?? [];
      items.push({
        ...tournament,
        currentPlayers: list.length,
      });
    }

    return items
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);
  }

  public async findById(id: string): Promise<TournamentDetails | null> {
    const tournament = this.tournaments.get(id);
    if (!tournament) {
      return null;
    }

    const list = this.registrations.get(id) ?? [];
    return {
      ...tournament,
      currentPlayers: list.length,
      registrations: [...list],
    };
  }

  public async registerPlayer(
    tournamentId: string,
    userId: string,
    validate: TournamentRuleCheck,
  ): Promise<Registration> {
    const tournament = this.tournaments.get(tournamentId);
    const list = this.registrations.get(tournamentId) ?? [];
    const details: TournamentDetails | null = tournament
      ? { ...tournament, currentPlayers: list.length, registrations: [...list] }
      : null;

    validate(details);
    if (!tournament) {
      throw new RegistrationNotFoundError("Tournament not found");
    }

    const registration: Registration = {
      id: this.idGenerator.nextId(),
      tournamentId,
      userId,
      registeredAt: this.clock.now(),
    };

    list.push(registration);
    this.registrations.set(tournamentId, list);
    tournament.currentPlayers = list.length;

    return registration;
  }

  public async cancelRegistration(
    tournamentId: string,
    userId: string,
    validate: TournamentRuleCheck,
  ): Promise<void> {
    const tournament = this.tournaments.get(tournamentId);
    const list = this.registrations.get(tournamentId) ?? [];
    const details: TournamentDetails | null = tournament
      ? { ...tournament, currentPlayers: list.length, registrations: [...list] }
      : null;

    validate(details);
    if (!tournament) {
      throw new RegistrationNotFoundError("Tournament not found");
    }

    const index = list.findIndex((item) => item.userId === userId);
    if (index === -1) {
      throw new RegistrationNotFoundError("Registration not found");
    }

    list.splice(index, 1);
    tournament.currentPlayers = list.length;
  }
}
