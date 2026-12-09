// Inside-the-lab co-authorship network and outside collaborators.
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { Member, NetEdge, NetNode, Collaborator, Badge } from '../../../src/types';
import type { S2Paper } from '../s2types';
import { memberIdsOf, type Roster } from './papers';

export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

export interface NetworkResult { window: [number, number]; widened: boolean; nodes: NetNode[]; edges: NetEdge[]; mostConnected: string | null; firstTimePairs: number; highlight?: string }

export interface Manuscript { year: number; members: string[] }

/** Edges for papers (and unpublished manuscripts) within [from, to]. firstTime = the pair had no joint paper before `year`. */
export function internalEdges(papers: S2Paper[], roster: Roster, from: number, to: number, year = 2026, manuscripts: Manuscript[] = []): NetEdge[] {
  const before = new Set<string>();
  const edges = new Map<string, NetEdge>();
  for (const p of papers) {
    const ids = memberIdsOf(p, roster).sort();
    if (!p.year) continue;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const k = pairKey(ids[i], ids[j]);
      if (p.year < year) before.add(k);
      if (p.year >= from && p.year <= to) {
        const e = edges.get(k) ?? { a: ids[i], b: ids[j], papers: [], firstTime: false };
        if (!e.papers.includes(p.paperId)) e.papers.push(p.paperId);
        edges.set(k, e);
      }
    }
  }
  // manuscripts: written together but not (yet) published. They add weight to a link, never a title.
  const known = new Set(roster.members.map((m) => m.id));
  for (const m of manuscripts) {
    if (m.year < from || m.year > to) continue;
    const ids = [...new Set(m.members.filter((id) => known.has(id)))].sort();
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const k = pairKey(ids[i], ids[j]);
      const e = edges.get(k) ?? { a: ids[i], b: ids[j], papers: [], firstTime: false };
      e.drafts = (e.drafts ?? 0) + 1;
      edges.set(k, e);
    }
  }
  for (const [k, e] of edges) e.firstTime = !before.has(k);
  const w = (e: NetEdge) => e.papers.length + (e.drafts ?? 0);
  return [...edges.values()].sort((x, y) => w(y) - w(x) || pairKey(x.a, x.b).localeCompare(pairKey(y.a, y.b)));
}

export function mostConnected(edges: { a: string; b: string }[], papersBy: Map<string, number> = new Map()): string | null {
  const co = new Map<string, Set<string>>();
  for (const e of edges) {
    (co.get(e.a) ?? co.set(e.a, new Set()).get(e.a)!).add(e.b);
    (co.get(e.b) ?? co.set(e.b, new Set()).get(e.b)!).add(e.a);
  }
  let best: string | null = null, bestN = -1;
  for (const [id, s] of [...co].sort((x, y) => x[0].localeCompare(y[0]))) {
    const n = s.size * 1000 + (papersBy.get(id) ?? 0);
    if (n > bestN) { best = id; bestN = n; }
  }
  return best;
}

/** Deterministic force layout. Connected nodes inside radius ~0.8, unconnected ones on an outer ring (r = 1). */
export function layout(members: Member[], edges: NetEdge[]): Map<string, { x: number; y: number; ring: boolean }> {
  const linked = new Set(edges.flatMap((e) => [e.a, e.b]));
  const inner = members.filter((m) => linked.has(m.id)).map((m) => m.id).sort();
  const outer = members.filter((m) => !linked.has(m.id)).map((m) => m.id).sort();
  type N = SimulationNodeDatum & { id: string };
  const nodes: N[] = inner.map((id) => ({ id }));
  const links = edges.map((e) => ({ source: e.a, target: e.b, w: e.papers.length + (e.drafts ?? 0) }));
  let seed = 42;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const sim = forceSimulation(nodes)
    .randomSource(rnd)
    .force('link', forceLink<N, { source: string; target: string; w: number }>(links).id((d) => d.id).distance(90).strength(0.5))
    .force('charge', forceManyBody().strength(-340))
    .force('center', forceCenter(0, 0))
    // gentle gravity keeps separate groups (e.g. a lone pair) near the middle instead of drifting off
    .force('x', forceX(0).strength(0.12))
    .force('y', forceY(0).strength(0.12))
    .force('collide', forceCollide(46))
    .stop();
  for (let i = 0; i < 400; i++) sim.tick();
  const out = new Map<string, { x: number; y: number; ring: boolean }>();
  // centre the connected nodes and scale them to fill the inner circle (radius 0.72), inside the outer ring
  const cx = nodes.reduce((s0, n) => s0 + (n.x ?? 0), 0) / Math.max(1, nodes.length);
  const cy = nodes.reduce((s0, n) => s0 + (n.y ?? 0), 0) / Math.max(1, nodes.length);
  const maxR = Math.max(1e-6, ...nodes.map((n) => Math.hypot((n.x ?? 0) - cx, (n.y ?? 0) - cy)));
  const scale = nodes.length > 1 ? 0.72 / maxR : 0;
  for (const n of nodes) out.set(n.id, { x: r3(((n.x ?? 0) - cx) * scale), y: r3(((n.y ?? 0) - cy) * scale), ring: false });
  outer.forEach((id, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, outer.length);
    out.set(id, { x: r3(Math.cos(a)), y: r3(Math.sin(a)), ring: true });
  });
  return out;
}
const r3 = (x: number) => Math.round(x * 1000) / 1000;

