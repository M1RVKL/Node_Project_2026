import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../app.js";
import {
  createSeededInMemoryStore,
  SEED_IDS,
} from "../shared/inMemoryStore.js";

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    businessProcessId: string;
    details: unknown;
  };
}

describe("Users routes (memory mode)", () => {
  it("POST /users returns 201 and creates a user", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "POST",
      url: "/users",
      payload: {
        email: "new.player@example.com",
        name: "New Player",
      },
    });

    assert.equal(response.statusCode, 201);
    const body = response.json() as {
      id: string;
      email: string;
      name: string | null;
      createdAt: string;
    };
    assert.equal(typeof body.id, "string");
    assert.equal(body.email, "new.player@example.com");
    assert.equal(body.name, "New Player");
    assert.equal(typeof body.createdAt, "string");
  });

  it("POST /users returns 400 VALIDATION_ERROR with businessProcessId on invalid email", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "POST",
      url: "/users",
      headers: {
        "x-request-id": "bp-invalid-email",
      },
      payload: {
        email: "not-an-email",
        name: "Bad Email",
      },
    });

    assert.equal(response.statusCode, 400);
    const body = response.json() as ErrorResponseBody;
    assert.equal(body.error.code, "VALIDATION_ERROR");
    assert.equal(body.error.businessProcessId, "bp-invalid-email");
    assert.ok(Array.isArray(body.error.details));
  });

  it("POST /users returns 409 CONFLICT with businessProcessId on duplicate email", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "POST",
      url: "/users",
      headers: {
        "x-request-id": "bp-duplicate-email",
      },
      payload: {
        email: "alice@example.com",
        name: "Duplicate Alice",
      },
    });

    assert.equal(response.statusCode, 409);
    const body = response.json() as ErrorResponseBody;
    assert.equal(body.error.code, "CONFLICT");
    assert.equal(body.error.businessProcessId, "bp-duplicate-email");
    assert.equal(body.error.details, null);
  });

  it("GET /users/:id/stats returns 200 with accurate wins, losses, and winRate", async () => {
    const store = createSeededInMemoryStore();
    // Add a pending match and a completed match with null scores to ensure both are ignored
    store.matches.set("30000000-0000-4000-8000-000000000099", {
      id: "30000000-0000-4000-8000-000000000099",
      tournamentId: SEED_IDS.tournaments.pending,
      player1Id: SEED_IDS.users.alice,
      player2Id: SEED_IDS.users.bob,
      scorePlayer1: null,
      scorePlayer2: null,
      status: "pending",
      round: 1,
    });
    store.matches.set("30000000-0000-4000-8000-000000000098", {
      id: "30000000-0000-4000-8000-000000000098",
      tournamentId: SEED_IDS.tournaments.completed,
      player1Id: SEED_IDS.users.charlie,
      player2Id: SEED_IDS.users.diana,
      scorePlayer1: 11,
      scorePlayer2: null,
      status: "completed",
      round: 3,
    });

    const app = buildApp({ storageMode: "memory", store });

    const aliceResponse = await app.inject({
      method: "GET",
      url: `/users/${SEED_IDS.users.alice}/stats`,
    });

    assert.equal(aliceResponse.statusCode, 200);
    assert.deepEqual(aliceResponse.json(), {
      userId: SEED_IDS.users.alice,
      email: "alice@example.com",
      name: "Alice",
      tournamentsParticipated: 2,
      matchesPlayed: 2,
      wins: 2,
      losses: 0,
      winRate: 1,
    });

    const charlieResponse = await app.inject({
      method: "GET",
      url: `/users/${SEED_IDS.users.charlie}/stats`,
    });

    assert.equal(charlieResponse.statusCode, 200);
    assert.deepEqual(charlieResponse.json(), {
      userId: SEED_IDS.users.charlie,
      email: "charlie@example.com",
      name: "Charlie",
      tournamentsParticipated: 2,
      matchesPlayed: 2,
      wins: 1,
      losses: 1,
      winRate: 0.5,
    });
  });

  it("GET /users/:id/stats returns 400 VALIDATION_ERROR on invalid UUID", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "GET",
      url: "/users/not-a-uuid/stats",
      headers: {
        "x-request-id": "bp-invalid-uuid",
      },
    });

    assert.equal(response.statusCode, 400);
    const body = response.json() as ErrorResponseBody;
    assert.equal(body.error.code, "VALIDATION_ERROR");
    assert.equal(body.error.businessProcessId, "bp-invalid-uuid");
    assert.ok(Array.isArray(body.error.details));
  });

  it("GET /users/:id/stats returns 404 NOT_FOUND for non-existent user", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "GET",
      url: "/users/99999999-9999-4999-8999-999999999999/stats",
      headers: {
        "x-request-id": "bp-missing-user",
      },
    });

    assert.equal(response.statusCode, 404);
    const body = response.json() as ErrorResponseBody;
    assert.equal(body.error.code, "NOT_FOUND");
    assert.equal(body.error.businessProcessId, "bp-missing-user");
    assert.equal(body.error.details, null);
  });
});
