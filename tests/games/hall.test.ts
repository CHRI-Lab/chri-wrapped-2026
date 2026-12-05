import { describe, it, expect } from 'vitest';
import { hallOptions, scoreHallAnswer, citationSeries, peakOf, beats } from '../../src/lib/games/hall';
import type { HallPaper, HallQuestion } from '../../src/types';

const paper = (id: string, value: number, year = 2015, c2026 = 3): HallPaper => ({
  id, title: id, venue: 'HRI', year, coauthors: [], citationsByYear: { '2020': 2, '2022': 5, '2026': c2026 }, total: 10, c2026, value,
});

describe('hall of fame', () => {
  const q: HallQuestion = { kind: 'evergreen', question: '?', valueLabel: 'years', answer: paper('ans', 9), distractors: [paper('d1', 5), paper('d2', 3)] };
  it('builds three deterministic options including the answer', () => {
    const a = hallOptions(q, 3).map((p) => p.id);
    expect(a).toHaveLength(3);
    expect(a).toContain('ans');
    expect(hallOptions(q, 3).map((p) => p.id)).toEqual(a);
  });
  it('drops distractors that would also satisfy the question', () => {
    const bad: HallQuestion = { ...q, distractors: [paper('tie', 9), paper('d2', 3)] };
    expect(beats(bad, bad.distractors[0])).toBe(true);
    expect(hallOptions(bad, 1).map((p) => p.id).sort()).toEqual(['ans', 'd2']);
    const deep: HallQuestion = { kind: 'deepcut', question: '?', valueLabel: 'published', answer: paper('old', 2012, 2012), distractors: [paper('older', 2010, 2010), paper('newer', 2014, 2014)] };
    expect(hallOptions(deep, 1).map((p) => p.id).sort()).toEqual(['newer', 'old']);
  });
  it('scores 2 per correct answer', () => {
    expect(scoreHallAnswer(q, 'ans')).toBe(2);
    expect(scoreHallAnswer(q, 'd1')).toBe(0);
    expect(scoreHallAnswer(q, null)).toBe(0);
  });
  it('fills citation gaps with zero and finds the peak', () => {
    const s = citationSeries(q.answer);
    expect(s.map((p) => p.year)).toEqual([2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    expect(s[1].count).toBe(0);
    expect(peakOf(s)).toEqual({ year: 2022, count: 5 });
  });
});
