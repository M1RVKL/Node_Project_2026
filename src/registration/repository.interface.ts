export type TournamentStatus = "pending" | "active" | "completed" | "cancelled";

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
  findAll(status?: TournamentStatus): Promise<Tournament[]>;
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
