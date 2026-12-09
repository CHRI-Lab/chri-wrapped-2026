// Pure pipeline core: PipelineInput (raw records) -> Research (content/research.json) + review stats.
// No IO here, so the whole thing runs offline in tests over tests/fixtures/s2.
import type { Handwritten, Member, Research, LabPaper } from '../../src/types';
import type { PipelineInput, S2Paper } from './s2types';
import { makeRoster, dedupeLabPapers, memberIdsOf, isSelfCitation, doiUrl, citationsByYear, shortTitle } from './metrics/papers';
import { venueOf, venueStamps, mergedStampCount } from './metrics/venues';
import { vocabulary } from './metrics/vocabulary';
import { buildNetwork, outsideCollaborators } from './metrics/network';
import { participantStudies } from './metrics/participants';
import { robotMentions, type RobotAliases } from './metrics/robots';
import { hallOfFame, type CitedPaper } from './metrics/hall';
import { archive, type SectorRules, type Citation2026 } from './metrics/archive';
import { twinLab, shoulders } from './metrics/twin';
import { citeMatch } from './metrics/citeMatch';

export interface PipelineConfig {
  H: Handwritten;
  members: Member[];
  robots: RobotAliases[];
  sectors: SectorRules;
  year?: number;
}

export interface PipelineStats {
  labPapersAll: number;
  missingAbstracts: number;           // among this year's lab papers
  peerPapers: number;
  peerMissingAbstracts: number;
  affiliationCoverage: number;        // share of citing authors with an affiliation
  citationsByPaper: { title: string; c2026: number }[];
  hStampsMissingCity: string[];
  membersWithoutPapers: string[];
  countedEra: { id: string; year: number; title: string; doi: string | null }[];   // lab papers since founding that count as papers (for build-lens)
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function computeResearch(input: PipelineInput, cfg: PipelineConfig): { research: Research; stats: PipelineStats } {
  const year = cfg.year ?? 2026;
  const fallbacks: string[] = [];
  const roster = makeRoster(cfg.members);
  const all = dedupeLabPapers(input.authorPapers, roster, new Set(Object.keys(cfg.H.papers?.exclude ?? {})));
  const y = all.filter((p) => p.year === year);
  const text = (p: S2Paper) => `${p.title}. ${p.abstract ?? ''}`;

  // ---- papers. notCounted: lab work that is not counted as a 2026 paper (no total, stamp or participants)
  const notCounted = new Set(Object.keys(cfg.H.papers?.notCounted ?? {}));
  const counted = y.filter((p) => !notCounted.has(p.paperId));
  const papers: LabPaper[] = y.map((p) => ({
    id: p.paperId, title: p.title, year,
    venueShort: venueOf(p)?.short ?? null,
    ...(cfg.H.papers?.workshops?.[p.paperId] ? { workshop: true } : {}),
    ...(notCounted.has(p.paperId) ? { notCounted: true } : {}),
    ...(doiUrl(p) ? { url: doiUrl(p) } : {}),
    authors: (p.authors ?? []).map((a) => (a.authorId && roster.byS2.has(a.authorId) ? { name: a.name, memberId: roster.byS2.get(a.authorId)! } : { name: a.name })),
  }));

  // ---- venues (aligned to the handwritten stamp spellings)
  const venues = venueStamps(counted, cfg.H.passport.stamps);
  for (const lp of papers) { const v = venues.find((s) => s.paperIds.includes(lp.id)); if (v) lp.venueShort = v.short; }

  // ---- vocabulary
  const peerDocs = input.peers.filter((p) => p.abstract).map((p) => ({ id: p.paperId, text: text(p) }));
  if (peerDocs.length < 1500) fallbacks.push(`Vocabulary: peer baseline has ${peerDocs.length} abstracts (target ≥ 1,500), window ${input.peerWindow.join('–')}.`);
  const terms = y.length ? vocabulary(y.map((p) => ({ id: p.paperId, text: text(p) })), peerDocs) : [];
  if (terms.length < 4) fallbacks.push(`Vocabulary: only ${terms.length} term(s) appear in ≥3 lab papers.`);

  // ---- awards by lab paper (for the network takeaway), matched on exact handwritten titles
  const awardByPaper = new Map<string, string>();
  for (const h of cfg.H.papersOfYear) {
    if (!h.award || !h.exactTitle) continue;
    const hit = all.find((p) => norm(p.title) === norm(h.title));
    if (hit) awardByPaper.set(hit.paperId, h.award.replace(/\s*\(.*\)$/, ''));
  }
  // members marked excludeFromNetwork (Wafa) are left out of the paper network entirely, like the chat layer
  const network = buildNetwork(all, makeRoster(cfg.members.filter((m) => !m.excludeFromNetwork)), year, awardByPaper, fallbacks, cfg.H.manuscripts ?? []);
  const collaborators = outsideCollaborators(all, roster, year);

  // ---- participants
  const participants = participantStudies(
    counted.map((p) => ({ id: p.paperId, title: p.title, abstract: p.abstract, fullText: input.fullTexts[p.paperId] })),
    cfg.H.participants.overrides, cfg.H.participants.exclude ?? [], (t) => shortTitle(t, 5));
  if (!participants.gameEnabled) fallbacks.push(`Participants: only ${participants.studies.length} paper(s) state a usable N; slider game dropped.`);

  // ---- robots
  const robots = robotMentions(y.map((p) => ({ id: p.paperId, title: p.title, abstract: p.abstract })), cfg.robots, cfg.H.robots.map((r) => r.name));

  // ---- citations (self-citations excluded). Only papers from the lab's founding year on count:
  //      cover total, hall of fame, archive and twin lab all describe CHRI-era work.
  const founded = cfg.H.meta.founded ?? 0;
  //      Before this year, a paper also needs the lab lead as an author (otherwise it is usually a member's
  //      work from a previous lab), unless it is listed in content/2026.json → papers.include.
  const leadIds = new Set(cfg.members.filter((m) => m.lead).flatMap((m) => m.s2Ids));
  const include = new Set(Object.keys(cfg.H.papers?.include ?? {}));
  const hasLead = (p: S2Paper) => (p.authors ?? []).some((a) => a.authorId && leadIds.has(a.authorId));
  const era = all.filter((p) => p.year && p.year >= founded && (p.year >= year || hasLead(p) || include.has(p.paperId)));
  const cited: CitedPaper[] = era.map((p) => ({
    id: p.paperId, title: p.title, ...(doiUrl(p) ? { url: doiUrl(p) } : {}), venue: venueOf(p)?.short ?? (p.venue || null), year: p.year!,
    coauthors: (p.authors ?? []).map((a) => a.name), byYear: citationsByYear(input.citations[p.paperId], roster),
  }));
  const hall = hallOfFame(cited, year, fallbacks, Math.max(1, Math.min(5, year - founded)));
  const citations2026 = cited.reduce((s, p) => s + (p.byYear[String(year)] ?? 0), 0);

  // ---- archive
  const cites2026: Citation2026[] = [];
  for (const p of era) for (const c of input.citations[p.paperId] ?? []) {
    if (c.year === year && p.year && !isSelfCitation(c, roster)) cites2026.push({ citing: c, labPaperId: p.paperId, labPaperTitle: p.title, labPaperYear: p.year });
  }
  const arc = archive(cites2026, input.affiliations, cfg.sectors, year, fallbacks);
  const { affiliationCoverage, ...archiveOut } = arc;

  // ---- twin lab
  const excluded = new Set<string>(roster.byS2.keys());
  for (const p of all) if (p.year && p.year >= year - 2) for (const a of p.authors ?? []) if (a.authorId) excluded.add(a.authorId);
  const incoming: { citing: S2Paper; ours: { id: string; title: string } }[] = [];
  for (const p of era) for (const c of input.citations[p.paperId] ?? []) if (!isSelfCitation(c, roster)) incoming.push({ citing: c, ours: { id: p.paperId, title: p.title } });
  const outgoing: { ours: { id: string; title: string; year: number }; cited: S2Paper }[] = [];
  for (const p of all) if (p.year && p.year >= year - 2) for (const r of input.references[p.paperId] ?? []) outgoing.push({ ours: { id: p.paperId, title: p.title, year: p.year }, cited: r });
  const twin = twinLab({ incoming, outgoing, excluded, affiliations: input.affiliations }, year, fallbacks);

  // ---- "Who cited it?" (page 7): each member's most-cited reference in their first-authored 2026 papers
  const cm = citeMatch(y, input.references, roster, { exclude: new Set(Object.keys(cfg.H.papers?.workshops ?? {})), max: 6, venueOf: (r) => venueOf(r)?.short ?? null });
  if (cm.length < 3) fallbacks.push(`Match game: only ${cm.length} member(s) with references in first-authored 2026 papers; using the hand-written paper ↔ author pairs.`);

  // ---- standing on shoulders (references of this year's papers)
  const refs = y.flatMap((p) => input.references[p.paperId] ?? []);
  const sh = refs.length ? shoulders(refs, year) : null;
  if (!sh) fallbacks.push('Standing on shoulders: no references found for this year\'s papers.');

  const research: Research = {
    generatedAt: new Date().toISOString(),
    reviewed: false,
    year,
    totals: { papers: counted.filter((p) => !cfg.H.papers?.workshops?.[p.paperId]).length, citations: citations2026, stamps: mergedStampCount(cfg.H.passport.stamps, venues), participants: participants.total },
    papers,
    vocabulary: terms.length ? { peerPapers: peerDocs.length, terms } : null,
    venues,
    network,
    collaborators,
    participants,
    robots,
    hall,
    citeMatch: cm,
    archive: archiveOut,
    twin,
    shoulders: sh,
    chat: null,
    crossword: null,
    fallbacks,
  };

  const papersBy = new Set(all.flatMap((p) => memberIdsOf(p, roster)));
  const stats: PipelineStats = {
    labPapersAll: all.length,
    missingAbstracts: y.filter((p) => !p.abstract).length,
    peerPapers: input.peers.length,
    peerMissingAbstracts: input.peers.filter((p) => !p.abstract).length,
    affiliationCoverage,
    citationsByPaper: cited.map((p) => ({ title: p.title, c2026: p.byYear[String(year)] ?? 0 })).sort((a, b) => b.c2026 - a.c2026),
    hStampsMissingCity: cfg.H.passport.stamps.filter((s) => !s.city && !['THRI', 'IJHCS', 'IJSR', 'TOCHI'].includes(s.short)).map((s) => s.short),
    membersWithoutPapers: cfg.members.filter((m) => !papersBy.has(m.id)).map((m) => m.name),
    countedEra: era.filter((p) => !notCounted.has(p.paperId) && !cfg.H.papers?.workshops?.[p.paperId])
      .map((p) => ({ id: p.paperId, year: p.year!, title: p.title, doi: typeof p.externalIds?.DOI === 'string' ? p.externalIds.DOI : null })),
  };
  return { research, stats };
}
