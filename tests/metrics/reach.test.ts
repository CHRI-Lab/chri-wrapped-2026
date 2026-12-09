import { describe, it, expect } from 'vitest';
import { reach } from '../../scripts/lib/metrics/reach';

const papers = [
  { id: 'a', year: 2026, title: 'A', doi: '10.1/A' },
  { id: 'b', year: 2026, title: 'B', doi: '10.1/b' },
  { id: 'c', year: 2025, title: 'C', doi: null },
  { id: 'd', year: 2022, title: 'D', doi: '10.1/d' },
  { id: 'old', year: 2019, title: 'Old', doi: '10.1/old' },
];
const works = [
  { doi: '10.1/a', isOpenAccess: true, patentIds: [] },
  { doi: 'https://doi.org/10.1/B', isOpenAccess: false, patentIds: [] },
  { doi: '10.1/d', isOpenAccess: false, patentIds: ['p1', 'p2'] },
  { doi: '10.1/old', isOpenAccess: true, patentIds: ['p3'] },
];
const patents = [
  { id: 'p1', jurisdiction: 'ES', published: '2025-10-21', titles: [{ text: 'Método', lang: 'es' }] },
  { id: 'p2', jurisdiction: 'US', published: '2024-01-02', titles: [{ text: 'Método', lang: 'es' }, { text: 'Method', lang: 'en' }] },
  { id: 'p3', jurisdiction: 'US', published: '2020-01-01', titles: [{ text: 'Pre-lab', lang: 'en' }] },
];

describe('reach', () => {
  const fb: string[] = [];
  const r = reach(papers, works, patents, 2021, fb);
  it('counts open access per year, matching DOIs case- and prefix-insensitively', () => {
    expect(r.openAccess).toEqual([{ year: 2022, open: 0, total: 1 }, { year: 2026, open: 1, total: 2 }]);
  });
  it('leaves papers without a DOI out of the share and says so', () => {
    expect(fb.some((f) => f.includes('unknown for 1 paper'))).toBe(true);
  });
  it('lists patents citing lab papers since founding, newest first, preferring an English title', () => {
    expect(r.patents.map((p) => [p.id, p.title, p.lang, p.year])).toEqual([['p1', 'Método', 'es', 2025], ['p2', 'Method', 'en', 2024]]);
    expect(r.patents[0].labPaperTitle).toBe('D');
  });
  it('skips patents with no details', () => {
    const fb2: string[] = [];
    const r2 = reach(papers, works, [], 2021, fb2);
    expect(r2.patents).toEqual([]);
    expect(fb2.filter((f) => f.includes('no details'))).toHaveLength(2);
  });
});
