// End-to-end over the offline fixture in tests/fixtures/s2 (no network).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { FixtureSource, gatherInput } from '../../scripts/lib/s2';
import { computeResearch } from '../../scripts/lib/pipeline';
import { reviewReport } from '../../scripts/lib/report';
import type { Handwritten, Member } from '../../src/types';

const root = path.resolve(__dirname, '../..');
const rd = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

describe('research pipeline over the fixture', async () => {
  // the fixture is a fake lab with papers from the 2010s: treat it as founded in 2000
  const H0 = rd('content/2026.json') as Handwritten;
  const H = { ...H0, meta: { ...H0.meta, founded: 2000 } } as Handwritten;
  const members = rd('tests/fixtures/s2/authors.json').members as Member[];
  const input = await gatherInput(new FixtureSource(path.join(root, 'tests/fixtures/s2')), members, 2026);
  const { research: R, stats } = computeResearch(input, { H, members, robots: rd('scripts/robots.json').robots, sectors: rd('scripts/sectors.json'), year: 2026 });

  it('deduplicates lab papers and counts 2026 papers', () => {
    expect(R.totals.papers).toBe(8);
    expect(new Set(R.papers.map((p) => p.id)).size).toBe(8);
  });
  it('excludes self-citations', () => {
    // O15 (2015) is cited in 2026 by an outsider, a psychology paper and Wafa herself: the self-citation is dropped
    expect(R.archive.byYear.find((d) => d.year === 2015)?.citations).toBe(2);
  });
  it('aligns venues to handwritten stamps and skips preprints', () => {
    expect(R.venues.map((v) => v.short)).toContain("HRI '26");
    expect(R.venues.map((v) => v.short)).toContain('ACRA 2026');
    expect(R.papers.find((p) => p.id === 'L26h')!.venueShort).toBeNull();
  });
  it('builds the network with first-time pairs and the Best Paper takeaway', () => {
    expect(R.network!.edges.find((e) => [e.a, e.b].sort().join() === 'andrew,nguyen')!.firstTime).toBe(true);
    expect(R.network!.edges.find((e) => [e.a, e.b].sort().join() === 'bilal,tharaka')!.firstTime).toBe(false);
    expect(R.network!.highlight).toBe('Andrew and Nguyen: a first-time pair, straight to a Best Paper.');
    expect(R.network!.nodes.find((n) => n.id === 'melanie')!.ring).toBe(true);
  });
  it('badges outside collaborators', () => {
    const b = Object.fromEntries(R.collaborators.map((c) => [c.name, c.badge]));
    expect(b).toMatchObject({ 'Ada Outside': 'reunion', 'Cleo Returner': 'comeback', 'Vassilis Kostakos': 'streak', 'Ben New': 'new' });
  });
  it('extracts participants with the overlapping-report rule and full text', () => {
    const n = Object.fromEntries(R.participants.studies.map((s) => [s.paperId, s.n]));
    expect(n).toMatchObject({ L26d: 16, L26b: 24, L26h: 36, L26e: 250 });
    expect(R.participants.gameEnabled).toBe(true);
  });
  it('finds the twin lab and the archive sightings', () => {
    expect(R.twin!.mode).toBe('mutual');
    expect(R.twin!.groups[0].senior).toBe('Prof Twin');
    expect(R.archive.sightings.map((s) => s.sector).sort()).toEqual(['Health', 'Industry', 'Industry', 'Industry']);
  });
  it('robots, shoulders and totals', () => {
    expect(R.robots.find((r) => r.name === 'Franka')!.paperIds.length).toBe(3);
    expect(R.shoulders!.oldest!.year).toBe(1954);
    expect(R.shoulders!.rarest!.title).toBe('An obscure workshop note');
    expect(R.totals.stamps).toBe(12);
    expect(R.reviewed).toBe(false);
  });
  it('report covers every review-gate section and stores no message text', () => {
    const rep = reviewReport(R, stats, members, H);
    for (const s of ['Vocabulary', 'Venue stamps', 'Inside network', 'Participants', 'Robots', 'Twin lab', 'Chat layer', 'Fallbacks triggered', 'Data coverage', 'missing cities']) expect(rep).toContain(s);
    expect(rep).toContain('NEW Andrew Razjigaev — Nguyen Le');
  });

  it('counts only papers from the founding year on for citation pages', () => {
    const { research: R21 } = computeResearch(input, { H: H0, members, robots: rd('scripts/robots.json').robots, sectors: rd('scripts/sectors.json'), year: 2026 });
    for (const q of R21.hall) for (const p of [q.answer, ...q.distractors]) expect(p.year).toBeGreaterThanOrEqual(2021);
    expect(R21.archive.byYear.every((d) => d.year >= 2021)).toBe(true);
    expect(R21.totals.citations).toBeLessThanOrEqual(R.totals.citations);
  });

  it('notCounted papers stay lab work but leave the paper total, stamps and participants', () => {
    const target = R.papers.find((p) => R.venues.some((v) => v.paperIds.includes(p.id)))!;
    const Hn = { ...H, papers: { exclude: {}, workshops: {}, notCounted: { [target.id]: 'not yet published' } } } as Handwritten;
    const { research: Rn } = computeResearch(input, { H: Hn, members, robots: rd('scripts/robots.json').robots, sectors: rd('scripts/sectors.json'), year: 2026 });
    expect(Rn.totals.papers).toBe(R.totals.papers - 1);
    expect(Rn.venues.some((v) => v.paperIds.includes(target.id))).toBe(false);
    expect(Rn.participants.studies.some((s) => s.paperId === target.id)).toBe(false);
    expect(Rn.papers.find((p) => p.id === target.id)?.notCounted).toBe(true);   // still listed as lab work
  });
});

