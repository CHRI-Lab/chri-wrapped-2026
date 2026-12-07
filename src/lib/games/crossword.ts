// Sunday Mini scoring: 15 for a clean solve, minus 3 per revealed square, at least 3 when solved.
export const CROSSWORD_MAX = 15;
export const CROSSWORD_PER_REVEAL = 3;
export const CROSSWORD_MIN_SOLVED = 3;

export function crosswordPoints(solved: boolean, reveals: number, skipped: boolean): number {
  if (skipped || !solved) return 0;
  return Math.max(CROSSWORD_MIN_SOLVED, CROSSWORD_MAX - CROSSWORD_PER_REVEAL * reveals);
}
