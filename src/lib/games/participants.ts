// Pure logic for the "Guess how many people we met" slider game (page 9).
import type { ParticipantStudy, Handwritten } from '../../types';

export const PARTICIPANTS_MAX_POINTS = 6;
export const PARTICIPANTS_CLOSE_POINTS = 3;

/** 3 points within 10% of the total, 1 point within 25%, otherwise 0. */
export function scoreParticipantGuess(guess: number, total: number): number {
  if (!Number.isFinite(guess) || !Number.isFinite(total) || total < 0) return 0;
  const diff = Math.abs(guess - total);
  if (total === 0) return guess === 0 ? PARTICIPANTS_MAX_POINTS : 0;
  if (diff <= total * 0.1) return PARTICIPANTS_MAX_POINTS;
  if (diff <= total * 0.25) return PARTICIPANTS_CLOSE_POINTS;
  return 0;
}

/** Apply hand-written overrides/excludes (idempotent if the build already applied them). */
export function applyParticipantOverrides(studies: ParticipantStudy[], p: Handwritten['participants']): ParticipantStudy[] {
  const exclude = new Set(p.exclude ?? []);
  return studies
    .filter((s) => !exclude.has(s.paperId))
    .map((s) => {
      const o = p.overrides?.[s.paperId];
      if (!o) return s;
      return { ...s, n: o.n, setting: o.setting ?? s.setting, mode: 'override' as const, source: 'override' as const, snippet: o.note ?? s.snippet };
    })
    .filter((s) => Number.isFinite(s.n) && s.n > 0);
}

export function participantTotal(studies: ParticipantStudy[]): number {
  return studies.reduce((a, s) => a + s.n, 0);
}

export function biggestStudy(studies: ParticipantStudy[]): ParticipantStudy | null {
  return studies.reduce<ParticipantStudy | null>((best, s) => (!best || s.n > best.n ? s : best), null);
}
