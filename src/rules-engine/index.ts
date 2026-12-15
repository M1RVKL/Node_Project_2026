export type SetScore = {
  player1: number;
  player2: number;
};

export type ScoreValidationResult = {
  valid: boolean;
  error?: string;
};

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

  return { valid: true };
}

export function validateMatchScore(sets: SetScore[]): ScoreValidationResult {
  if (!Array.isArray(sets) || sets.length === 0) {
    return {
      valid: false,
      error: "At least one set is required",
    };
  }

  for (const set of sets) {
    const result = validateSetScore(set);

    if (!result.valid) {
      return result;
    }
  }

  return { valid: true };
}

export function getMatchWinner(sets: SetScore[]): "player1" | "player2" | null {
  if (!validateMatchScore(sets).valid) {
    return null;
  }

  let player1Wins = 0;
  let player2Wins = 0;

  for (const set of sets) {
    if (set.player1 > set.player2) {
      player1Wins++;
    } else {
      player2Wins++;
    }

    if (player1Wins === 2) {
      return "player1";
    }

    if (player2Wins === 2) {
      return "player2";
    }
  }

  return null;
}
