export type SetScore = {
  player1: number;
  player2: number;
};

export type ScoreValidationResult = {
  valid: boolean;
  error?: string;
};

type MatchEvaluation =
  | { valid: true; winner: "player1" | "player2" }
  | { valid: false; error: string };

export function validateSetScore(set: SetScore): ScoreValidationResult {
  if (
    !Number.isInteger(set.player1) ||
    !Number.isInteger(set.player2) ||
    set.player1 < 0 ||
    set.player2 < 0
  ) {
    return {
      valid: false,
      error: "Scores must be non-negative integers",
    };
  }

  if (set.player1 === set.player2) {
    return {
      valid: false,
      error: "A set cannot end in a draw",
    };
  }

  const high = Math.max(set.player1, set.player2);
  const low = Math.min(set.player1, set.player2);

  if (high < 11 || high - low < 2) {
    return {
      valid: false,
      error: "A player must reach at least 11 points and win by 2",
    };
  }

  if (high > 11 && high - low > 2) {
    return {
      valid: false,
      error: "In overtime past 10:10, a set must be won by exactly 2 points",
    };
  }

  return { valid: true };
}

function evaluateMatchScore(sets: SetScore[]): MatchEvaluation {
  if (!Array.isArray(sets) || sets.length === 0) {
    return {
      valid: false,
      error: "At least one set is required",
    };
  }

  let player1Wins = 0;
  let player2Wins = 0;

  for (const set of sets) {
    if (player1Wins === 2 || player2Wins === 2) {
      return {
        valid: false,
        error:
          "Match cannot contain extra sets after a player has already won 2 sets",
      };
    }

    const result = validateSetScore(set);

    if (!result.valid) {
      return {
        valid: false,
        error: result.error as string,
      };
    }

    if (set.player1 > set.player2) {
      player1Wins++;
    } else {
      player2Wins++;
    }
  }

  if (player1Wins < 2 && player2Wins < 2) {
    return {
      valid: false,
      error: "A best-of-three match must have a winner",
    };
  }

  return {
    valid: true,
    winner: player1Wins === 2 ? "player1" : "player2",
  };
}

export function validateMatchScore(sets: SetScore[]): ScoreValidationResult {
  const evaluation = evaluateMatchScore(sets);

  if (!evaluation.valid) {
    return {
      valid: false,
      error: evaluation.error,
    };
  }

  return { valid: true };
}

export function getMatchWinner(sets: SetScore[]): "player1" | "player2" | null {
  const evaluation = evaluateMatchScore(sets);

  if (!evaluation.valid) {
    return null;
  }

  return evaluation.winner;
}
