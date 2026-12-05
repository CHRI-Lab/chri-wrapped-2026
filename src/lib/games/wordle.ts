export type Mark = 'correct' | 'present' | 'absent';

/** Score a guess against the answer with correct duplicate-letter handling. */
export function scoreGuess(guess: string, answer: string): Mark[] {
  const g = guess.toUpperCase(), a = answer.toUpperCase();
  const marks: Mark[] = Array(g.length).fill('absent');
  const remaining: Record<string, number> = {};
  for (let i = 0; i < a.length; i++) {
    if (g[i] === a[i]) marks[i] = 'correct';
    else remaining[a[i]] = (remaining[a[i]] ?? 0) + 1;
  }
  for (let i = 0; i < g.length; i++) {
    if (marks[i] === 'correct') continue;
    if ((remaining[g[i]] ?? 0) > 0) { marks[i] = 'present'; remaining[g[i]]--; }
  }
  return marks;
}

export const isValidGuess = (g: string): boolean => /^[A-Z]{5}$/.test(g.toUpperCase());

/** Points for a puzzle: 7 − guesses used when solved (6 for first try), 0 if failed or skipped. */
export function puzzlePoints(solved: boolean, guessesUsed: number): number {
  return solved && guessesUsed >= 1 && guessesUsed <= 6 ? 7 - guessesUsed : 0;
}

/** Pick puzzle 4: highest-ranked term that is exactly 5 letters. */
export function pickDataWord(terms: { term: string }[] | undefined | null): string | null {
  for (const t of terms ?? []) {
    const w = t.term.toUpperCase();
    if (/^[A-Z]{5}$/.test(w)) return w;
  }
  return null;
}
