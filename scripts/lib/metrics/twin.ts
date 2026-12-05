// "Find our twin lab": the outside group that cites us most while we cite them most back.
// Groups = last author of a paper. Score = min(theyCitedUs, weCitedThem); ties broken by the total.
import type { TwinGroup } from '../../../src/types';
import type { S2Paper } from '../s2types';
import { countryOf } from './archive';

export interface TwinInput {
  /** (citing paper, our cited paper) pairs, self-citations already excluded. */
  incoming: { citing: S2Paper; ours: { id: string; title: string } }[];
  /** (our paper, referenced paper) pairs. */
  outgoing: { ours: { id: string; title: string; year: number }; cited: S2Paper }[];
  /** Author ids to ignore entirely: lab members and their recent co-authors. */
  excluded: Set<string>;
  affiliations: Record<string, string[]>;
}

interface Acc { id: string; name: string; inst: string | null; theyCitedUs: number; weCitedThem: number; theirPapers: Set<string>; ourPapers: Set<string>; links: Map<string, { ours: string; theirs: string; weight: number }>; fanLinks: Map<string, { ours: string; theirs: string; weight: number }> }

function lastAuthor(p: S2Paper) { const a = p.authors ?? []; return a.length ? a[a.length - 1] : null; }

export function twinScore(theyCitedUs: number, weCitedThem: number): number { return Math.min(theyCitedUs, weCitedThem); }

export function tally(input: TwinInput, from: number, to: number): Acc[] {
  const by = new Map<string, Acc>();
  const get = (a: { authorId: string | null; name: string; affiliations?: string[] }) => {
    const id = a.authorId!;
    let r = by.get(id);
    if (!r) {
      const affs = a.affiliations?.length ? a.affiliations : input.affiliations[id] ?? [];
      r = { id, name: a.name, inst: affs[0] ?? null, theyCitedUs: 0, weCitedThem: 0, theirPapers: new Set(), ourPapers: new Set(), links: new Map(), fanLinks: new Map() };
      by.set(id, r);
    }
    return r;
  };
  for (const { citing, ours } of input.incoming) {
    if (!citing.year || citing.year < from || citing.year > to) continue;
    if ((citing.authors ?? []).some((a) => a.authorId && input.excluded.has(a.authorId))) continue;
    const la = lastAuthor(citing);
    if (!la?.authorId) continue;
    const r = get(la);
    r.theyCitedUs++; r.theirPapers.add(citing.paperId); r.ourPapers.add(ours.id);
    const k = `${ours.id}|${citing.paperId}`;
    const l = r.fanLinks.get(k) ?? { ours: ours.title, theirs: citing.title, weight: 0 }; l.weight++; r.fanLinks.set(k, l);
  }
  for (const { ours, cited } of input.outgoing) {
    if (ours.year < from || ours.year > to) continue;
    if ((cited.authors ?? []).some((a) => a.authorId && input.excluded.has(a.authorId))) continue;
    const la = lastAuthor(cited);
    if (!la?.authorId) continue;
    const r = get(la);
    r.weCitedThem++; r.theirPapers.add(cited.paperId); r.ourPapers.add(ours.id);
    const k = `${ours.id}|${cited.paperId}`;
    const l = r.links.get(k) ?? { ours: ours.title, theirs: cited.title, weight: 0 }; l.weight++; r.links.set(k, l);
  }
  return [...by.values()];
}

function toGroup(r: Acc, fans = false): TwinGroup {
  const c = r.inst ? countryOf(r.inst) : null;
  const links = [...(fans ? r.fanLinks : r.links).values()].sort((a, b) => b.weight - a.weight || a.ours.localeCompare(b.ours)).slice(0, 12);
  return { senior: r.name, institution: r.inst, country: c?.name ?? null, theyCitedUs: r.theyCitedUs, weCitedThem: r.weCitedThem, score: fans ? r.theyCitedUs : twinScore(r.theyCitedUs, r.weCitedThem), papers: r.theirPapers.size + r.ourPapers.size, links };
}

const rank = (a: Acc, b: Acc) => twinScore(b.theyCitedUs, b.weCitedThem) - twinScore(a.theyCitedUs, a.weCitedThem) || (b.theyCitedUs + b.weCitedThem) - (a.theyCitedUs + a.weCitedThem) || a.name.localeCompare(b.name);

