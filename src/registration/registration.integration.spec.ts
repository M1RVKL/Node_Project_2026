import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { buildApp } from "../app.js";
import { checkDatabaseConnection, prisma } from "../db.js";
import { logger } from "../shared/logger.js";

interface TournamentResponse {
  id: string;
  title: string;
  maxPlayers: number;
  currentPlayers: number;
  status: string;
  createdAt: string;
}

interface TournamentDetailsResponse extends TournamentResponse {
  registrations: Array<{
    id: string;
    tournamentId: string;
    userId: string;
    registeredAt: string;
  }>;
}

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    businessProcessId: string;
    details: unknown;
  };
}

describe("Registration module (PostgreSQL integration)", () => {
  let app: FastifyInstance;
  const createdTournamentIds: string[] = [];
  const createdUserIds: string[] = [];

  async function createTestUser(label: string): Promise<string> {
    const user = await prisma.user.create({
      data: {
        email: `int-${label}-${randomUUID()}@test.local`,
        name: `Test Player ${label}`,
      },
    });
    createdUserIds.push(user.id);
    return user.id;
  }

  async function createTestTournament(
    title: string,
    maxPlayers: number,
  ): Promise<TournamentResponse> {
    const response = await app.inject({
      method: "POST",
      url: "/tournaments",
      payload: { title, maxPlayers },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json<TournamentResponse>();
    createdTournamentIds.push(body.id);
    return body;
  }

  beforeAll(async () => {
    await checkDatabaseConnection();
    app = buildApp({ storageMode: "prisma", prisma });
    await app.ready();
  });

  afterEach(async () => {
    if (createdTournamentIds.length > 0) {
      await prisma.registration.deleteMany({
        where: { tournamentId: { in: createdTournamentIds } },
      });
      await prisma.tournament.deleteMany({
        where: { id: { in: createdTournamentIds } },
      });
      createdTournamentIds.length = 0;
    }

    if (createdUserIds.length > 0) {
      await prisma.registration.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await prisma.$disconnect();
  });

  it("creates, fetches, and filters tournaments in PostgreSQL with businessProcessId tracing", async () => {
    const pendingCup = await createTestTournament("Integration Pending Cup", 8);
    const activeCup = await createTestTournament("Integration Active Cup", 4);

    await prisma.tournament.update({
      where: { id: activeCup.id },
      data: { status: "active" },
    });

    const detailsRes = await app.inject({
      method: "GET",
      url: `/tournaments/${pendingCup.id}`,
      headers: { "x-business-process-id": "bp-int-get-details" },
    });

    expect(detailsRes.statusCode).toBe(200);
    expect(detailsRes.headers["x-business-process-id"]).toBe(
      "bp-int-get-details",
    );
    const details = detailsRes.json<TournamentDetailsResponse>();
    expect(details.id).toBe(pendingCup.id);
    expect(details.currentPlayers).toBe(0);
    expect(details.registrations).toEqual([]);

    const filteredRes = await app.inject({
      method: "GET",
      url: "/tournaments?status=active",
    });

    expect(filteredRes.statusCode).toBe(200);
    const listBody = filteredRes.json<{ items: TournamentResponse[] }>();
    const ids = listBody.items.map((item) => item.id);
    expect(ids).toContain(activeCup.id);
    expect(ids).not.toContain(pendingCup.id);
  });

  it("handles full registration lifecycle: register, reject duplicate, cancel, and re-register another player", async () => {
    const tournament = await createTestTournament("Lifecycle Cup", 2);
    const player1 = await createTestUser("p1");
    const player2 = await createTestUser("p2");

    // 1. Register player1
    const firstReg = await app.inject({
      method: "POST",
      url: `/tournaments/${tournament.id}/register`,
      headers: { "x-user-id": player1 },
    });
    expect(firstReg.statusCode).toBe(201);

    // 2. Duplicate registration by player1 -> 409
    const duplicateReg = await app.inject({
      method: "POST",
      url: `/tournaments/${tournament.id}/register`,
      headers: { "x-user-id": player1 },
    });
    expect(duplicateReg.statusCode).toBe(409);
    expect(duplicateReg.json<ErrorResponse>().error.code).toBe("CONFLICT");

    // 3. Cancel registration -> 204 and decrement currentPlayers in DB
    const cancelRes = await app.inject({
      method: "DELETE",
      url: `/tournaments/${tournament.id}/register`,
      headers: { "x-user-id": player1 },
    });
    expect(cancelRes.statusCode).toBe(204);

    const afterCancel = await prisma.tournament.findUnique({
      where: { id: tournament.id },
    });
    expect(afterCancel?.currentPlayers).toBe(0);

    // 4. Register player2 into freed slot -> 201
    const secondReg = await app.inject({
      method: "POST",
      url: `/tournaments/${tournament.id}/register`,
      headers: { "x-user-id": player2 },
    });
    expect(secondReg.statusCode).toBe(201);

    const finalDetails = await app.inject({
      method: "GET",
      url: `/tournaments/${tournament.id}`,
    });
    const details = finalDetails.json<TournamentDetailsResponse>();
    expect(details.currentPlayers).toBe(1);
    expect(details.registrations).toHaveLength(1);
    expect(details.registrations[0]?.userId).toBe(player2);
  });

  it("maps HTTP/domain errors consistently with businessProcessId (400, 401, 404, 409)", async () => {
    const tournament = await createTestTournament("Error Mapping Cup", 4);
    const player = await createTestUser("err");

    // 400 Validation error
    const badBody = await app.inject({
      method: "POST",
      url: "/tournaments",
      headers: { "x-business-process-id": "bp-int-400" },
      payload: { title: "No", maxPlayers: 1 },
    });
    expect(badBody.statusCode).toBe(400);
    expect(badBody.json<ErrorResponse>().error).toMatchObject({
      code: "VALIDATION_ERROR",
      businessProcessId: "bp-int-400",
    });

    // 401 Missing x-user-id header
    const noUser = await app.inject({
      method: "POST",
      url: `/tournaments/${tournament.id}/register`,
      headers: { "x-business-process-id": "bp-int-401" },
    });
    expect(noUser.statusCode).toBe(401);
    expect(noUser.json<ErrorResponse>().error).toMatchObject({
      code: "UNAUTHORIZED",
      businessProcessId: "bp-int-401",
    });

    // 404 Unknown tournament
    const notFound = await app.inject({
      method: "GET",
      url: `/tournaments/${randomUUID()}`,
    });
    expect(notFound.statusCode).toBe(404);
    expect(notFound.json<ErrorResponse>().error.code).toBe("NOT_FOUND");

    // 409 Closed (non-pending) tournament
    await prisma.tournament.update({
      where: { id: tournament.id },
      data: { status: "active" },
    });
    const closedRes = await app.inject({
      method: "POST",
      url: `/tournaments/${tournament.id}/register`,
      headers: { "x-user-id": player },
    });
    expect(closedRes.statusCode).toBe(409);
    expect(closedRes.json<ErrorResponse>().error.code).toBe("CONFLICT");
  });

  it("prevents race condition via SELECT ... FOR UPDATE under 10 concurrent registrations for 2 slots", async () => {
    const tournament = await createTestTournament("Race Condition Cup", 2);
    const userIds = await Promise.all(
      Array.from({ length: 10 }, (_, idx) => createTestUser(`race-${idx + 1}`)),
    );

    const responses = await Promise.all(
      userIds.map((userId, idx) =>
        app.inject({
          method: "POST",
          url: `/tournaments/${tournament.id}/register`,
          headers: {
            "x-user-id": userId,
            "x-business-process-id": `bp-race-${idx + 1}`,
          },
        }),
      ),
    );

    const createdCount = responses.filter((r) => r.statusCode === 201).length;
    const conflictCount = responses.filter((r) => r.statusCode === 409).length;

    expect(createdCount).toBe(2);
    expect(conflictCount).toBe(8);

    const dbTournament = await prisma.tournament.findUnique({
      where: { id: tournament.id },
    });
    const dbRegistrations = await prisma.registration.count({
      where: { tournamentId: tournament.id },
    });

    expect(dbTournament?.currentPlayers).toBe(2);
    expect(dbRegistrations).toBe(2);
  });

  it("avoids N+1 queries on GET /tournaments by executing exactly 1 DB query for multiple tournaments", async () => {
    const tournaments = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        createTestTournament(`No N+1 Cup #${idx + 1}`, 8),
      ),
    );
    const player = await createTestUser("n-plus-1");

    await app.inject({
      method: "POST",
      url: `/tournaments/${tournaments[0].id}/register`,
      headers: { "x-user-id": player },
    });
    await app.inject({
      method: "POST",
      url: `/tournaments/${tournaments[1].id}/register`,
      headers: { "x-user-id": player },
    });

    const infoSpy = vi.spyOn(logger, "info");
    infoSpy.mockClear();

    const response = await app.inject({
      method: "GET",
      url: "/tournaments",
      headers: { "x-business-process-id": "bp-int-no-n-plus-1" },
    });

    expect(response.statusCode).toBe(200);

    const dbQueryLogs = infoSpy.mock.calls.filter(
      (call) => call[1] === "DB query executed",
    );
    expect(dbQueryLogs).toHaveLength(1);

    const items = response.json<{ items: TournamentResponse[] }>().items;
    const first = items.find((item) => item.id === tournaments[0].id);
    const third = items.find((item) => item.id === tournaments[2].id);
    expect(first?.currentPlayers).toBe(1);
    expect(third?.currentPlayers).toBe(0);
  });
});
