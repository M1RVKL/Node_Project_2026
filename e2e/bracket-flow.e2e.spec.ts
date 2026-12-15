import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

if (
  process.env.NODE_ENV !== "test" &&
  !process.env.DATABASE_URL &&
  existsSync(".env")
) {
  process.loadEnvFile(".env");
}

interface CreatedUserResponse {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}

interface CreatedTournamentResponse {
  id: string;
  title: string;
  maxPlayers: number;
  currentPlayers: number;
  status: string;
  createdAt: string;
}

interface RegistrationResponse {
  id: string;
  tournamentId: string;
  userId: string;
  registeredAt: string;
}

interface GeneratedMatchResponse {
  id: string;
  tournamentId: string;
  player1Id: string;
  player2Id: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  status: string;
  round: number | null;
}

interface GeneratedBracketResponse {
  tournamentId: string;
  status: string;
  matches: GeneratedMatchResponse[];
}

interface BracketPlayerResponse {
  id: string;
  email: string;
  name: string | null;
}

interface BracketMatchViewResponse {
  id: string;
  tournamentId: string;
  round: number | null;
  status: string;
  scorePlayer1: number | null;
  scorePlayer2: number | null;
  player1: BracketPlayerResponse;
  player2: BracketPlayerResponse;
}

interface BracketViewResponse {
  tournamentId: string;
  title: string;
  status: string;
  matches: BracketMatchViewResponse[];
}

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    businessProcessId: string;
    details: unknown;
  };
}

test.describe("Bracket E2E flow", () => {
  const prisma = new PrismaClient();
  const createdTournamentIds: string[] = [];
  const createdUserIds: string[] = [];

  test.afterAll(async () => {
    try {
      if (createdTournamentIds.length > 0) {
        await prisma.match.deleteMany({
          where: { tournamentId: { in: createdTournamentIds } },
        });
        await prisma.registration.deleteMany({
          where: { tournamentId: { in: createdTournamentIds } },
        });
        await prisma.tournament.deleteMany({
          where: { id: { in: createdTournamentIds } },
        });
      }

      if (createdUserIds.length > 0) {
        await prisma.match.deleteMany({
          where: {
            OR: [
              { player1Id: { in: createdUserIds } },
              { player2Id: { in: createdUserIds } },
            ],
          },
        });
        await prisma.registration.deleteMany({
          where: { userId: { in: createdUserIds } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: createdUserIds } },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  test("creates 4 users, creates tournament, registers players, generates and views bracket, rejects duplicate generation", async ({
    request,
  }) => {
    const suffix = randomUUID();
    const createdUsers: CreatedUserResponse[] = [];

    // 1. Create 4 users via POST /users
    for (let index = 1; index <= 4; index += 1) {
      const email = `e2e-player-${index}-${suffix}@example.com`;
      const name = `E2E Player ${index}`;

      const createUserRes = await request.post("/users", {
        data: { email, name },
      });
      expect(createUserRes.status()).toBe(201);

      const user = (await createUserRes.json()) as CreatedUserResponse;
      createdUserIds.push(user.id);
      createdUsers.push(user);

      expect(user.email).toBe(email);
      expect(user.name).toBe(name);
    }

    // 2. Create tournament via POST /tournaments
    const tournamentTitle = `E2E Bracket Cup ${suffix}`;
    const createTournamentRes = await request.post("/tournaments", {
      data: {
        title: tournamentTitle,
        maxPlayers: 4,
      },
    });
    expect(createTournamentRes.status()).toBe(201);

    const tournament =
      (await createTournamentRes.json()) as CreatedTournamentResponse;
    createdTournamentIds.push(tournament.id);

    expect(tournament.title).toBe(tournamentTitle);
    expect(tournament.maxPlayers).toBe(4);
    expect(tournament.status).toBe("pending");

    // 3. Register all 4 users via POST /tournaments/:id/register
    for (const user of createdUsers) {
      const registerRes = await request.post(
        `/tournaments/${tournament.id}/register`,
        {
          headers: {
            "x-user-id": user.id,
          },
        },
      );
      expect(registerRes.status()).toBe(201);

      const registration = (await registerRes.json()) as RegistrationResponse;
      expect(registration.tournamentId).toBe(tournament.id);
      expect(registration.userId).toBe(user.id);
    }

    // 4. Generate bracket via POST /tournaments/:id/bracket
    const generateRes = await request.post(
      `/tournaments/${tournament.id}/bracket`,
    );
    expect(generateRes.status()).toBe(201);

    const generated = (await generateRes.json()) as GeneratedBracketResponse;
    expect(generated.tournamentId).toBe(tournament.id);
    expect(generated.status).toBe("in_progress");
    expect(generated.matches).toHaveLength(2);
    for (const match of generated.matches) {
      expect(match.tournamentId).toBe(tournament.id);
      expect(match.round).toBe(1);
      expect(match.status).toBe("pending");
    }

    // 5. View bracket via GET /tournaments/:id/bracket
    const getBracketRes = await request.get(
      `/tournaments/${tournament.id}/bracket`,
    );
    expect(getBracketRes.status()).toBe(200);

    const bracketView = (await getBracketRes.json()) as BracketViewResponse;
    expect(bracketView.tournamentId).toBe(tournament.id);
    expect(bracketView.title).toBe(tournamentTitle);
    expect(bracketView.status).toBe("in_progress");
    expect(bracketView.matches).toHaveLength(2);

    const usersById = new Map(createdUsers.map((user) => [user.id, user]));
    const matchedPlayerIds: string[] = [];

    for (const match of bracketView.matches) {
      expect(match.round).toBe(1);
      expect(match.player1).toBeTruthy();
      expect(match.player2).toBeTruthy();

      const expectedPlayer1 = usersById.get(match.player1.id);
      const expectedPlayer2 = usersById.get(match.player2.id);

      expect(expectedPlayer1).toBeDefined();
      expect(expectedPlayer2).toBeDefined();
      expect(match.player1.email).toBe(expectedPlayer1?.email);
      expect(match.player1.name).toBe(expectedPlayer1?.name);
      expect(match.player2.email).toBe(expectedPlayer2?.email);
      expect(match.player2.name).toBe(expectedPlayer2?.name);

      matchedPlayerIds.push(match.player1.id, match.player2.id);
    }

    expect([...matchedPlayerIds].sort()).toEqual(
      createdUsers.map((user) => user.id).sort(),
    );

    // 6. Repeat bracket generation -> 409 CONFLICT
    const duplicateGenerateRes = await request.post(
      `/tournaments/${tournament.id}/bracket`,
    );
    expect(duplicateGenerateRes.status()).toBe(409);

    const conflictBody =
      (await duplicateGenerateRes.json()) as ErrorResponseBody;
    expect(conflictBody.error.code).toBe("CONFLICT");
  });
});