export function twinLab(input: TwinInput, year: number, fallbacks: string[]): { mode: 'mutual' | 'fans'; widened: boolean; window: [number, number]; groups: TwinGroup[] } | null {
  const qualifies = (r: Acc) => r.theyCitedUs >= 2 && r.weCitedThem >= 2;
  let window: [number, number] = [year, year];
  let accs = tally(input, year, year);
  let q = accs.filter(qualifies).sort(rank);
  let widened = false;
  if (q.length < 4) {
    widened = true; window = [year - 2, year];
    accs = tally(input, year - 2, year);
    q = accs.filter(qualifies).sort(rank);
    fallbacks.push(`Twin lab: fewer than 4 groups qualified in ${year}; widened to ${year - 2}–${year} (page says "over the last three years").`);
  }
  if (q.length) {
    // Fewer than 4 qualifying groups: fill the guessing game with the next-best groups that cite in both
    // directions at least once, then with one-way citers. They rank below the twin, so the answer stays unique.
    const fill = q.length < 4
      ? [...accs.filter((r) => !q.includes(r) && r.theyCitedUs >= 1 && r.weCitedThem >= 1).sort(rank),
         ...accs.filter((r) => !q.includes(r) && !(r.theyCitedUs >= 1 && r.weCitedThem >= 1) && r.theyCitedUs >= 1).sort((a, b) => b.theyCitedUs - a.theyCitedUs || a.name.localeCompare(b.name))]
        .slice(0, 4 - q.length)
      : [];
    if (fill.length) fallbacks.push(`Twin lab: only ${q.length} group(s) qualified; the guess is filled with ${fill.length} runner(s)-up that cite us less.`);
    return { mode: 'mutual', widened, window, groups: [...q, ...fill].slice(0, 8).map((r) => toGroup(r)) };
  }
  const fans = accs.filter((r) => r.theyCitedUs >= 2).sort((a, b) => b.theyCitedUs - a.theyCitedUs || a.name.localeCompare(b.name));
  fallbacks.push('Twin lab: no mutual group qualified; game becomes "Our biggest fans".');
  if (!fans.length) { fallbacks.push('Twin lab: no repeat citers either; page has no twin data.'); return null; }
  return { mode: 'fans', widened, window, groups: fans.slice(0, 8).map((r) => toGroup(r, true)) };
}

// ------------------------------------------------------------ standing on shoulders
export function shoulders(refs: S2Paper[], year: number) {
  const uniq = new Map<string, S2Paper>();
  for (const r of refs) if (r?.paperId && !uniq.has(r.paperId)) uniq.set(r.paperId, r);
  const list = [...uniq.values()];
  const dated = list.filter((r) => r.year && r.year <= year);
  const counts = new Map<number, number>();
  for (const r of dated) counts.set(r.year!, (counts.get(r.year!) ?? 0) + 1);
  const byYear = [...counts].sort((a, b) => a[0] - b[0]).map(([y, count]) => ({ year: y, count }));
  const ages = dated.map((r) => year - r.year!).sort((a, b) => a - b);
  const med = ages.length ? (ages.length % 2 ? ages[(ages.length - 1) / 2] : (ages[ages.length / 2 - 1] + ages[ages.length / 2]) / 2) : null;
  const oldestP = dated.slice().sort((a, b) => a.year! - b.year! || a.title.localeCompare(b.title))[0];
  const rarestP = dated.filter((r) => (r.citationCount ?? 0) >= 1).sort((a, b) => (a.citationCount ?? 0) - (b.citationCount ?? 0) || a.year! - b.year! || a.title.localeCompare(b.title))[0];
  const url = (p: S2Paper) => (p.externalIds?.DOI ? `https://doi.org/${p.externalIds.DOI}` : undefined);
  return {
    refs: list.length,
    medianAge: med,
    byYear,
    oldest: oldestP ? { title: oldestP.title, year: oldestP.year!, ...(url(oldestP) ? { url: url(oldestP) } : {}) } : null,
    rarest: rarestP ? { title: rarestP.title, year: rarestP.year!, citations: rarestP.citationCount ?? 1, ...(url(rarestP) ? { url: url(rarestP) } : {}) } : null,
    foundationalCutoff: year - 10,
  };
}
