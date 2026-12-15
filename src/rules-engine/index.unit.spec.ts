import { describe, expect, it } from "vitest";
import {
  getMatchWinner,
  validateMatchScore,
  validateSetScore,
} from "./index.js";

describe("Rules Engine", () => {
  describe("validateSetScore", () => {
    it.each([
      [{ player1: 11, player2: 0 }],
      [{ player1: 11, player2: 9 }],
      [{ player1: 12, player2: 10 }],
      [{ player1: 15, player2: 13 }],
      [{ player1: 0, player2: 11 }],
    ])("accepts valid set score %o", (score) => {
      expect(validateSetScore(score).valid).toBe(true);
    });

    it.each([
      [{ player1: -1, player2: 11 }],
      [{ player1: 11, player2: -1 }],
      [{ player1: 10.5, player2: 5 }],
      [{ player1: 11, player2: 9.5 }],
      [{ player1: 11.5, player2: 0 }],
      [{ player1: 12, player2: 0.5 }],
      [{ player1: 10, player2: 10 }],
      [{ player1: 11, player2: 10 }],
      [{ player1: 9, player2: 0 }],
    ])("rejects invalid set score %o", (score) => {
      expect(validateSetScore(score).valid).toBe(false);
    });

    it("returns an error for invalid numeric values", () => {
      expect(validateSetScore({ player1: -1, player2: 5 }).error).toBe(
        "Scores must be non-negative integers",
      );
    });

    it("returns an error when a set ends in a draw", () => {
      expect(validateSetScore({ player1: 10, player2: 10 }).error).toBe(
        "A set cannot end in a draw",
      );
    });

    it("returns an error when the winner has not won by 2 points", () => {
      expect(validateSetScore({ player1: 11, player2: 10 }).error).toBe(
        "A player must reach at least 11 points and win by 2",
      );
    });
  });

  describe("validateMatchScore", () => {
    it("accepts a match containing valid sets", () => {
      expect(
        validateMatchScore([
          { player1: 11, player2: 7 },
          { player1: 9, player2: 11 },
          { player1: 12, player2: 10 },
        ]).valid,
      ).toBe(true);
    });

    it("rejects an empty list of sets", () => {
      expect(validateMatchScore([])).toEqual({
        valid: false,
        error: "At least one set is required",
      });
    });

    it("rejects invalid score in any set", () => {
      expect(
        validateMatchScore([
          { player1: 11, player2: 7 },
          { player1: 11, player2: 10 },
        ]).valid,
      ).toBe(false);
    });

    it("rejects a value that is not an array", () => {
      expect(validateMatchScore(null as never).valid).toBe(false);
    });
  });

  describe("getMatchWinner", () => {
    it("returns player1 when player1 wins 2 sets", () => {
      expect(
        getMatchWinner([
          { player1: 11, player2: 7 },
          { player1: 11, player2: 9 },
        ]),
      ).toBe("player1");
    });

    it("returns player2 when player2 wins 2 sets", () => {
      expect(
        getMatchWinner([
          { player1: 8, player2: 11 },
          { player1: 9, player2: 11 },
        ]),
      ).toBe("player2");
    });

    it("returns player1 when player1 wins 2:1", () => {
      expect(
        getMatchWinner([
          { player1: 11, player2: 8 },
          { player1: 7, player2: 11 },
          { player1: 11, player2: 9 },
        ]),
      ).toBe("player1");
    });

    it("returns null when the match is not finished", () => {
      expect(getMatchWinner([{ player1: 11, player2: 8 }])).toBeNull();
    });

    it("returns null for invalid scores", () => {
      expect(getMatchWinner([{ player1: 11, player2: 10 }])).toBeNull();
    });

    it("returns null when any set has an invalid score", () => {
      expect(
        getMatchWinner([
          { player1: 11, player2: 10 },
          { player1: 11, player2: 7 },
          { player1: 11, player2: 8 },
        ]),
      ).toBeNull();
    });
  });
});
