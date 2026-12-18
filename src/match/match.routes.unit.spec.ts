import { describe, expect, it } from "vitest";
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

describe("Match routes (memory mode)", () => {
  it("GET /matches/:id returns 200 with match details and 404 NOT_FOUND with businessProcessId when missing", async () => {
    const app = buildApp({ storageMode: "memory" });

    const okResponse = await app.inject({
      method: "GET",
      url: "/matches/30000000-0000-4000-8000-000000000001",
      headers: {
        "x-business-process-id": "bp-get-match-ok",
      },
    });

    expect(okResponse.statusCode).toBe(200);
    expect(okResponse.headers["x-business-process-id"]).toBe("bp-get-match-ok");
    const match = okResponse.json() as {
      id: string;
      sets: unknown[];
      disputes: unknown[];
    };
    expect(match.id).toBe("30000000-0000-4000-8000-000000000001");
    expect(Array.isArray(match.sets)).toBe(true);
    expect(Array.isArray(match.disputes)).toBe(true);

    const missingResponse = await app.inject({
      method: "GET",
      url: "/matches/non-existent-match",
      headers: {
        "x-business-process-id": "bp-get-match-404",
      },
    });

    expect(missingResponse.statusCode).toBe(404);
    expect(missingResponse.headers["x-business-process-id"]).toBe(
      "bp-get-match-404",
    );
    expect(missingResponse.json() as ErrorResponseBody).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Match not found",
        businessProcessId: "bp-get-match-404",
        details: null,
      },
    });
  });

  it("GET /tournaments/:id/matches returns 200 for existing tournament and 404 for missing tournament", async () => {
    const app = buildApp({ storageMode: "memory" });

    const okResponse = await app.inject({
      method: "GET",
      url: `/tournaments/${SEED_IDS.tournaments.completed}/matches`,
    });

    expect(okResponse.statusCode).toBe(200);
    const matches = okResponse.json() as Array<{
      id: string;
      tournamentId: string;
      sets: unknown[];
    }>;
    expect(matches).toHaveLength(3);
    for (const match of matches) {
      expect(match.tournamentId).toBe(SEED_IDS.tournaments.completed);
      expect(Array.isArray(match.sets)).toBe(true);
    }

    const missingResponse = await app.inject({
      method: "GET",
      url: "/tournaments/non-existent-tournament/matches",
      headers: {
        "x-business-process-id": "bp-missing-tournament",
      },
    });

    expect(missingResponse.statusCode).toBe(404);
    expect(missingResponse.json() as ErrorResponseBody).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Tournament not found",
        businessProcessId: "bp-missing-tournament",
        details: null,
      },
    });
  });

  it("POST /matches/:id/score validates required headers and body shape using unified AppError format", async () => {
    const app = buildApp({ storageMode: "memory" });

    const missingKey = await app.inject({
      method: "POST",
      url: "/matches/30000000-0000-4000-8000-000000000001/score",
      headers: {
        "x-business-process-id": "bp-no-key",
        "x-user-id": SEED_IDS.users.alice,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(missingKey.statusCode).toBe(400);
    expect(missingKey.json() as ErrorResponseBody).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "X-Idempotency-Key is required",
        businessProcessId: "bp-no-key",
        details: null,
      },
    });

    const missingUser = await app.inject({
      method: "POST",
      url: "/matches/30000000-0000-4000-8000-000000000001/score",
      headers: {
        "x-business-process-id": "bp-no-user",
        "x-idempotency-key": "key-1",
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(missingUser.statusCode).toBe(400);
    expect(missingUser.json() as ErrorResponseBody).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "X-User-Id is required",
        businessProcessId: "bp-no-user",
        details: null,
      },
    });

    const invalidBody = await app.inject({
      method: "POST",
      url: "/matches/30000000-0000-4000-8000-000000000001/score",
      headers: {
        "x-business-process-id": "bp-bad-sets",
        "x-idempotency-key": "key-2",
        "x-user-id": SEED_IDS.users.alice,
      },
      payload: {
        sets: [null],
      },
    });
    expect(invalidBody.statusCode).toBe(400);
    expect(invalidBody.json() as ErrorResponseBody).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid set scores",
        businessProcessId: "bp-bad-sets",
        details: null,
      },
    });
  });

  it("POST /matches/:id/score supports save, idempotent replay, conflict, and missing match in memory mode", async () => {
    const store = createSeededInMemoryStore();
    const pendingMatchId = "30000000-0000-4000-8000-000000000010";
    store.matches.set(pendingMatchId, {
      id: pendingMatchId,
      tournamentId: SEED_IDS.tournaments.pending,
      player1Id: SEED_IDS.users.alice,
      player2Id: SEED_IDS.users.bob,
      scorePlayer1: null,
      scorePlayer2: null,
      status: "pending",
      round: 1,
      bracketPosition: 0,
    });

    const app = buildApp({ storageMode: "memory", store });

    const missingMatch = await app.inject({
      method: "POST",
      url: "/matches/missing-id/score",
      headers: {
        "x-business-process-id": "bp-missing-score",
        "x-idempotency-key": "k-missing",
        "x-user-id": SEED_IDS.users.alice,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(missingMatch.statusCode).toBe(404);
    expect(missingMatch.json() as ErrorResponseBody).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Match not found",
        businessProcessId: "bp-missing-score",
        details: null,
      },
    });

    const saved = await app.inject({
      method: "POST",
      url: `/matches/${pendingMatchId}/score`,
      headers: {
        "x-idempotency-key": "k-score-1",
        "x-user-id": SEED_IDS.users.alice,
      },
      payload: {
        sets: [
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ],
      },
    });
    expect(saved.statusCode).toBe(200);
    const savedBody = saved.json() as {
      message: string;
      match: {
        status: string;
        scorePlayer1: number;
        scorePlayer2: number;
        sets: unknown[];
      };
    };
    expect(savedBody.message).toBe("Score saved");
    expect(savedBody.match.status).toBe("completed");
    expect(savedBody.match.scorePlayer1).toBe(2);
    expect(savedBody.match.scorePlayer2).toBe(0);
    expect(savedBody.match.sets).toHaveLength(2);

    const replay = await app.inject({
      method: "POST",
      url: `/matches/${pendingMatchId}/score`,
      headers: {
        "x-idempotency-key": "k-score-1",
        "x-user-id": SEED_IDS.users.alice,
      },
      payload: {
        sets: [
          { player2: 7, player1: 11 },
          { player2: 9, player1: 11 },
        ],
      },
    });
    expect(replay.statusCode).toBe(200);
    expect(replay.json().message).toBe("Request already processed");

    const conflict = await app.inject({
      method: "POST",
      url: `/matches/${pendingMatchId}/score`,
      headers: {
        "x-business-process-id": "bp-idem-conflict",
        "x-idempotency-key": "k-score-1",
        "x-user-id": SEED_IDS.users.alice,
      },
      payload: {
        sets: [
          { player1: 11, player2: 5 },
          { player1: 11, player2: 6 },
        ],
      },
    });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json() as ErrorResponseBody).toEqual({
      error: {
        code: "CONFLICT",
        message: "Idempotency key conflict",
        businessProcessId: "bp-idem-conflict",
        details: null,
      },
    });
  });

  it("POST /matches/:id/dispute registers dispute with 201 and validates reason and match existence", async () => {
    const store = createSeededInMemoryStore();
    const matchId = "30000000-0000-4000-8000-000000000020";
    store.matches.set(matchId, {
      id: matchId,
      tournamentId: SEED_IDS.tournaments.pending,
      player1Id: SEED_IDS.users.alice,
      player2Id: SEED_IDS.users.bob,
      scorePlayer1: null,
      scorePlayer2: null,
      status: "pending",
      round: 1,
      bracketPosition: 0,
    });

    const app = buildApp({ storageMode: "memory", store });

    const blankReason = await app.inject({
      method: "POST",
      url: `/matches/${matchId}/dispute`,
      headers: {
        "x-business-process-id": "bp-blank-dispute",
      },
      payload: { reason: "   " },
    });
    expect(blankReason.statusCode).toBe(400);
    expect(blankReason.json() as ErrorResponseBody).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Dispute reason is required",
        businessProcessId: "bp-blank-dispute",
        details: null,
      },
    });

    const missingMatch = await app.inject({
      method: "POST",
      url: "/matches/missing-match/dispute",
      headers: {
        "x-business-process-id": "bp-missing-dispute",
      },
      payload: { reason: "Players disagree" },
    });
    expect(missingMatch.statusCode).toBe(404);
    expect(missingMatch.json() as ErrorResponseBody).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Match not found",
        businessProcessId: "bp-missing-dispute",
        details: null,
      },
    });

    const created = await app.inject({
      method: "POST",
      url: `/matches/${matchId}/dispute`,
      payload: { reason: "Players disagree about set 3" },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toEqual({ message: "Dispute registered" });

    const detailsRes = await app.inject({
      method: "GET",
      url: `/matches/${matchId}`,
    });
    expect(detailsRes.statusCode).toBe(200);
    const details = detailsRes.json() as {
      status: string;
      disputes: Array<{ reason: string }>;
    };
    expect(details.status).toBe("disputed");
    expect(details.disputes).toHaveLength(1);
    expect(details.disputes[0]?.reason).toBe("Players disagree about set 3");
  });
});
