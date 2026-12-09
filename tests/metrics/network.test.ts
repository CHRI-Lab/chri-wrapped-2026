import { describe, it, expect } from 'vitest';
import { internalEdges, mostConnected, buildNetwork, classify, outsideCollaborators, layout } from '../../scripts/lib/metrics/network';
import { makeRoster, dedupeLabPapers } from '../../scripts/lib/metrics/papers';
import { member, paper } from './helpers';

const roster = makeRoster([member('wafa', '1', { lead: true }), member('ana', '2'), member('ben', '3'), member('cy', '4'), member('dee', '5')]);

describe('first-time pairs', () => {
  const papers = [
    paper('old', 2024, ['1', '2']),
    paper('p1', 2026, ['1', '2', '3']),
    paper('p2', 2026, ['3', '4', 'x9']),
  ];
  const edges = internalEdges(papers, roster, 2026, 2026);
  it('connects every pair of members on the same paper, ignoring outsiders', () => {
    expect(edges.map((e) => `${e.a}-${e.b}`).sort()).toEqual(['ana-ben', 'ana-wafa', 'ben-cy', 'ben-wafa']);
  });
  it('marks pairs with no joint paper before 2026 as first-time', () => {
    const ft = Object.fromEntries(edges.map((e) => [`${e.a}-${e.b}`, e.firstTime]));
    expect(ft['ana-wafa']).toBe(false);
    expect(ft['ben-cy']).toBe(true);
    expect(ft['ana-ben']).toBe(true);
  });
  it('picks the member with most distinct lab co-authors', () => {
    expect(mostConnected(edges)).toBe('ben');
  });
  it('widens to 2024–2026 when fewer than 3 internal edges, keeping first-time = 2026', () => {
    const fb: string[] = [];
    const net = buildNetwork([paper('old', 2024, ['1', '2']), paper('p1', 2026, ['3', '4'])], roster, 2026, new Map(), fb);
    expect(net.widened).toBe(true);
    expect(net.window).toEqual([2024, 2026]);
    expect(net.edges.find((e) => e.a === 'ana')!.firstTime).toBe(false);
    expect(net.edges.find((e) => e.a === 'ben')!.firstTime).toBe(true);
    expect(fb.length).toBe(1);
  });
  it('puts members without a joint paper on the outer ring and builds an award takeaway', () => {
    // dee wrote a solo manuscript this year, so dee is shown, on the ring
    const net = buildNetwork(papers.concat(paper('p3', 2026, ['2', '4'])), roster, 2026, new Map([['p2', 'Best Paper']]), [], [{ year: 2026, members: ['dee'] }]);
    const dee = net.nodes.find((n) => n.id === 'dee')!;
    expect(dee.ring).toBe(true);
    expect(Math.hypot(dee.x, dee.y)).toBeCloseTo(1, 2);
    expect(net.nodes.filter((n) => !n.ring).every((n) => Math.hypot(n.x, n.y) <= 0.8)).toBe(true);
    expect(net.highlight).toBe('Ben and Cy: a first-time pair, straight to a Best Paper.');
  });
  it('lays out deterministically', () => {
    const a = layout(roster.members, edges), b = layout(roster.members, edges);
    expect([...a]).toEqual([...b]);
  });
});

describe('dedupe', () => {
  it('deduplicates papers across members by paperId and drops non-member papers', () => {
    const r = dedupeLabPapers({ '1': [paper('a', 2026, ['1', '2'])], '2': [paper('a', 2026, ['1', '2']), paper('z', 2026, ['x'])] }, roster);
    expect(r.map((p) => p.paperId)).toEqual(['a']);
  });
});

describe('collaborator badges (streaks and reunions)', () => {
  it.each([
    [[2026], { badge: 'new' }],
    [[2015, 2026], { badge: 'reunion', gap: 10 }],
    [[2022, 2026], { badge: 'reunion', gap: 3 }],
    [[2023, 2026], { badge: 'comeback', gap: 2 }],
    [[2024, 2026], { badge: null, gap: 1 }],
    [[2023, 2024, 2025, 2026], { badge: 'streak', streak: 4 }],
    [[2019, 2025, 2026], { badge: 'streak', streak: 2 }],
    [[2020, 2021], { badge: null }],
  ])('%j → %j', (years, expected) => {
    expect(classify(years as number[], 2026)).toEqual(expected);
  });
  it('lists only outside co-authors with a 2026 paper, reunions first', () => {
    const cs = outsideCollaborators([
      paper('a', 2014, ['1', 'x1']), paper('b', 2026, ['1', 'x1', 'x2']), paper('c', 2025, ['1', 'x3']), paper('d', 2026, ['2', 'x3']), paper('e', 2020, ['1', 'x4']),
    ], roster);
    expect(cs.map((c) => [c.id, c.badge])).toEqual([['x1', 'reunion'], ['x3', 'streak'], ['x2', 'new']]);
    expect(cs[0].papers2026).toEqual(['b']);
  });
});

describe('alumni on the network', () => {
  it('shows only people who published or submitted this year, alumni included', () => {
    const r = makeRoster([member('a', '1', { lead: true }), member('b', '2'), member('c', '3', { joined: 2026 }), member('old', '4', { alumni: true }), member('alum', '5', { alumni: true })]);
    const papers = [paper('p1', 2026, ['1', '2']), paper('p2', 2026, ['1', '2', '5']), paper('p3', 2026, ['2', '1']), paper('p0', 2020, ['1', '4'])];
    const ids = buildNetwork(papers, r, 2026, new Map(), []).nodes.map((n) => n.id);
    expect(ids).not.toContain('c');   // current member who wrote nothing this year is dropped
    expect(buildNetwork(papers, r, 2026, new Map(), [], [{ year: 2026, members: ['c'] }]).nodes.map((n) => n.id)).toContain('c');   // a submission keeps them
    expect(ids).toContain('alum');    // alumni who co-wrote in 2026 stays
    expect(ids).not.toContain('old'); // alumni with no 2026 paper is dropped
  });
});

describe('manuscripts in the network', () => {
  const roster = makeRoster([
    { id: 'a', name: 'A A', s2Ids: ['1'], role: 'PhD', joined: 2024 },
    { id: 'b', name: 'B B', s2Ids: ['2'], role: 'PhD', joined: 2024 },
    { id: 'c', name: 'C C', s2Ids: ['3'], role: 'PhD', joined: 2024 },
  ]);
  const p = (id: string, year: number, authorIds: string[]) => ({ paperId: id, title: id, year, authors: authorIds.map((x) => ({ authorId: x, name: x })) });
  it('adds draft weight to existing links and creates draft-only links, ignoring unknown ids and other years', () => {
    const edges = internalEdges([p('p1', 2026, ['1', '2']), p('old', 2024, ['2', '3'])] as never, roster, 2026, 2026, 2026,
      [{ year: 2026, members: ['a', 'b'] }, { year: 2026, members: ['b', 'c', 'zz'] }, { year: 2025, members: ['a', 'c'] }]);
    const byKey = Object.fromEntries(edges.map((e) => [`${e.a}|${e.b}`, e]));
    expect(byKey['a|b']).toMatchObject({ papers: ['p1'], drafts: 1, firstTime: true });
    expect(byKey['b|c']).toMatchObject({ papers: [], drafts: 1, firstTime: false });   // published together in 2024
    expect(byKey['a|c']).toBeUndefined();
  });
});
