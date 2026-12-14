import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL && existsSync(".env")) {
  process.loadEnvFile(".env");
}

const SEED = 20260501;
const BATCH_SIZE = 2500;
const BASE_TIMESTAMP_MS = Date.UTC(2026, 0, 1, 0, 0, 0);

const USERS_COUNT = 2000;
const ACTIVE_TOURNAMENTS_COUNT = 250;
const OPEN_TOURNAMENTS_COUNT = 50;
const REGISTRATIONS_PER_ACTIVE_TOURNAMENT = 50;
const MATCHES_PER_ACTIVE_TOURNAMENT = 102;
const SETS_PER_MATCH = 2;
const OPEN_TOURNAMENT_MAX_PLAYERS = 5000;

const META_OUTPUT_PATH = resolve(process.cwd(), "reports/load/seed-meta.json");

interface SeedMeta {
  seededAt: string;
  seed: number;
  activeTournamentIds: string[];
  openTournamentIds: string[];
  userIds: string[];
  counts: {
    users: number;
    tournaments: number;
    activeTournaments: number;
    openTournaments: number;
    registrations: number;
    matches: number;
    matchSets: number;
    totalRows: number;
  };
}

function createPrng(initialSeed: number): () => number {
  let state = initialSeed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

function makeDeterministicUuid(namespace: number, index: number): string {
  const part1 = (namespace >>> 0).toString(16).padStart(8, "0");
  const high = Math.floor(index / 0x100000000);
  const low = index >>> 0;
  const part2 = (high & 0xffff).toString(16).padStart(4, "0");
  const part3 = `4${((low >>> 20) & 0xfff).toString(16).padStart(3, "0")}`;
  const part4 = `8${((low >>> 8) & 0xfff).toString(16).padStart(3, "0")}`;
  const part5 = low.toString(16).padStart(12, "0");
  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

async function insertInBatches<T>(
  items: T[],
  insertBatch: (batch: T[]) => Promise<unknown>,
): Promise<void> {
  for (let offset = 0; offset < items.length; offset += BATCH_SIZE) {
    const chunk = items.slice(offset, offset + BATCH_SIZE);
    await insertBatch(chunk);
  }
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set. Export DATABASE_URL or configure .env before running seed-load.",
    );
  }

  const startedAt = performance.now();
  const nextRand = createPrng(SEED);
  const prisma = new PrismaClient();

  try {
    console.log("Clearing existing tables in FK-safe order...");
    await prisma.matchDispute.deleteMany();
    await prisma.matchSet.deleteMany();
    await prisma.idempotencyKey.deleteMany();
    await prisma.match.deleteMany();
    await prisma.registration.deleteMany();
    await prisma.tournament.deleteMany();
    await prisma.user.deleteMany();

    console.log("Generating deterministic dataset...");

    const userIds: string[] = [];
    const usersData = Array.from({ length: USERS_COUNT }, (_, index) => {
      const id = makeDeterministicUuid(1, index + 1);
      userIds.push(id);
      const seq = String(index + 1).padStart(4, "0");
      return {
        id,
        email: `load-user-${seq}@example.com`,
        name: `Load Player ${seq}`,
        createdAt: new Date(BASE_TIMESTAMP_MS + index * 1000),
      };
    });

    const activeTournamentIds: string[] = [];
    const openTournamentIds: string[] = [];
    const tournamentsData: Array<{
      id: string;
      title: string;
      status: string;
      maxPlayers: number;
      currentPlayers: number;
      createdAt: Date;
    }> = [];

    for (let t = 0; t < ACTIVE_TOURNAMENTS_COUNT; t += 1) {
      const id = makeDeterministicUuid(2, t + 1);
      activeTournamentIds.push(id);
      const seq = String(t + 1).padStart(3, "0");
      const status = t < 150 ? "in_progress" : "completed";
      tournamentsData.push({
        id,
        title: `Load Tournament Active #${seq}`,
        status,
        maxPlayers: 64,
        currentPlayers: REGISTRATIONS_PER_ACTIVE_TOURNAMENT,
        createdAt: new Date(BASE_TIMESTAMP_MS + (t + 1) * 60_000),
      });
    }

    for (let t = 0; t < OPEN_TOURNAMENTS_COUNT; t += 1) {
      const id = makeDeterministicUuid(2, ACTIVE_TOURNAMENTS_COUNT + t + 1);
      openTournamentIds.push(id);
      const seq = String(t + 1).padStart(3, "0");
      tournamentsData.push({
        id,
        title: `Load Tournament Open #${seq}`,
        status: "pending",
        maxPlayers: OPEN_TOURNAMENT_MAX_PLAYERS,
        currentPlayers: 0,
        createdAt: new Date(
          BASE_TIMESTAMP_MS + (ACTIVE_TOURNAMENTS_COUNT + t + 1) * 60_000,
        ),
      });
    }

    const registrationsData: Array<{
      id: string;
      tournamentId: string;
      userId: string;
      registeredAt: Date;
    }> = [];

    const matchesData: Array<{
      id: string;
      tournamentId: string;
      status: string;
      player1Id: string;
      player2Id: string;
      round: number;
      scorePlayer1: number | null;
      scorePlayer2: number | null;
    }> = [];

    const matchSetsData: Array<{
      id: string;
      matchId: string;
      setNumber: number;
      player1: number;
      player2: number;
    }> = [];

    let registrationSeq = 0;
    let matchSeq = 0;
    let matchSetSeq = 0;

    for (let t = 0; t < ACTIVE_TOURNAMENTS_COUNT; t += 1) {
      const tournamentId = activeTournamentIds[t];
      const isCompletedTournament = t >= 150;
      const tournamentPlayers: string[] = [];

      for (let r = 0; r < REGISTRATIONS_PER_ACTIVE_TOURNAMENT; r += 1) {
        registrationSeq += 1;
        // 41 is coprime with 2000, guaranteeing distinct users per tournament.
        const userIndex = (t * 37 + r * 41) % USERS_COUNT;
        const userId = userIds[userIndex];
        tournamentPlayers.push(userId);
        registrationsData.push({
          id: makeDeterministicUuid(3, registrationSeq),
          tournamentId,
          userId,
          registeredAt: new Date(
            BASE_TIMESTAMP_MS + (t + 1) * 60_000 + (r + 1) * 1000,
          ),
        });
      }

      for (let m = 0; m < MATCHES_PER_ACTIVE_TOURNAMENT; m += 1) {
        matchSeq += 1;
        const matchId = makeDeterministicUuid(4, matchSeq);

        const p1Offset = m % REGISTRATIONS_PER_ACTIVE_TOURNAMENT;
        const stride =
          1 +
          (Math.floor(m / REGISTRATIONS_PER_ACTIVE_TOURNAMENT) %
            (REGISTRATIONS_PER_ACTIVE_TOURNAMENT - 1));
        const p2Offset =
          (p1Offset + stride) % REGISTRATIONS_PER_ACTIVE_TOURNAMENT;

        const player1Id = tournamentPlayers[p1Offset];
        const player2Id = tournamentPlayers[p2Offset];
        const round = (m % 4) + 1;

        const isCompletedMatch = isCompletedTournament || m < 80;
        const player1Won = nextRand() >= 0.5;
        const scorePlayer1 = isCompletedMatch ? (player1Won ? 2 : 0) : null;
        const scorePlayer2 = isCompletedMatch ? (player1Won ? 0 : 2) : null;
        const status = isCompletedMatch
          ? "completed"
          : m % 2 === 0
            ? "in_progress"
            : "pending";

        matchesData.push({
          id: matchId,
          tournamentId,
          status,
          player1Id,
          player2Id,
          round,
          scorePlayer1,
          scorePlayer2,
        });

        for (let s = 1; s <= SETS_PER_MATCH; s += 1) {
          matchSetSeq += 1;
          const loserPoints = 3 + Math.floor(nextRand() * 7);
          const p1SetScore = isCompletedMatch
            ? player1Won
              ? 11
              : loserPoints
            : s === 1 && status === "in_progress"
              ? 6
              : 0;
          const p2SetScore = isCompletedMatch
            ? player1Won
              ? loserPoints
              : 11
            : s === 1 && status === "in_progress"
              ? 4
              : 0;

          matchSetsData.push({
            id: makeDeterministicUuid(5, matchSetSeq),
            matchId,
            setNumber: s,
            player1: p1SetScore,
            player2: p2SetScore,
          });
        }
      }
    }

    console.log("Inserting users...");
    await insertInBatches(usersData, (data) =>
      prisma.user.createMany({ data }),
    );

    console.log("Inserting tournaments...");
    await insertInBatches(tournamentsData, (data) =>
      prisma.tournament.createMany({ data }),
    );

    console.log("Inserting registrations...");
    await insertInBatches(registrationsData, (data) =>
      prisma.registration.createMany({ data }),
    );

    console.log("Inserting matches...");
    await insertInBatches(matchesData, (data) =>
      prisma.match.createMany({ data }),
    );

    console.log("Inserting match sets...");
    await insertInBatches(matchSetsData, (data) =>
      prisma.matchSet.createMany({ data }),
    );

    const totalRows =
      usersData.length +
      tournamentsData.length +
      registrationsData.length +
      matchesData.length +
      matchSetsData.length;

    const meta: SeedMeta = {
      seededAt: new Date().toISOString(),
      seed: SEED,
      activeTournamentIds,
      openTournamentIds,
      userIds,
      counts: {
        users: usersData.length,
        tournaments: tournamentsData.length,
        activeTournaments: activeTournamentIds.length,
        openTournaments: openTournamentIds.length,
        registrations: registrationsData.length,
        matches: matchesData.length,
        matchSets: matchSetsData.length,
        totalRows,
      },
    };

    mkdirSync(dirname(META_OUTPUT_PATH), { recursive: true });
    writeFileSync(
      META_OUTPUT_PATH,
      `${JSON.stringify(meta, null, 2)}\n`,
      "utf8",
    );

    const elapsedSec = ((performance.now() - startedAt) / 1000).toFixed(2);
    console.log(
      `Seed completed in ${elapsedSec}s — total rows: ${totalRows.toLocaleString("en-US")}`,
    );
    console.log(
      `  users=${meta.counts.users}, tournaments=${meta.counts.tournaments} (active=${meta.counts.activeTournaments}, open=${meta.counts.openTournaments}), registrations=${meta.counts.registrations}, matches=${meta.counts.matches}, match_sets=${meta.counts.matchSets}`,
    );
    console.log(`Metadata saved to ${META_OUTPUT_PATH}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Failed to seed load-test database:", error);
  process.exit(1);
});
