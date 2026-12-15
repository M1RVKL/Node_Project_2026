export interface TournamentRecord {
  id: string;
  title: string;
  maxPlayers: number;
  currentPlayers: number;
  status: string;
  createdAt: Date;
}

export interface RegistrationRecord {
  id: string;
  tournamentId: string;
  userId: string;
  registeredAt: Date;
}

export interface MatchRecord {
  id: string;
  tournamentId: string;
  player1Id: string;
  player2Id: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  status: string;
  round: number | null;
  bracketPosition?: number | null;
}

export interface BracketPlayer {
  id: string;
  email: string;
  name: string | null;
}

export interface BracketMatchView {
  id: string;
  tournamentId: string;
  round: number | null;
  bracketPosition?: number | null;
  status: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  player1: BracketPlayer;
  player2: BracketPlayer;
}

export interface GeneratedBracketResult {
  tournamentId: string;
  status: string;
  matches: MatchRecord[];
}

export interface BracketView {
  tournamentId: string;
  title: string;
  status: string;
  matches: BracketMatchView[];
}

export interface CreateMatchInput {
  tournamentId: string;
  player1Id: string;
  player2Id: string;
  round: number;
  status: string;
}

export interface IBracketRepository {
  findTournamentById(tournamentId: string): Promise<TournamentRecord | null>;
  countMatchesByTournamentId(tournamentId: string): Promise<number>;
  findRegistrationsByTournamentId(
    tournamentId: string,
  ): Promise<RegistrationRecord[]>;
  createBracketAndStartTournament(
    tournamentId: string,
    matches: CreateMatchInput[],
  ): Promise<MatchRecord[]>;
  findBracketViewByTournamentId(
    tournamentId: string,
  ): Promise<BracketView | null>;
}
