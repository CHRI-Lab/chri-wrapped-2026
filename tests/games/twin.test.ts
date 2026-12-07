import { describe, it, expect } from 'vitest';
import { twinCandidates, twinPoints, rankGroups } from '../../src/lib/games/twin';
import type { TwinGroup } from '../../src/types';

const g = (senior: string, score: number, they = score, we = score): TwinGroup => ({ senior, institution: `${senior} Uni`, country: null, theyCitedUs: they, weCitedThem: we, score, papers: 1, links: [] });
const groups = [g('C', 3), g('A', 7), g('E', 1), g('B', 4, 9, 4), g('D', 2), g('B2', 4, 4, 4)];

describe('twin lab candidates', () => {
  it('ranks by score, then total', () => {
    expect(rankGroups(groups).map((x) => x.senior)).toEqual(['A', 'B', 'B2', 'C', 'D', 'E']);
  });
  it('always includes the true twin, has 4 candidates, is deterministic', () => {
    const a = twinCandidates(groups);
    expect(a.candidates).toHaveLength(4);
    expect(a.answer?.senior).toBe('A');
    expect(a.candidates.map((c) => c.senior)).toContain('A');
    expect(new Set(a.candidates.map((c) => c.senior))).toEqual(new Set(['A', 'B', 'B2', 'C']));
    expect(twinCandidates(groups).candidates.map((c) => c.senior)).toEqual(a.candidates.map((c) => c.senior));
  });
  it('scores 6 for the twin only', () => {
    const { answer } = twinCandidates(groups);
    expect(twinPoints(answer, answer)).toBe(6);
    expect(twinPoints(groups[0], answer)).toBe(0);
  });
  it('handles fewer than 4 groups', () => {
    expect(twinCandidates([g('X', 2)]).candidates).toHaveLength(1);
    expect(twinCandidates([]).answer).toBeNull();
  });
});
