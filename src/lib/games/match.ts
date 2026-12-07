export const MATCH_POINTS_PER_PAIR = 2;

/** 2 points per correct pair. pairs: titleIndex -> chosen author; answers: titleIndex -> correct author. */
export function matchPoints(chosen: (string | null)[], answers: string[]): number {
  return answers.reduce((n, a, i) => n + (chosen[i] === a ? MATCH_POINTS_PER_PAIR : 0), 0);
}
