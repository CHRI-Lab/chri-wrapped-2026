/** 1 point per correct pair. pairs: titleIndex -> chosen author; answers: titleIndex -> correct author. */
export function matchPoints(chosen: (string | null)[], answers: string[]): number {
  return answers.reduce((n, a, i) => n + (chosen[i] === a ? 1 : 0), 0);
}
