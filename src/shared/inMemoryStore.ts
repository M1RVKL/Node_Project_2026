import type {
  MatchRecord,
  RegistrationRecord,
  TournamentRecord,
} from "../bracket/bracket.types.js";
import type {
  IdempotencyKeyRecord,
  MatchDisputeRecord,
  MatchSetRecord,
} from "../match/match.types.js";
import type { UserRecord } from "../users/user.types.js";

export interface InMemoryStore {
  users: Map<string, UserRecord>;
  tournaments: Map<string, TournamentRecord>;
  registrations: Map<string, RegistrationRecord>;
  matches: Map<string, MatchRecord>;
  matchSets: Map<string, MatchSetRecord>;
  matchDisputes: Map<string, MatchDisputeRecord>;
  idempotencyKeys: Map<string, IdempotencyKeyRecord>;
}

export const SEED_IDS = {
  users: {
    alice: "11111111-1111-4111-8111-111111111111",
    bob: "22222222-2222-4222-8222-222222222222",
    charlie: "33333333-3333-4333-8333-333333333333",
    diana: "44444444-4444-4444-8444-444444444444",
  },
  tournaments: {
    pending: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    completed: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  },
} as const;

export function createEmptyInMemoryStore(): InMemoryStore {
  return {
    users: new Map(),
    tournaments: new Map(),
    registrations: new Map(),
    matches: new Map(),
    matchSets: new Map(),
    matchDisputes: new Map(),
    idempotencyKeys: new Map(),
  };
}

/**
 * Creates a pre-seeded in-memory store with valid UUIDs:
 * - 4 players (Alice, Bob, Charlie, Diana)
 * - 1 pending tournament with 4 registrations ready for bracket generation
 * - 1 completed tournament with 4 registrations and 3 completed matches for stats
 */
export function createSeededInMemoryStore(): InMemoryStore {
  const store = createEmptyInMemoryStore();
  const baseDate = new Date("2026-12-01T10:00:00.000Z");

  const users: UserRecord[] = [
    {
      id: SEED_IDS.users.alice,
      email: "alice@example.com",
      name: "Alice",
      createdAt: baseDate,
    },
    {
      id: SEED_IDS.users.bob,
      email: "bob@example.com",
      name: "Bob",
      createdAt: baseDate,
    },
    {
      id: SEED_IDS.users.charlie,
      email: "charlie@example.com",
      name: "Charlie",
      createdAt: baseDate,
    },
    {
      id: SEED_IDS.users.diana,
      email: "diana@example.com",
      name: "Diana",
      createdAt: baseDate,
    },
  ];

  for (const user of users) {
    store.users.set(user.id, user);
  }

  const tournaments: TournamentRecord[] = [
    {
      id: SEED_IDS.tournaments.pending,
      title: "Winter Open 2026",
      maxPlayers: 8,
      currentPlayers: 4,
      status: "pending",
      createdAt: baseDate,
    },
    {
      id: SEED_IDS.tournaments.completed,
      title: "Autumn Cup 2026",
      maxPlayers: 4,
      currentPlayers: 4,
      status: "completed",
      createdAt: baseDate,
    },
  ];

  for (const tournament of tournaments) {
    store.tournaments.set(tournament.id, tournament);
  }

  const registrations: RegistrationRecord[] = [
    {
      id: "10000000-0000-4000-8000-000000000001",
      tournamentId: SEED_IDS.tournaments.pending,
      userId: SEED_IDS.users.alice,
      registeredAt: baseDate,
    },
    {
      id: "10000000-0000-4000-8000-000000000002",
      tournamentId: SEED_IDS.tournaments.pending,
      userId: SEED_IDS.users.bob,
      registeredAt: baseDate,
    },
    {
      id: "10000000-0000-4000-8000-000000000003",
      tournamentId: SEED_IDS.tournaments.pending,
      userId: SEED_IDS.users.charlie,
      registeredAt: baseDate,
    },
    {
      id: "10000000-0000-4000-8000-000000000004",
      tournamentId: SEED_IDS.tournaments.pending,
      userId: SEED_IDS.users.diana,
      registeredAt: baseDate,
    },
    {
      id: "20000000-0000-4000-8000-000000000001",
      tournamentId: SEED_IDS.tournaments.completed,
      userId: SEED_IDS.users.alice,
      registeredAt: baseDate,
    },
    {
      id: "20000000-0000-4000-8000-000000000002",
      tournamentId: SEED_IDS.tournaments.completed,
      userId: SEED_IDS.users.bob,
      registeredAt: baseDate,
    },
    {
      id: "20000000-0000-4000-8000-000000000003",
      tournamentId: SEED_IDS.tournaments.completed,
      userId: SEED_IDS.users.charlie,
      registeredAt: baseDate,
    },
    {
      id: "20000000-0000-4000-8000-000000000004",
      tournamentId: SEED_IDS.tournaments.completed,
      userId: SEED_IDS.users.diana,
      registeredAt: baseDate,
    },
  ];

  for (const registration of registrations) {
    store.registrations.set(registration.id, registration);
  }

  const matches: MatchRecord[] = [
    {
      id: "30000000-0000-4000-8000-000000000001",
      tournamentId: SEED_IDS.tournaments.completed,
      player1Id: SEED_IDS.users.alice,
      player2Id: SEED_IDS.users.bob,
      scorePlayer1: 11,
      scorePlayer2: 7,
      status: "completed",
      round: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000002",
      tournamentId: SEED_IDS.tournaments.completed,
      player1Id: SEED_IDS.users.charlie,
      player2Id: SEED_IDS.users.diana,
      scorePlayer1: 11,
      scorePlayer2: 9,
      status: "completed",
      round: 1,
    },
    {
      id: "30000000-0000-4000-8000-000000000003",
      tournamentId: SEED_IDS.tournaments.completed,
      player1Id: SEED_IDS.users.alice,
      player2Id: SEED_IDS.users.charlie,
      scorePlayer1: 11,
      scorePlayer2: 8,
      status: "completed",
      round: 2,
    },
  ];

  for (const match of matches) {
    store.matches.set(match.id, match);
  }

  return store;
}
