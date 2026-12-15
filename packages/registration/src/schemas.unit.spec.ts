import { describe, expect, it } from "vitest";
import {
  createTournamentBodySchema,
  listTournamentsQuerySchema,
  tournamentIdParamsSchema,
  tournamentStatusSchema,
  userIdSchema,
} from "./schemas.js";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("registration schemas", () => {
  describe("tournamentStatusSchema", () => {
    it.each(["pending", "active", "completed", "cancelled"] as const)(
      "accepts valid status '%s'",
      (status) => {
        expect(tournamentStatusSchema.parse(status)).toBe(status);
      },
    );

    it("rejects unknown status", () => {
      expect(tournamentStatusSchema.safeParse("draft").success).toBe(false);
    });
  });

  describe("createTournamentBodySchema", () => {
    it("accepts valid payload and trims title", () => {
      const parsed = createTournamentBodySchema.parse({
        title: "  Autumn Cup  ",
        maxPlayers: 8,
      });

      expect(parsed).toEqual({
        title: "Autumn Cup",
        maxPlayers: 8,
      });
    });

    it("rejects title that is too short or too long", () => {
      expect(
        createTournamentBodySchema.safeParse({ title: "A", maxPlayers: 4 })
          .success,
      ).toBe(false);
      expect(
        createTournamentBodySchema.safeParse({
          title: "X".repeat(150),
          maxPlayers: 4,
        }).success,
      ).toBe(false);
    });

    it("rejects invalid maxPlayers values", () => {
      expect(
        createTournamentBodySchema.safeParse({ title: "Cup", maxPlayers: 1 })
          .success,
      ).toBe(false);
      expect(
        createTournamentBodySchema.safeParse({ title: "Cup", maxPlayers: 300 })
          .success,
      ).toBe(false);
      expect(
        createTournamentBodySchema.safeParse({ title: "Cup", maxPlayers: 4.5 })
          .success,
      ).toBe(false);
    });
  });

  describe("listTournamentsQuerySchema", () => {
    it("allows omitted status and valid status", () => {
      expect(listTournamentsQuerySchema.parse({})).toEqual({});
      expect(listTournamentsQuerySchema.parse({ status: "pending" })).toEqual({
        status: "pending",
      });
    });

    it("rejects invalid status filter", () => {
      expect(
        listTournamentsQuerySchema.safeParse({ status: "archived" }).success,
      ).toBe(false);
    });
  });

  describe("tournamentIdParamsSchema", () => {
    it("validates UUID param", () => {
      expect(tournamentIdParamsSchema.parse({ id: VALID_UUID })).toEqual({
        id: VALID_UUID,
      });
      expect(
        tournamentIdParamsSchema.safeParse({ id: "not-a-uuid" }).success,
      ).toBe(false);
    });
  });

  describe("userIdSchema", () => {
    it("validates UUID header value and returns descriptive error message", () => {
      expect(userIdSchema.parse(VALID_UUID)).toBe(VALID_UUID);

      const invalid = userIdSchema.safeParse("bad-id");
      expect(invalid.success).toBe(false);
      if (!invalid.success) {
        expect(invalid.error.issues[0]?.message).toBe(
          "x-user-id header must be a valid UUID",
        );
      }
    });
  });
});
