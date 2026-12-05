import { describe, it, expect } from 'vitest';
import { hallOfFame, breakoutRatio, citedRun, citedEveryYear, type CitedPaper } from '../../scripts/lib/metrics/hall';

const P = (id: string, year: number, byYear: Record<number, number>): CitedPaper => ({ id, title: id, venue: 'HRI', year, coauthors: [], byYear: Object.fromEntries(Object.entries(byYear).map(([k, v]) => [k, v])) });

describe('breakout ratio', () => {
  it('divides 2026 by 2025 citations, treating 0 as 1', () => {
    expect(breakoutRatio(P('a', 2020, { 2025: 4, 2026: 12 }))).toBe(3);
    expect(breakoutRatio(P('b', 2020, { 2026: 10 }))).toBe(10);
  });
});

describe('hall of fame (2022–2025 papers only)', () => {
  const papers = [
    P('old', 2015, { 2020: 1, 2021: 1, 2022: 2, 2023: 1, 2024: 1, 2025: 1, 2026: 40 }),   // outside the window
    P('hit', 2023, { 2024: 3, 2025: 9, 2026: 20 }),
    P('ever', 2022, { 2023: 6, 2024: 8, 2025: 9, 2026: 12 }),
    P('gap', 2022, { 2023: 30, 2025: 5, 2026: 3 }),
    P('boom', 2024, { 2025: 2, 2026: 12 }),
    P('small', 2025, { 2026: 1 }),
    P('fresh', 2026, { 2026: 30 }),
  ];
  const fb: string[] = [];
  const rounds = hallOfFame(papers, 2026, fb);
  const q = Object.fromEntries(rounds.map((x) => [x.kind, x]));
  it('only uses papers published 2022–2025', () => {
    const ids = rounds.flatMap((r) => [r.answer.id, ...r.distractors.map((d) => d.id)]);
    expect(ids).not.toContain('old');
    expect(ids).not.toContain('fresh');
  });
  it('round 1: most cited in 2026', () => expect(q.hit.answer.id).toBe('hit'));
  it('round 2: cited every year since publication, most citations overall (not the round-1 answer)', () => {
    expect(citedEveryYear(papers[3])).toBe(false);
    expect(q.evergreen.answer.id).toBe('ever');
  });
  it('round 3: breakout ratio among papers with ≥10 citations in 2026', () => {
    expect(q.breakout.answer.id).toBe('boom');
    expect(q.breakout.answer.value).toBe(6);
  });
  it('every round has a different answer and no distractor satisfies its question', () => {
    expect(new Set(rounds.map((r) => r.answer.id)).size).toBe(3);
    for (const k of rounds) for (const d of k.distractors) { expect(d.id).not.toBe(k.answer.id); expect(d.value).toBeLessThan(k.answer.value); }
  });
  it('falls back to the 2024–2025 paper with most 2026 citations when none has ≥10', () => {
    const fb2: string[] = [];
    const r = hallOfFame([P('a', 2024, { 2026: 5 }), P('b', 2025, { 2026: 3 }), P('c', 2025, { 2026: 1 }), P('e', 2023, { 2024: 1, 2025: 1, 2026: 9 })], 2026, fb2);
    const b = r.find((x) => x.kind === 'breakout')!;
    expect(b.fallback).toBe(true);
    expect(r[0].answer.id).toBe('e');
    expect(b.answer.id).toBe('a');
    expect(fb2.some((f) => f.includes('Breakout'))).toBe(true);
  });
});
