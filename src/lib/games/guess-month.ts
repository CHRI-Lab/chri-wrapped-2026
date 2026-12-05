import { MONTHS, type MonthKey } from '../../types';

/** 2 for the exact month, 1 for one month off (no Dec↔Jan wrap — it's one year), else 0. */
export function monthPoints(guess: MonthKey, answer: MonthKey): number {
  const d = Math.abs(MONTHS.indexOf(guess) - MONTHS.indexOf(answer));
  return d === 0 ? 2 : d === 1 ? 1 : 0;
}
