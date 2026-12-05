// "Who cited it?": for each lab member, the reference they cite most across the 2026 papers they first-authored.
import type { CiteMatchPair } from '../../../src/types';
import type { S2Paper } from '../s2types';
import type { Roster } from './papers';

const key = (r: S2Paper) => r.paperId ?? r.title?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? '';
const surname = (name: string) => name.trim().split(/\s+/).pop() ?? name;

/**
 * Ranking per member: number of their first-authored 2026 papers citing it (desc),
 * then cited by fewer OTHER members' first-authored papers (distinctive), then its own citation count (desc), then title.
 * References with a lab member among their authors are skipped (the name would give it away).
 * Each reference goes to at most one member. Members are listed lead-last, then by their number of first-authored papers, then id.
 */
export function citeMatch(papers2026: S2Paper[], references: Record<string, S2Paper[]>, roster: Roster, opts: { exclude?: Set<string>; max?: number; venueOf?: (r: S2Paper) => string | null } = {}): CiteMatchPair[] {
  const byMember = new Map<string, S2Paper[]>();
  for (const p of papers2026) {
    if (opts.exclude?.has(p.paperId)) continue;
    const first = p.authors?.[0]?.authorId;
    const mid = first ? roster.byS2.get(first) : undefined;
    const m = mid ? roster.members.find((x) => x.id === mid) : undefined;
    if (!m || m.alumni) continue;
    byMember.set(m.id, [...(byMember.get(m.id) ?? []), p]);
  }
  // how many first-authored papers of each member cite each reference
  const counts = new Map<string, Map<string, number>>();   // refKey -> memberId -> n
  const refs = new Map<string, S2Paper>();
  for (const [mid, ps] of byMember) for (const p of ps) {
    for (const r of references[p.paperId] ?? []) {
      if (!r?.title || (r.authors ?? []).some((a) => a.authorId && roster.byS2.has(a.authorId))) continue;
      const k = key(r); refs.set(k, r);
      const per = counts.get(k) ?? new Map<string, number>();
      per.set(mid, (per.get(mid) ?? 0) + 1);
      counts.set(k, per);
    }
  }
  const lead = (id: string) => (roster.members.find((m) => m.id === id)?.lead ? 1 : 0);
  // students and postdocs first, the lab lead last; then by number of first-authored papers, then id
  const members = [...byMember.keys()].sort((a, b) => lead(a) - lead(b) || byMember.get(b)!.length - byMember.get(a)!.length || a.localeCompare(b));
  const used = new Set<string>();
  const out: CiteMatchPair[] = [];
  for (const mid of members) {
    const ranked = [...counts].filter(([k, per]) => per.has(mid) && !used.has(k)).map(([k, per]) => {
      const mine = per.get(mid)!;
      const others = [...per].filter(([o]) => o !== mid).reduce((s, [, n]) => s + n, 0);
      return { k, mine, others, cites: refs.get(k)!.citationCount ?? 0, title: refs.get(k)!.title };
    }).sort((a, b) => b.mine - a.mine || a.others - b.others || b.cites - a.cites || a.title.localeCompare(b.title));
    const best = ranked[0];
    if (!best) continue;
    used.add(best.k);
    const r = refs.get(best.k)!;
    const authors = r.authors ?? [];
    out.push({
      memberId: mid,
      ref: { title: r.title, year: r.year ?? null, venue: opts.venueOf?.(r) ?? (r.venue || null), by: authors.length ? `${surname(authors[0].name)}${authors.length > 1 ? ' et al.' : ''}` : '' },
      timesCited: best.mine,
      citedIn: byMember.get(mid)!.filter((p) => (references[p.paperId] ?? []).some((x) => key(x) === best.k)).map((p) => p.title),
    });
    if (out.length >= (opts.max ?? 6)) break;
  }
  return out;
}
