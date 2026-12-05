import { describe, it, expect } from 'vitest';
import { twinLab, twinScore, shoulders } from '../../scripts/lib/metrics/twin';
import type { S2Paper } from '../../scripts/lib/s2types';

let n = 0;
const P = (year: number, authors: string[], title = `t${++n}`): S2Paper => ({ paperId: `p${++n}`, title, year, authors: authors.map((a) => ({ authorId: a, name: a.toUpperCase() })), citationCount: 5 });
const ours = (id: string, year = 2026) => ({ id, title: `ours ${id}`, year });

function input(groups: Record<string, [number, number]>, year = 2026) {
  const incoming: { citing: S2Paper; ours: { id: string; title: string } }[] = [];
  const outgoing: { ours: { id: string; title: string; year: number }; cited: S2Paper }[] = [];
  for (const [g, [they, we]] of Object.entries(groups)) {
    for (let i = 0; i < they; i++) incoming.push({ citing: P(year, ['s' + i, g]), ours: ours('o1') });
    for (let i = 0; i < we; i++) outgoing.push({ ours: ours('o2', year), cited: P(year - 3, [g]) });
  }
  return { incoming, outgoing, excluded: new Set<string>(['coauthor']), affiliations: { g1: ['KTH Royal Institute of Technology, Sweden'] } as Record<string, string[]> };
}

describe('twin lab score', () => {
  it('is min(theyCitedUs, weCitedThem)', () => {
    expect(twinScore(5, 2)).toBe(2);
    expect(twinScore(3, 3)).toBe(3);
  });
  it('ranks by score, breaks ties by total, requires ≥2 each way', () => {
    const r = twinLab(input({ g1: [3, 3], g2: [6, 2], g3: [2, 2], g4: [2, 3], g5: [9, 1] }), 2026, [])!;
    expect(r.mode).toBe('mutual');
    expect(r.widened).toBe(false);
    expect(r.groups.map((g) => g.senior)).toEqual(['G1', 'G2', 'G4', 'G3']);
    expect(r.groups[0].country).toBe('Sweden');
  });
  it('ignores citations involving recent co-authors', () => {
    const i = input({ g1: [2, 2], g2: [2, 2], g3: [2, 2], g4: [2, 2] });
    i.incoming.push(...Array.from({ length: 5 }, () => ({ citing: P(2026, ['coauthor', 'g9']), ours: ours('o1') })));
    i.outgoing.push(...Array.from({ length: 5 }, () => ({ ours: ours('o2'), cited: P(2020, ['coauthor', 'g9']) })));
    expect(twinLab(i, 2026, [])!.groups.some((g) => g.senior === 'G9')).toBe(false);
  });
  it('widens to three years when fewer than 4 groups qualify', () => {
    const fb: string[] = [];
    const i = input({ g1: [2, 2] });
    i.incoming.push(...Array.from({ length: 2 }, () => ({ citing: P(2025, ['g2']), ours: ours('o1') })));
    i.outgoing.push(...Array.from({ length: 2 }, () => ({ ours: ours('o3', 2025), cited: P(2020, ['g2']) })));
    const r = twinLab(i, 2026, fb)!;
    expect(r.widened).toBe(true);
    expect(r.window).toEqual([2024, 2026]);
    expect(r.groups.map((g) => g.senior).sort()).toEqual(['G1', 'G2']);
  });
  it('falls back to "biggest fans" when nobody is mutual', () => {
    const r = twinLab(input({ g1: [5, 0], g2: [3, 1] }), 2026, [])!;
    expect(r.mode).toBe('fans');
    expect(r.groups.map((g) => [g.senior, g.score])).toEqual([['G1', 5], ['G2', 3]]);
  });
});

describe('standing on shoulders', () => {
  it('finds median age, oldest and rarest (≥1 citation), deduplicating references', () => {
    const a = { ...P(1954, ['f']), citationCount: 9000 };
    const r = shoulders([a, a, { ...P(2003, ['x']), citationCount: 1 }, { ...P(2010, ['y']), citationCount: 0 }, { ...P(2024, ['z']), citationCount: 4 }], 2026);
    expect(r.refs).toBe(4);
    expect(r.oldest?.year).toBe(1954);
    expect(r.rarest?.year).toBe(2003);
    expect(r.medianAge).toBe(19.5);
  });
});

import { twinLab as twinLab2 } from '../../scripts/lib/metrics/twin';
describe('twin lab with too few qualifying groups', () => {
  it('fills the guess to 4 candidates with lower-ranked groups, keeping the twin first', () => {
    const P = (id: string, year: number, last: string) => ({ paperId: id, title: id, year, authors: [{ authorId: `s-${id}`, name: 'Student' }, { authorId: last, name: last }] });
    const incoming: any[] = [], outgoing: any[] = [];
    const cite = (g: string, they: number, we: number) => {
      for (let i = 0; i < they; i++) incoming.push({ citing: P(`${g}in${i}`, 2026, g), ours: { id: 'o1', title: 'Ours' } });
      for (let i = 0; i < we; i++) outgoing.push({ ours: { id: 'o1', title: 'Ours', year: 2026 }, cited: P(`${g}out${i}`, 2020, g) });
    };
    cite('Twin', 3, 3); cite('B', 1, 2); cite('C', 2, 1); cite('D', 4, 0);
    const fb: string[] = [];
    const r = twinLab2({ incoming, outgoing, excluded: new Set(), affiliations: {} } as any, 2026, fb)!;
    expect(r.mode).toBe('mutual');
    expect(r.groups[0].senior).toBe('Twin');
    expect(r.groups).toHaveLength(4);
    expect(r.groups.slice(1).every((g) => g.score < r.groups[0].score)).toBe(true);
    expect(fb.some((f) => f.includes('filled'))).toBe(true);
  });
});
