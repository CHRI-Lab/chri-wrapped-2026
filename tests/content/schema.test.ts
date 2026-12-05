import { describe, it, expect } from 'vitest';
import H from '../../content/2026.json';
import authors from '../../content/authors.json';
import sample from '../../content/research.sample.json';
import research from '../../content/research.json';
import { validateHandwritten, validateResearch } from '../../src/lib/schema';

describe('content/2026.json', () => {
  it('is valid', () => expect(validateHandwritten(H)).toEqual([]));

  it('spells names exactly as given', () => {
    const text = JSON.stringify(H);
    for (const n of ['Schömbs', 'Razjigaev', 'Durieux', 'Baumgartner', 'Jahzeiah Paskah Tjandra']) expect(text).toContain(n);
    expect(text).not.toMatch(/Schombs|Schoembs|Razjigeav|Durieu[^x]/);
  });

  it('has 14 new faces matching the cover number', () => {
    expect(H.newFaces).toHaveLength(14);
    expect(H.numbers.find((n) => n.label === 'new arrivals')?.value).toBe(14);
  });

  it('catches a broken page list', () => {
    const bad = structuredClone(H) as any;
    bad.pages.pop();
    bad.timeline[0].month = 'Janvier';
    bad.wordle.puzzles[0].word = 'robots';
    const errs = validateHandwritten(bad);
    expect(errs.some((e) => e.includes('15 pages'))).toBe(true);
    expect(errs.some((e) => e.includes('bad month'))).toBe(true);
    expect(errs.some((e) => e.includes('wordle'))).toBe(true);
  });

  it('rejects any mention of a content source', () => {
    const bad = structuredClone(H) as any;
    bad.timeline[0].items.push('As posted on Slack');
    expect(validateHandwritten(bad).some((e) => e.includes('content source'))).toBe(true);
  });
});

describe('content/authors.json', () => {
  it('has unique ids and exactly one lead', () => {
    const ids = authors.members.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(authors.members.filter((m: any) => m.lead)).toHaveLength(1);
    expect(authors.members.every((m) => Array.isArray(m.s2Ids))).toBe(true);
  });
});

describe('content/research.json schema', () => {
  it('sample fixture is structurally valid', () => expect(validateResearch(sample)).toEqual([]));
  it('placeholder research.json is structurally valid', () => expect(validateResearch(research)).toEqual([]));
  it('refuses to ship unreviewed or sample data', () => {
    expect(validateResearch(sample, { requireReviewed: true }).length).toBeGreaterThan(0);
    const reviewed = { ...structuredClone(research), reviewed: true };
    expect(validateResearch(reviewed, { requireReviewed: true })).toEqual([]);
  });
  it('rejects message text in the chat block', () => {
    const bad = structuredClone(sample) as any;
    bad.chat.edges[0].text = 'hello';
    expect(validateResearch(bad).some((e) => e.includes('aggregates'))).toBe(true);
  });
  it('rejects duplicate paper ids', () => {
    const bad = structuredClone(sample) as any;
    bad.papers.push(bad.papers[0]);
    expect(validateResearch(bad).some((e) => e.includes('duplicate'))).toBe(true);
  });
});
