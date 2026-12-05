// Pure logic for the Citation hall of fame quiz (page 10).
import type { HallPaper, HallQuestion } from '../../types';
import { shuffle } from '../dom';

export const HALL_POINTS_PER_ROUND = 2;

/** The three options for a round, deterministically shuffled. Distractors that tie or beat the answer are dropped. */
export function hallOptions(q: HallQuestion, seed: number): HallPaper[] {
  const safe = q.distractors.filter((d) => d.id !== q.answer.id && !beats(q, d));
  return shuffle([q.answer, ...safe.slice(0, 2)], seed);
}

/** Would this distractor also satisfy the question? */
export function beats(q: HallQuestion, d: HallPaper): boolean {
  if (q.kind === 'deepcut') return d.year <= q.answer.year && d.c2026 >= 1;
  return d.value >= q.answer.value;
}

export function scoreHallAnswer(q: HallQuestion, pickedId: string | null): number {
  return pickedId === q.answer.id ? HALL_POINTS_PER_ROUND : 0;
}

export function formatHallValue(q: HallQuestion, p: HallPaper): string {
  if (q.kind === 'breakout') return q.valueLabel.includes('×') ? p.value.toFixed(1) : `${p.value.toFixed(1)}×`;
  return String(p.value);
}

/** Years and counts in order, from first year with data to the last year. */
export function citationSeries(p: HallPaper): { year: number; count: number }[] {
  const years = Object.keys(p.citationsByYear).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!years.length) return [];
  const out: { year: number; count: number }[] = [];
  for (let y = years[0]; y <= years[years.length - 1]; y++) out.push({ year: y, count: p.citationsByYear[String(y)] ?? 0 });
  return out;
}

export function peakOf(series: { year: number; count: number }[]): { year: number; count: number } | null {
  return series.reduce<{ year: number; count: number } | null>((b, p) => (!b || p.count > b.count ? p : b), null);
}
