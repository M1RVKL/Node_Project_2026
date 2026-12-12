export type SetScore = {
  player1: number;
  player2: number;
};

export type ScoreValidationResult = {
  valid: boolean;
  error?: string;
};

export function validateSetScore(
  set: SetScore,
): ScoreValidationResult {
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

export function validateMatchScore(
  sets: SetScore[],
): ScoreValidationResult {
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