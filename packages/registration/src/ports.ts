export const DEFAULT_TOURNAMENTS_LIMIT = 50;
export const MAX_TOURNAMENTS_LIMIT = 100;

export type TournamentStatus = "pending" | "active" | "completed" | "cancelled";

export interface ListTournamentsFilter {
  status?: TournamentStatus;
  limit?: number;
  offset?: number;
}

export interface Tournament {
  id: string;
  title: string;
  maxPlayers: number;
  currentPlayers: number;
  status: TournamentStatus;
  createdAt: Date;
}

export interface Registration {
  id: string;
  tournamentId: string;
  userId: string;
  registeredAt: Date;
}

export interface TournamentDetails extends Tournament {
  registrations: Registration[];
}

export interface CreateTournamentData {
  title: string;
  maxPlayers: number;
}

export type TournamentRuleCheck = (
  tournament: TournamentDetails | null,
) => void;

export interface TournamentRepository {
  create(data: CreateTournamentData): Promise<Tournament>;
  findAll(filter?: ListTournamentsFilter): Promise<Tournament[]>;
  findById(id: string): Promise<TournamentDetails | null>;
  registerPlayer(
    tournamentId: string,
    userId: string,
    validate: TournamentRuleCheck,
  ): Promise<Registration>;
  cancelRegistration(
    tournamentId: string,
    userId: string,
    validate: TournamentRuleCheck,
  ): Promise<void>;
}

export interface RegistrationLogger {
  info(bindings: Record<string, unknown>, message: string): void;
}

export interface RegistrationUserContext {
  getCurrentUserId(): string | undefined;
}

export interface IdGenerator {
  nextId(): string;
}

export interface Clock {
  now(): Date;
}

export interface TournamentServiceDeps {
  repository: TournamentRepository;
  userContext: RegistrationUserContext;
  logger?: RegistrationLogger;
}

export interface InMemoryTournamentRepositoryDeps {
  idGenerator?: IdGenerator;
  clock?: Clock;
}
