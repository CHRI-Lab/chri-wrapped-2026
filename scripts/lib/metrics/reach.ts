// Reach beyond citations: open-access share and patents citing lab papers. Pure, no IO.
import type { Research } from '../../../src/types';

export interface CountedPaper { id: string; year: number; title: string; doi: string | null }
export interface LensWork { doi: string | null; isOpenAccess: boolean | null; patentIds: string[] }
export interface LensPatent { id: string; jurisdiction: string; published: string; titles: { text: string; lang?: string }[] }

const normDoi = (d: string) => d.trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '');

export function reach(papers: CountedPaper[], works: LensWork[], patents: LensPatent[], founded: number, fallbacks: string[]): NonNullable<Research['reach']> {
  const byDoi = new Map(works.filter((w) => w.doi).map((w) => [normDoi(w.doi!), w]));
  const known: { p: CountedPaper; w: LensWork }[] = [];
  let unknown = 0;
  for (const p of papers.filter((x) => x.year >= founded)) {
    const w = p.doi ? byDoi.get(normDoi(p.doi)) : undefined;
    if (w && w.isOpenAccess !== null) known.push({ p, w }); else unknown++;
  }
  if (unknown) fallbacks.push(`Reach: open-access status unknown for ${unknown} paper(s) (no DOI or no match); left out of the share.`);

  const years = [...new Set(known.map((k) => k.p.year))].sort((a, b) => a - b);
  const openAccess = years.map((year) => {
    const ks = known.filter((k) => k.p.year === year);
    return { year, open: ks.filter((k) => k.w.isOpenAccess).length, total: ks.length };
  });

  const patentById = new Map(patents.map((x) => [x.id, x]));
  const out: NonNullable<Research['reach']>['patents'] = [];
  for (const p of papers.filter((x) => x.year >= founded && x.doi)) {
    const w = byDoi.get(normDoi(p.doi!));
    if (!w) continue;
    for (const id of w.patentIds) {
      const pt = patentById.get(id);
      if (!pt || !pt.titles.length) { fallbacks.push(`Reach: patent ${id} citing "${p.title}" has no details; skipped.`); continue; }
      const t = pt.titles.find((x) => x.lang === 'en') ?? pt.titles[0];
      const year = Number(pt.published.slice(0, 4));
      if (out.some((o) => o.id === id && o.labPaperTitle === p.title)) continue;
      out.push({ id, title: t.text, lang: t.lang ?? null, jurisdiction: pt.jurisdiction, year, labPaperTitle: p.title, labPaperYear: p.year });
    }
  }
  out.sort((a, b) => b.year - a.year);
  return { openAccess, patents: out };
}
