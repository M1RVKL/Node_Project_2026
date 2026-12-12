export interface UserRecord {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
}

export interface CreateUserInput {
  email: string;
  name?: string | null;
}

export interface UserMatchParticipation {
  player1Id: string;
  player2Id: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  status: string;
}

export interface UserWithActivity {
  user: UserRecord;
  tournamentsParticipated: number;
  matches: UserMatchParticipation[];
}

export interface UserStats {
  userId: string;
  email: string;
  name: string | null;
  tournamentsParticipated: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
  findWithActivityById(userId: string): Promise<UserWithActivity | null>;
}
