import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../app.js";
import { createEmptyInMemoryStore, SEED_IDS } from "../shared/inMemoryStore.js";

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    businessProcessId: string;
    details: unknown;
  };
}

describe("Bracket routes (memory mode)", () => {
  it("POST /tournaments/:id/bracket generates round 1 matches and sets status to in_progress, then rejects duplicate generation with 409", async () => {
    const app = buildApp({ storageMode: "memory" });

    const createResponse = await app.inject({
      method: "POST",
      url: `/tournaments/${SEED_IDS.tournaments.pending}/bracket`,
    });

    assert.equal(createResponse.statusCode, 201);
    const created = createResponse.json() as {
      tournamentId: string;
      status: string;
      matches: Array<{
        id: string;
        tournamentId: string;
        player1Id: string;
        player2Id: string;
        status: string;
        round: number | null;
      }>;
    };

    assert.equal(created.tournamentId, SEED_IDS.tournaments.pending);
    assert.equal(created.status, "in_progress");
    assert.equal(created.matches.length, 2);
    for (const match of created.matches) {
      assert.equal(match.tournamentId, SEED_IDS.tournaments.pending);
      assert.equal(match.round, 1);
      assert.equal(match.status, "pending");
      assert.notEqual(match.player1Id, match.player2Id);
    }

    const duplicateResponse = await app.inject({
      method: "POST",
      url: `/tournaments/${SEED_IDS.tournaments.pending}/bracket`,
      headers: {
        "x-request-id": "bp-duplicate-bracket",
      },
    });

    assert.equal(duplicateResponse.statusCode, 409);
    const errorBody = duplicateResponse.json() as ErrorResponseBody;
    assert.equal(errorBody.error.code, "CONFLICT");
    assert.equal(errorBody.error.businessProcessId, "bp-duplicate-bracket");
    assert.equal(errorBody.error.details, null);
  });

  it("POST /tournaments/:id/bracket returns 400 VALIDATION_ERROR when player count is odd or less than 2", async () => {
    const oddTournamentId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const singleTournamentId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const now = new Date("2026-12-01T10:00:00.000Z");

    const store = createEmptyInMemoryStore();
    store.tournaments.set(oddTournamentId, {
      id: oddTournamentId,
      title: "Odd Players Open",
      maxPlayers: 8,
      currentPlayers: 3,
      status: "pending",
      createdAt: now,
    });
    store.tournaments.set(singleTournamentId, {
      id: singleTournamentId,
      title: "Solo Open",
      maxPlayers: 8,
      currentPlayers: 1,
      status: "pending",
      createdAt: now,
    });

    const userIds = [
      SEED_IDS.users.alice,
      SEED_IDS.users.bob,
      SEED_IDS.users.charlie,
    ];
    userIds.forEach((userId, index) => {
      store.users.set(userId, {
        id: userId,
        email: `player${index}@example.com`,
        name: `Player ${index}`,
        createdAt: now,
      });
      store.registrations.set(`50000000-0000-4000-8000-00000000000${index}`, {
        id: `50000000-0000-4000-8000-00000000000${index}`,
        tournamentId: oddTournamentId,
        userId,
        registeredAt: now,
      });
    });

    store.registrations.set("60000000-0000-4000-8000-000000000001", {
      id: "60000000-0000-4000-8000-000000000001",
      tournamentId: singleTournamentId,
      userId: SEED_IDS.users.alice,
      registeredAt: now,
    });

    const app = buildApp({ storageMode: "memory", store });

    const oddResponse = await app.inject({
      method: "POST",
      url: `/tournaments/${oddTournamentId}/bracket`,
      headers: {
        "x-request-id": "bp-odd-players",
      },
    });
    assert.equal(oddResponse.statusCode, 400);
    const oddError = oddResponse.json() as ErrorResponseBody;
    assert.equal(oddError.error.code, "VALIDATION_ERROR");
    assert.equal(oddError.error.businessProcessId, "bp-odd-players");
    assert.deepEqual(oddError.error.details, { registeredPlayers: 3 });

    const singleResponse = await app.inject({
      method: "POST",
      url: `/tournaments/${singleTournamentId}/bracket`,
      headers: {
        "x-request-id": "bp-single-player",
      },
    });
    assert.equal(singleResponse.statusCode, 400);
    const singleError = singleResponse.json() as ErrorResponseBody;
    assert.equal(singleError.error.code, "VALIDATION_ERROR");
    assert.equal(singleError.error.businessProcessId, "bp-single-player");
    assert.deepEqual(singleError.error.details, { registeredPlayers: 1 });
  });

  it("POST /tournaments/:id/bracket returns 404 NOT_FOUND for non-existent tournament", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "POST",
      url: "/tournaments/99999999-9999-4999-8999-999999999999/bracket",
      headers: {
        "x-request-id": "bp-missing-tournament-post",
      },
    });

    assert.equal(response.statusCode, 404);
    const body = response.json() as ErrorResponseBody;
    assert.equal(body.error.code, "NOT_FOUND");
    assert.equal(body.error.businessProcessId, "bp-missing-tournament-post");
    assert.equal(body.error.details, null);
  });

  it("GET /tournaments/:id/bracket returns 200 with matches sorted by round and populated player details", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "GET",
      url: `/tournaments/${SEED_IDS.tournaments.completed}/bracket`,
    });

    assert.equal(response.statusCode, 200);
    const body = response.json() as {
      tournamentId: string;
      title: string;
      status: string;
      matches: Array<{
        id: string;
        round: number | null;
        status: string;
        player1: { id: string; email: string; name: string | null };
        player2: { id: string; email: string; name: string | null };
      }>;
    };

    assert.equal(body.tournamentId, SEED_IDS.tournaments.completed);
    assert.equal(body.title, "Autumn Cup 2026");
    assert.equal(body.status, "completed");
    assert.equal(body.matches.length, 3);
    assert.deepEqual(
      body.matches.map((m) => m.round),
      [1, 1, 2],
    );
    assert.equal(body.matches[0].player1.email, "alice@example.com");
    assert.equal(body.matches[0].player2.email, "bob@example.com");
    assert.equal(body.matches[2].player1.name, "Alice");
    assert.equal(body.matches[2].player2.name, "Charlie");
  });

  it("GET /tournaments/:id/bracket returns 404 NOT_FOUND for non-existent tournament", async () => {
    const app = buildApp({ storageMode: "memory" });

    const response = await app.inject({
      method: "GET",
      url: "/tournaments/99999999-9999-4999-8999-999999999999/bracket",
      headers: {
        "x-request-id": "bp-missing-tournament-get",
      },
    });

    assert.equal(response.statusCode, 404);
    const body = response.json() as ErrorResponseBody;
    assert.equal(body.error.code, "NOT_FOUND");
    assert.equal(body.error.businessProcessId, "bp-missing-tournament-get");
    assert.equal(body.error.details, null);
  });
});
