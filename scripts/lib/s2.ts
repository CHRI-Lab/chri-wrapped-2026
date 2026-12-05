// Semantic Scholar Graph API data source (build time only), plus an offline fixture source.
import fs from 'node:fs';
import path from 'node:path';
import type { S2Paper, PipelineInput } from './s2types';
import { PoliteClient } from './http';
import { makeRoster, dedupeLabPapers } from './metrics/papers';
import { largestN } from './metrics/participants';
import type { Member } from '../../src/types';

export interface DataSource {
  authorPapers(id: string): Promise<S2Paper[]>;
  citations(paperId: string): Promise<S2Paper[]>;
  references(paperId: string): Promise<S2Paper[]>;
  peers(years: [number, number]): Promise<S2Paper[]>;
  affiliations(authorIds: string[]): Promise<Record<string, string[]>>;
  fullText(p: S2Paper): Promise<string | null>;
}

const BASE = 'https://api.semanticscholar.org/graph/v1';
const PAPER_FIELDS = 'paperId,title,year,venue,publicationVenue,externalIds,abstract,authors,citationCount,publicationDate,openAccessPdf,fieldsOfStudy';
/** Peer baseline venues (as S2 names them). */
export const PEER_VENUES = [
  'HRI', 'ACM/IEEE International Conference on Human-Robot Interaction', 'IEEE/ACM International Conference on Human-Robot Interaction',
  'ACM Transactions on Human-Robot Interaction', 'CHI', 'International Conference on Human Factors in Computing Systems',
  'International Journal of Social Robotics',
];

export class S2Source implements DataSource {
  private http: PoliteClient;
  constructor(apiKey?: string, cacheDir = '.cache/s2') {
    this.http = new PoliteClient(cacheDir, 1200, apiKey ? { 'x-api-key': apiKey } : {});
  }

  private async paged<T>(url: string, pick: (row: T) => S2Paper | undefined, pageSize: number): Promise<S2Paper[]> {
    const out: S2Paper[] = [];
    let offset = 0;
    for (;;) {
      const sep = url.includes('?') ? '&' : '?';
      const r = await this.http.json<{ data?: T[]; next?: number }>(`${url}${sep}limit=${pageSize}&offset=${offset}`);
      for (const row of r.data ?? []) { const p = pick(row); if (p?.paperId) out.push(p); }
      if (r.next === undefined || r.next === null || !(r.data ?? []).length) break;
      offset = r.next;
      if (offset >= 9000) break;   // API hard limit for offset paging
    }
    return out;
  }

  authorPapers(id: string) {
    return this.paged<S2Paper>(`${BASE}/author/${encodeURIComponent(id)}/papers?fields=${PAPER_FIELDS}`, (p) => p, 500);
  }
  citations(paperId: string) {
    return this.paged<{ citingPaper: S2Paper }>(`${BASE}/paper/${paperId}/citations?fields=paperId,title,year,authors,fieldsOfStudy,externalIds,venue`, (r) => r.citingPaper, 1000);
  }
  references(paperId: string) {
    return this.paged<{ citedPaper: S2Paper }>(`${BASE}/paper/${paperId}/references?fields=paperId,title,year,authors,citationCount,externalIds,venue`, (r) => r.citedPaper, 1000);
  }
  async peers(years: [number, number]) {
    const out: S2Paper[] = [];
    let token: string | undefined;
    const yr = years[0] === years[1] ? String(years[0]) : `${years[0]}-${years[1]}`;
    let query = '';
    for (let page = 0; page < 20; page++) {
      const url = `${BASE}/paper/search/bulk?fields=paperId,title,abstract,venue,year&year=${yr}&venue=${encodeURIComponent(PEER_VENUES.join(','))}${query ? `&query=${encodeURIComponent(query)}` : ''}${token ? `&token=${token}` : ''}`;
      let r: { data?: S2Paper[]; token?: string };
      try { r = await this.http.json(url); } catch (e) {
        if (!query) { query = 'robot | human | user | interaction | people | study'; page--; continue; }
        throw e;
      }
      out.push(...(r.data ?? []));
      token = r.token;
      if (!token) break;
    }
    return out;
  }
  async affiliations(ids: string[]) {
    const out: Record<string, string[]> = {};
    const uniq = [...new Set(ids)];
    for (let i = 0; i < uniq.length; i += 1000) {
      const batch = uniq.slice(i, i + 1000);
      const r = await this.http.json<({ authorId: string; affiliations?: string[] } | null)[]>(`${BASE}/author/batch?fields=name,affiliations`, { method: 'POST', body: { ids: batch } });
      for (const a of r) if (a?.authorId && a.affiliations?.length) out[a.authorId] = a.affiliations;
    }
    return out;
  }
  /** Open-access full text, only where a cheap HTML rendering exists (arXiv papers via ar5iv). PDFs are not parsed. */
  async fullText(p: S2Paper) {
    const ax = p.externalIds?.ArXiv;
    if (!ax) return null;
    const html = await this.http.text(`https://ar5iv.labs.arxiv.org/html/${ax}`);
    return html ? htmlToText(html) : null;
  }
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|h\d|section|li|tr)>/gi, '\n')
    .replace(/<h(\d)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#\d+;/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
}