export function buildNetwork(papers: S2Paper[], roster: Roster, year: number, awardByPaper: Map<string, string>, fallbacks: string[], manuscripts: Manuscript[] = []): NetworkResult {
  let window: [number, number] = [year, year];
  let edges = internalEdges(papers, roster, year, year, year, manuscripts);
  let widened = false;
  if (edges.length < 3) {
    window = [year - 2, year];
    edges = internalEdges(papers, roster, year - 2, year, year, manuscripts);
    widened = true;
    fallbacks.push(`Inside network: fewer than 3 internal pairs in ${year}; widened to ${year - 2}–${year} ("first-time" still means ${year}).`);
  }
  const papersBy = new Map<string, number>();
  for (const p of papers) if (p.year === year) for (const id of memberIdsOf(p, roster)) papersBy.set(id, (papersBy.get(id) ?? 0) + 1);
  // Only people who wrote something this year appear: a published paper or a submitted manuscript (even a solo one).
  const linked = new Set(edges.flatMap((e) => [e.a, e.b]));
  const wrote = new Set(manuscripts.filter((m) => m.year >= window[0] && m.year <= window[1]).flatMap((m) => m.members));
  const shown = roster.members.filter((m) => linked.has(m.id) || (papersBy.get(m.id) ?? 0) > 0 || wrote.has(m.id));
  const pos = layout(shown, edges);
  const nodes: NetNode[] = shown.map((m) => ({ id: m.id, name: m.name, papers: papersBy.get(m.id) ?? 0, ...pos.get(m.id)! }));
  const mc = mostConnected(edges, papersBy);
  const firstTime = edges.filter((e) => e.firstTime);
  const first = (id: string) => (() => { const m = roster.members.find((x) => x.id === id); return m?.short ?? m?.name.split(' ')[0] ?? id; })();
  let highlight: string | undefined;
  const awarded = firstTime.map((e) => ({ e, award: e.papers.map((p) => awardByPaper.get(p)).find(Boolean) })).filter((x) => x.award);
  // Prefer a first-time pair without the lab director, so the line celebrates a new link.
  const lead = roster.members.find((m) => m.lead)?.id;
  const pick = awarded.find((x) => x.e.a !== lead && x.e.b !== lead) ?? awarded[0];
  if (pick) {
    const a = pick.award!;
    highlight = `${first(pick.e.a)} and ${first(pick.e.b)}: a first-time pair, straight to ${/^[aeiou]/i.test(a) ? 'an' : 'a'} ${a}.`;
  } else if (firstTime.length) {
    const e = firstTime.find((x) => x.a !== lead && x.b !== lead) ?? firstTime[0];
    highlight = `${first(e.a)} and ${first(e.b)} wrote together for the first time this year.`;
  } else if (mc) {
    const n = new Set(edges.flatMap((e) => (e.a === mc ? [e.b] : e.b === mc ? [e.a] : []))).size;
    highlight = `${first(mc)} wrote with ${n} different lab members.`;
  }
  return { window, widened, nodes, edges, mostConnected: mc, firstTimePairs: firstTime.length, highlight };
}

/** Badge rules for an outside collaborator, given the years with a joint paper. */
export function classify(years: number[], year = 2026): { badge: Badge; streak?: number; gap?: number } {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  if (!ys.includes(year)) return { badge: null };
  const prev = ys.filter((y) => y < year);
  if (!prev.length) return { badge: 'new' };
  const last = prev[prev.length - 1];
  const gap = year - last - 1;                 // whole years with no joint paper in between
  if (gap >= 3) return { badge: 'reunion', gap };
  if (gap === 2) return { badge: 'comeback', gap };
  if (gap === 0) {
    let n = 1;
    while (ys.includes(year - n)) n++;
    return { badge: 'streak', streak: n };
  }
  return { badge: null, gap };
}

const BADGE_ORDER: Record<string, number> = { reunion: 0, comeback: 1, streak: 2, new: 3, null: 4 };

export function outsideCollaborators(papers: S2Paper[], roster: Roster, year = 2026): Collaborator[] {
  const by = new Map<string, { name: string; nameYear: number; years: Set<number>; papers2026: string[] }>();
  for (const p of papers) {
    if (!p.year) continue;
    for (const a of p.authors ?? []) {
      if (!a.authorId || roster.byS2.has(a.authorId)) continue;
      const r = by.get(a.authorId) ?? { name: a.name, nameYear: p.year, years: new Set<number>(), papers2026: [] };
      r.years.add(p.year);
      if (p.year >= r.nameYear) { r.name = a.name; r.nameYear = p.year; }
      if (p.year === year && !r.papers2026.includes(p.paperId)) r.papers2026.push(p.paperId);
      by.set(a.authorId, r);
    }
  }
  // One person with two profiles: merge entries whose names match after removing accents and case.
  const nameKey = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const merged = new Map<string, [string, typeof by extends Map<string, infer V> ? V : never]>();
  for (const [id, r] of by) {
    const k = nameKey(r.name);
    const prev = merged.get(k);
    if (!prev) { merged.set(k, [id, { ...r, years: new Set(r.years), papers2026: [...r.papers2026] }]); continue; }
    r.years.forEach((y) => prev[1].years.add(y));
    for (const pid of r.papers2026) if (!prev[1].papers2026.includes(pid)) prev[1].papers2026.push(pid);
  }
  const out: Collaborator[] = [];
  for (const [id, r] of merged.values()) {
    if (!r.papers2026.length) continue;
    const years = [...r.years].sort((a, b) => a - b);
    const c = classify(years, year);
    out.push({ id, name: r.name, years, badge: c.badge, ...(c.streak ? { streak: c.streak } : {}), ...(c.gap !== undefined ? { gap: c.gap } : {}), papers2026: r.papers2026 });
  }
  return out.sort((a, b) => BADGE_ORDER[String(a.badge)] - BADGE_ORDER[String(b.badge)] || (b.gap ?? 0) - (a.gap ?? 0) || (b.streak ?? 0) - (a.streak ?? 0) || b.years.length - a.years.length || a.name.localeCompare(b.name));
}
