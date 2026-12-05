// Lab paper set, member lookup and self-citation rules. Members are identified by S2 author IDs only.
import type { Member } from '../../../src/types';
import type { S2Paper } from '../s2types';

export interface Roster {
  byS2: Map<string, string>;   // s2 author id -> member id
  members: Member[];
}

export function makeRoster(members: Member[]): Roster {
  const byS2 = new Map<string, string>();
  for (const m of members) for (const id of m.s2Ids) byS2.set(String(id), m.id);
  return { byS2, members };
}

export function memberIdsOf(p: S2Paper, roster: Roster): string[] {
  const ids = new Set<string>();
  for (const a of p.authors ?? []) if (a.authorId && roster.byS2.has(a.authorId)) ids.add(roster.byS2.get(a.authorId)!);
  return [...ids];
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
export const decodeEntities = (t: string): string => t.replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, e) => ENTITIES[e]);

/**
 * Deduplicate the per-author paper lists by paperId; keep only papers with at least one member.
 * Papers whose only lab authors are alumni are dropped (their work after leaving is not lab work),
 * and so are paper ids listed in `exclude` (content/2026.json → papers.exclude).
 */
export function dedupeLabPapers(authorPapers: Record<string, S2Paper[]>, roster: Roster, exclude: Set<string> = new Set()): S2Paper[] {
  const seen = new Map<string, S2Paper>();
  const alumni = new Set(roster.members.filter((m) => m.alumni).map((m) => m.id));
  for (const list of Object.values(authorPapers)) {
    for (const raw of list) {
      if (!raw?.paperId || seen.has(raw.paperId) || exclude.has(raw.paperId)) continue;
      const ids = memberIdsOf(raw, roster);
      if (ids.length === 0 || ids.every((id) => alumni.has(id))) continue;
      const p = { ...raw, title: decodeEntities(raw.title ?? ''), venue: raw.venue ? decodeEntities(raw.venue) : raw.venue };
      seen.set(p.paperId, p);
    }
  }
  return [...seen.values()].sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || a.title.localeCompare(b.title));
}

/** A citation is a self-citation when the citing paper has any lab member among its authors. */
export function isSelfCitation(citing: S2Paper, roster: Roster): boolean {
  return (citing.authors ?? []).some((a) => a.authorId != null && roster.byS2.has(a.authorId));
}

export function doiUrl(p: S2Paper): string | undefined {
  const doi = p.externalIds?.DOI;
  return doi ? `https://doi.org/${String(doi)}` : undefined;
}

/** Citations per year for one lab paper (self-citations excluded). */
export function citationsByYear(citing: S2Paper[] | undefined, roster: Roster): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of citing ?? []) {
    if (!c.year || isSelfCitation(c, roster)) continue;
    out[String(c.year)] = (out[String(c.year)] ?? 0) + 1;
  }
  return out;
}

export function shortTitle(title: string, words = 6): string {
  const head = title.split(/[:?]/)[0].trim();
  const w = head.split(/\s+/);
  return w.length <= words ? head : w.slice(0, words).join(' ') + '…';
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
