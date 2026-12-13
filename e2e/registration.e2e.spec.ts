import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

interface UserResponse {
  id: string;
  email: string;
  name?: string | null;
}

interface TournamentResponse {
  id: string;
  title: string;
  maxPlayers: number;
  currentPlayers: number;
  status: string;
}

interface TournamentDetailsResponse extends TournamentResponse {
  registrations: Array<{
    id: string;
    tournamentId: string;
    userId: string;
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

async function createUser(
  request: APIRequestContext,
  label: string,
): Promise<UserResponse> {
  const response = await request.post("/users", {
    data: {
      email: `e2e-reg-${label}-${randomUUID()}@test.local`,
      name: `E2E Player ${label}`,
    },
  });

  expect(response.status()).toBe(201);
  return (await response.json()) as UserResponse;
}

test.describe("Registration E2E flow", () => {
  test("completes full lifecycle: create tournament, fill slots, reject overflow, cancel, and re-register", async ({
    request,
  }) => {
    const [player1, player2, player3] = await Promise.all([
      createUser(request, "p1"),
      createUser(request, "p2"),
      createUser(request, "p3"),
    ]);

    // 1. Create tournament with capacity 2
    const createRes = await request.post("/tournaments", {
      headers: { "x-business-process-id": "bp-e2e-create" },
      data: {
        title: `E2E Cup ${randomUUID().slice(0, 8)}`,
        maxPlayers: 2,
      },
    });
    expect(createRes.status()).toBe(201);
    expect(createRes.headers()["x-business-process-id"]).toBe("bp-e2e-create");

    const tournament = (await createRes.json()) as TournamentResponse;
    expect(tournament.status).toBe("pending");
    expect(tournament.currentPlayers).toBe(0);

    // 2. Verify tournament is listed under pending filter
    const listRes = await request.get("/tournaments?status=pending");
    expect(listRes.status()).toBe(200);
    const listBody = (await listRes.json()) as { items: TournamentResponse[] };
    expect(listBody.items.some((item) => item.id === tournament.id)).toBe(true);

    // 3. Register player1 -> 201
    const reg1 = await request.post(`/tournaments/${tournament.id}/register`, {
      headers: {
        "x-user-id": player1.id,
        "x-business-process-id": "bp-e2e-reg-1",
      },
    });
    expect(reg1.status()).toBe(201);
    expect(reg1.headers()["x-business-process-id"]).toBe("bp-e2e-reg-1");

    // 4. Duplicate registration by player1 -> 409
    const dupReg = await request.post(
      `/tournaments/${tournament.id}/register`,
      {
        headers: {
          "x-user-id": player1.id,
          "x-business-process-id": "bp-e2e-dup",
        },
      },
    );
    expect(dupReg.status()).toBe(409);
    const dupBody = (await dupReg.json()) as ErrorResponse;
    expect(dupBody.error).toMatchObject({
      code: "CONFLICT",
      businessProcessId: "bp-e2e-dup",
    });

    // 5. Register player2 -> 201 (fills 2/2 slots)
    const reg2 = await request.post(`/tournaments/${tournament.id}/register`, {
      headers: { "x-user-id": player2.id },
    });
    expect(reg2.status()).toBe(201);

    // 6. Overflow registration by player3 -> 409
    const overflowReg = await request.post(
      `/tournaments/${tournament.id}/register`,
      {
        headers: { "x-user-id": player3.id },
      },
    );
    expect(overflowReg.status()).toBe(409);
    const overflowBody = (await overflowReg.json()) as ErrorResponse;
    expect(overflowBody.error.code).toBe("CONFLICT");
    expect(overflowBody.error.message).toContain("maximum capacity");

    // 7. Cancel player1 registration -> 204
    const cancelRes = await request.delete(
      `/tournaments/${tournament.id}/register`,
      {
        headers: { "x-user-id": player1.id },
      },
    );
    expect(cancelRes.status()).toBe(204);

    // 8. Register player3 into freed slot -> 201
    const reg3 = await request.post(`/tournaments/${tournament.id}/register`, {
      headers: { "x-user-id": player3.id },
    });
    expect(reg3.status()).toBe(201);

    // 9. Verify final tournament state in PostgreSQL via GET /tournaments/:id
    const detailsRes = await request.get(`/tournaments/${tournament.id}`);
    expect(detailsRes.status()).toBe(200);
    const details = (await detailsRes.json()) as TournamentDetailsResponse;

    expect(details.currentPlayers).toBe(2);
    expect(details.registrations).toHaveLength(2);
    const registeredUserIds = details.registrations.map((r) => r.userId);
    expect(registeredUserIds).toContain(player2.id);
    expect(registeredUserIds).toContain(player3.id);
    expect(registeredUserIds).not.toContain(player1.id);
  });

  test("returns consistent error contract over HTTP for 400, 401, and 404", async ({
    request,
  }) => {
    const createRes = await request.post("/tournaments", {
      data: {
        title: `E2E Errors ${randomUUID().slice(0, 8)}`,
        maxPlayers: 4,
      },
    });
    expect(createRes.status()).toBe(201);
    const tournament = (await createRes.json()) as TournamentResponse;

    // 400 Validation error
    const badRes = await request.post("/tournaments", {
      headers: { "x-business-process-id": "bp-e2e-400" },
      data: { title: "A", maxPlayers: 1 },
    });
    expect(badRes.status()).toBe(400);
    expect(((await badRes.json()) as ErrorResponse).error).toMatchObject({
      code: "VALIDATION_ERROR",
      businessProcessId: "bp-e2e-400",
    });

    // 401 Missing x-user-id
    const unauthRes = await request.post(
      `/tournaments/${tournament.id}/register`,
      {
        headers: { "x-business-process-id": "bp-e2e-401" },
      },
    );
    expect(unauthRes.status()).toBe(401);
    expect(((await unauthRes.json()) as ErrorResponse).error).toMatchObject({
      code: "UNAUTHORIZED",
      businessProcessId: "bp-e2e-401",
    });

    // 404 Non-existent tournament
    const notFoundRes = await request.get(`/tournaments/${randomUUID()}`, {
      headers: { "x-business-process-id": "bp-e2e-404" },
    });
    expect(notFoundRes.status()).toBe(404);
    expect(((await notFoundRes.json()) as ErrorResponse).error).toMatchObject({
      code: "NOT_FOUND",
      businessProcessId: "bp-e2e-404",
    });
  });
});