/** Offline source over tests/fixtures/s2 (same record shapes as the API). */
export class FixtureSource implements DataSource {
  private d: { authorPapers: Record<string, S2Paper[]>; citations: Record<string, S2Paper[]>; references: Record<string, S2Paper[]>; peers: S2Paper[]; affiliations: Record<string, string[]>; fullTexts: Record<string, string> };
  constructor(dir: string) {
    const rd = (f: string, dflt: unknown) => { const p = path.join(dir, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : dflt; };
    this.d = { authorPapers: rd('authorPapers.json', {}), citations: rd('citations.json', {}), references: rd('references.json', {}), peers: rd('peers.json', []), affiliations: rd('affiliations.json', {}), fullTexts: rd('fullTexts.json', {}) };
  }
  async authorPapers(id: string) { return this.d.authorPapers[id] ?? []; }
  async citations(id: string) { return this.d.citations[id] ?? []; }
  async references(id: string) { return this.d.references[id] ?? []; }
  async peers(years: [number, number]) { return this.d.peers.filter((p) => p.year && p.year >= years[0] && p.year <= years[1]); }
  async affiliations(ids: string[]) { return Object.fromEntries(ids.filter((i) => this.d.affiliations[i]).map((i) => [i, this.d.affiliations[i]])); }
  async fullText(p: S2Paper) { return this.d.fullTexts[p.paperId] ?? null; }
}

/** Fetch everything the pipeline needs. */
export async function gatherInput(src: DataSource, members: Member[], year: number, log: (s: string) => void = () => {}): Promise<PipelineInput> {
  const roster = makeRoster(members);
  const authorPapers: Record<string, S2Paper[]> = {};
  for (const m of members) for (const id of m.s2Ids) {
    log(`papers for ${m.name} (${id})`);
    authorPapers[id] = await src.authorPapers(id);
  }
  const lab = dedupeLabPapers(authorPapers, roster);
  log(`${lab.length} distinct lab papers`);
  const citations: Record<string, S2Paper[]> = {};
  for (const [i, p] of lab.entries()) { if (i % 20 === 0) log(`citations ${i + 1}/${lab.length}`); citations[p.paperId] = await src.citations(p.paperId); }
  const references: Record<string, S2Paper[]> = {};
  for (const p of lab.filter((x) => x.year && x.year >= year - 2)) references[p.paperId] = await src.references(p.paperId);

  let peerWindow: [number, number] = [year, year];
  let peers = await src.peers(peerWindow);
  if (peers.filter((p) => p.abstract).length < 1500) {
    peerWindow = [year - 1, year];
    log(`peer baseline thin (${peers.length}); widening to ${peerWindow.join('–')}`);
    peers = await src.peers(peerWindow);
  }

  const ids = new Set<string>();
  for (const list of Object.values(citations)) for (const c of list) if (c.year && c.year >= year - 2) for (const a of c.authors ?? []) if (a.authorId) ids.add(a.authorId);
  for (const list of Object.values(references)) for (const r of list) { const la = r.authors?.[r.authors.length - 1]; if (la?.authorId) ids.add(la.authorId); }
  log(`affiliations for ${ids.size} authors`);
  const affiliations = await src.affiliations([...ids]);

  const fullTexts: Record<string, string> = {};
  for (const p of lab.filter((x) => x.year === year)) {
    if (p.abstract && largestN(p.abstract)) continue;
    const t = await src.fullText(p);
    if (t) fullTexts[p.paperId] = t;
  }
  return { authorPapers, citations, references, peers, peerWindow, affiliations, fullTexts };
}
