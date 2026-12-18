import type { SetScore } from "../rules-engine/index.js";

export interface MatchEntity {
  id: string;
  tournamentId: string;
  player1Id: string;
  player2Id: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  status: string;
  round: number | null;
  bracketPosition: number | null;
}

export interface MatchSetRecord {
  id: string;
  matchId: string;
  setNumber: number;
  player1: number;
  player2: number;
}

export interface MatchDisputeRecord {
  id: string;
  matchId: string;
  reason: string;
  status: string;
  createdAt: Date;
}

export interface IdempotencyKeyRecord {
  id: string;
  key: string;
  userId: string;
  matchId: string;
  responsePayload: unknown;
  status: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface MatchWithSets extends MatchEntity {
  sets: MatchSetRecord[];
}

export interface MatchDetails extends MatchWithSets {
  disputes: MatchDisputeRecord[];
}

export interface CanonicalScorePayload {
  sets: SetScore[];
}

export interface SubmitScoreInput {
  matchId: string;
  idempotencyKey: string;
  userId: string;
  sets: SetScore[];
}

export interface SubmitScoreResult {
  message: "Score saved" | "Request already processed";
  match: MatchWithSets;
}

export interface RegisterDisputeResult {
  message: "Dispute registered";
}

export interface CreateIdempotencyKeyInput {
  key: string;
  userId: string;
  matchId: string;
  status: string;
  expiresAt: Date;
}

export interface CreateMatchSetInput {
  setNumber: number;
  player1: number;
  player2: number;
}

export interface CreateNextRoundMatchInput {
  tournamentId: string;
  player1Id: string;
  player2Id: string;
  round: number;
  bracketPosition: number;
  status: string;
}

export interface IMatchTransaction {
  findMatchById(matchId: string): Promise<MatchEntity | null>;
  lockTournament(tournamentId: string): Promise<void>;
  claimPendingMatch(
    matchId: string,
    scorePlayer1: number,
    scorePlayer2: number,
  ): Promise<boolean>;
  findIdempotencyKey(
    key: string,
    userId: string,
    matchId: string,
  ): Promise<IdempotencyKeyRecord | null>;
  createIdempotencyKey(input: CreateIdempotencyKeyInput): Promise<void>;
  completeIdempotencyKey(
    key: string,
    userId: string,
    matchId: string,
    responsePayload: CanonicalScorePayload,
  ): Promise<void>;
  createMatchSets(matchId: string, sets: CreateMatchSetInput[]): Promise<void>;
  findSiblingMatchWithSets(
    tournamentId: string,
    round: number,
    bracketPosition: number,
  ): Promise<MatchWithSets | null>;
  findMatchBySlot(
    tournamentId: string,
    round: number,
    bracketPosition: number,
  ): Promise<MatchEntity | null>;
  createMatch(input: CreateNextRoundMatchInput): Promise<MatchEntity>;
  countNonCompletedMatches(tournamentId: string): Promise<number>;
  completeTournament(tournamentId: string): Promise<void>;
  findMatchWithSetsById(matchId: string): Promise<MatchWithSets | null>;
  createDisputeAndMarkDisputed(matchId: string, reason: string): Promise<void>;
}

export interface IMatchRepository {
  findMatchDetailsById(matchId: string): Promise<MatchDetails | null>;
  findMatchesByTournamentId(
    tournamentId: string,
  ): Promise<MatchWithSets[] | null>;
  runInTransaction<T>(fn: (tx: IMatchTransaction) => Promise<T>): Promise<T>;
}
