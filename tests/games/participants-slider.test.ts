import { describe, it, expect } from 'vitest';
import { scoreParticipantGuess, applyParticipantOverrides, participantTotal, biggestStudy } from '../../src/lib/games/participants';
import type { ParticipantStudy } from '../../src/types';

describe('participant slider scoring', () => {
  it('gives 6 points within 10%', () => {
    expect(scoreParticipantGuess(400, 400)).toBe(6);
    expect(scoreParticipantGuess(440, 400)).toBe(6);
    expect(scoreParticipantGuess(360, 400)).toBe(6);
  });
  it('gives 3 points within 25%', () => {
    expect(scoreParticipantGuess(441, 400)).toBe(3);
    expect(scoreParticipantGuess(500, 400)).toBe(3);
    expect(scoreParticipantGuess(300, 400)).toBe(3);
  });
  it('gives 0 beyond 25%', () => {
    expect(scoreParticipantGuess(501, 400)).toBe(0);
    expect(scoreParticipantGuess(0, 400)).toBe(0);
    expect(scoreParticipantGuess(2000, 400)).toBe(0);
  });
  it('handles a zero total and bad input', () => {
    expect(scoreParticipantGuess(0, 0)).toBe(6);
    expect(scoreParticipantGuess(10, 0)).toBe(0);
    expect(scoreParticipantGuess(NaN, 100)).toBe(0);
  });
});

describe('participant overrides', () => {
  const studies: ParticipantStudy[] = [
    { paperId: 'a', short: 'A', n: 24, source: 'abstract', snippet: 'N = 24', mode: 'auto' },
    { paperId: 'b', short: 'B', n: 120, source: 'abstract', snippet: '120 participants', mode: 'auto' },
    { paperId: 'c', short: 'C', n: 12, source: 'fulltext', snippet: '12 people', mode: 'auto' },
  ];
  it('applies overrides and excludes, and recomputes totals', () => {
    const out = applyParticipantOverrides(studies, { question: '', max: 2000, step: 10, overrides: { a: { n: 30, setting: 'lab' } }, exclude: ['c'] });
    expect(out.map((s) => s.paperId)).toEqual(['a', 'b']);
    expect(out[0]).toMatchObject({ n: 30, mode: 'override', setting: 'lab' });
    expect(participantTotal(out)).toBe(150);
    expect(biggestStudy(out)?.paperId).toBe('b');
  });
  it('is a no-op without overrides', () => {
    expect(applyParticipantOverrides(studies, { question: '', max: 2000, step: 10, overrides: {} })).toEqual(studies);
  });
});
