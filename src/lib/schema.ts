// Hand-rolled validators for the two content files (no runtime dependency).
// Each returns a list of human-readable problems; empty = valid.
import { MONTHS, type Handwritten, type Research } from '../types';

const PAGE_TYPES = ['cover', 'timeline', 'guess-month', 'vocabulary', 'wordle', 'passport', 'match-paper', 'network', 'lab-floor', 'hall-of-fame', 'archive', 'twin-lab', 'lab-life', 'crossword', 'closing'];

/** Words that would reveal where content came from. Checked in content and in the built site. */
export const FORBIDDEN_SOURCE_WORDS = [/slack/i, /semantic\s*scholar/i, /data\s*source/i, /news\s*page/i, /chri-lab\.github\.io/i, /\bS2\b/, /openalex/i, /google\s*scholar/i];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

export function validateHandwritten(H: unknown, authorsForSchema?: { id: string }[]): string[] {
  const e: string[] = [];
  if (!isObj(H)) return ['2026.json is not an object'];
  const h = H as unknown as Handwritten;
  const need = (cond: boolean, msg: string) => { if (!cond) e.push(msg); };

  need(isObj(h.meta) && isStr(h.meta.title) && isStr(h.meta.issue) && isStr(h.meta.tagline) && isStr(h.meta.thanks), 'meta: title, issue, tagline and thanks are required');
  need(Array.isArray(h.pages) && h.pages.length === 15, `pages: expected 15 pages, found ${Array.isArray(h.pages) ? h.pages.length : 'none'}`);
  (h.pages ?? []).forEach((p, i) => {
    need(isStr(p.id) && isStr(p.title), `pages[${i}]: id and title required`);
    need(PAGE_TYPES.includes(p.type), `pages[${i}]: unknown type "${p.type}"`);
  });
  need(new Set((h.pages ?? []).map((p) => p.id)).size === (h.pages ?? []).length, 'pages: ids must be unique');

  need(Array.isArray(h.cover?.coverLines) && h.cover.coverLines.length >= 1 && h.cover.coverLines.length <= 3, 'cover.coverLines: expected 1 to 3 hand-written lines');
  need(Array.isArray(h.numbers) && h.numbers.every((n) => isStr(n.label) && Number.isFinite(n.value)), 'numbers: each needs a label and a numeric value');

  need(Array.isArray(h.timeline) && h.timeline.length === 12, 'timeline: expected 12 months');
  (h.timeline ?? []).forEach((m, i) => {
    need(MONTHS.includes(m.month), `timeline[${i}]: bad month "${m.month}"`);
    need(Array.isArray(m.items) && m.items.length >= 1 && m.items.every(isStr), `timeline[${i}] (${m.month}): needs at least one item`);
  });

  need(Array.isArray(h.newFaces) && h.newFaces.length === h.numbers?.find((n) => /arriv|new face/i.test(n.label))?.value, 'newFaces: count must match the "new arrivals" number');
  (h.newFaces ?? []).forEach((p, i) => need(isStr(p.name) && isStr(p.role), `newFaces[${i}]: name and role required`));

  need(Array.isArray(h.guessMonth) && h.guessMonth.length >= 5, 'guessMonth: at least 5 events');
  (h.guessMonth ?? []).forEach((g, i) => need(isStr(g.event) && MONTHS.includes(g.month), `guessMonth[${i}]: event and valid month required`));

  (h.wordle?.puzzles ?? []).forEach((p, i) => need(/^[A-Z]{5}$/.test(p.word) && isStr(p.why), `wordle.puzzles[${i}]: word must be 5 capital letters, with a "why"`));
  need(/^[A-Z]{5}$/.test(h.wordle?.fromData?.fallbackWord ?? ''), 'wordle.fromData.fallbackWord must be 5 capital letters');

  const keys = new Set((h.papersOfYear ?? []).map((p) => p.key));
  (h.papersOfYear ?? []).forEach((p, i) => {
    need(isStr(p.key) && isStr(p.title) && isStr(p.venue) && isStr(p.authors) && typeof p.exactTitle === 'boolean', `papersOfYear[${i}]: key, title, venue, authors, exactTitle required`);
    if (p.url) need(/^https:\/\/(doi\.org|dl\.acm\.org|ieeexplore\.ieee\.org|link\.springer\.com|www\.sciencedirect\.com|arxiv\.org)\//.test(p.url), `papersOfYear[${i}]: url must be a DOI or publisher page`);
  });
  (h.passport?.stamps ?? []).forEach((s, i) => {
    need(isStr(s.short) && Number.isInteger(s.year) && ['published', 'presented', 'visited'].includes(s.kind), `passport.stamps[${i}]: short, year and kind required`);
    (s.paperKeys ?? []).forEach((k) => need(keys.has(k), `passport.stamps[${i}]: unknown paperKey "${k}"`));
  });
  (h.matchPaper?.pairs ?? []).forEach((p, i) => need(keys.has(p.paperKey) && isStr(p.author), `matchPaper.pairs[${i}]: paperKey must exist and author is required`));
  need((h.matchPaper?.pairs ?? []).length === 5, 'matchPaper: expected 5 pairs');

  need(Number.isFinite(h.participants?.max) && Number.isFinite(h.participants?.step) && isObj(h.participants?.overrides), 'participants: max, step and overrides required');
  for (const [k, v] of Object.entries(h.participants?.overrides ?? {})) need(Number.isInteger(v.n) && v.n > 0, `participants.overrides.${k}: n must be a positive integer`);

  (h.robots ?? []).forEach((r, i) => need(isStr(r.name) && isStr(r.character) && Array.isArray(r.appearances), `robots[${i}]: name, character, appearances required`));
  (h.diaries ?? []).forEach((d, i) => need(isStr(d.robot) && isStr(d.when) && isStr(d.text), `diaries[${i}]: robot, when, text required`));
  need(Array.isArray(h.emoji?.fallbackPodium) && h.emoji.fallbackPodium.length === 3 && Array.isArray(h.emoji?.fallbackOptions) && h.emoji.fallbackOptions.length === 6, 'emoji: fallbackPodium (3) and fallbackOptions (6) required');
  (h.crossword?.bank ?? []).forEach((b, i) => need(/^[A-Z]{3,5}$/.test(b.answer) && isStr(b.clue), `crossword.bank[${i}]: answer must be 3–5 capital letters, with a clue`));
  const ids = new Set((authorsForSchema ?? []).map((m) => m.id));
  (h.newsroom?.sharers ?? []).forEach((x, i) => need(isStr(x.memberId) && (isStr(x.topic) || isStr(x.line) || i >= 3) && (!ids.size || ids.has(x.memberId)), `newsroom.sharers[${i}]: memberId must be a member id; the top 3 need a topic or a line`));
  need(isObj(h.moments) && Array.isArray(h.moments.fallback) && isObj(h.moments.headlines), 'moments: title, dek, headlines and fallback required');
  (h.moments?.fallback ?? []).forEach((m, i) => need(isStr(m.headline) && MONTHS.includes(m.month as never) && Number.isInteger(m.total) && m.total > 0 && Array.isArray(m.emoji) && m.emoji.length >= 1 && m.emoji.length <= 2, `moments.fallback[${i}]: headline, month, positive total and 1–2 emoji required`));
  for (const [ts, v] of Object.entries(h.moments?.headlines ?? {})) need(/^\d+\.\d+$/.test(ts) && isStr(v), `moments.headlines["${ts}"]: key must be a message ts, value a headline`);
  need(!(h.newsroom?.sharers ?? []).some((x) => x.memberId === 'wafa'), 'newsroom.sharers: Wafa is excluded from the newsroom');
  need(Array.isArray(h.closing?.doctors) && h.closing.doctors.length >= 1, 'closing.doctors required');

  // Hard rule 1: never say where content came from.
  const text = JSON.stringify(H);
  for (const re of FORBIDDEN_SOURCE_WORDS) if (re.test(text)) e.push(`2026.json mentions a content source (${re})`);
  return e;
}

export function validateResearch(R: unknown, opts: { requireReviewed?: boolean } = {}): string[] {
  const e: string[] = [];
  if (!isObj(R)) return ['research.json is not an object'];
  const r = R as unknown as Research;
  const need = (cond: boolean, msg: string) => { if (!cond) e.push(msg); };
  need(r.year === 2026, 'research.year must be 2026');
  need(isObj(r.totals) && ['papers', 'citations', 'stamps', 'participants'].every((k) => Number.isFinite((r.totals as unknown as Obj)[k])), 'totals: papers, citations, stamps, participants required');
  need(Array.isArray(r.papers), 'papers must be an array');
  need(new Set((r.papers ?? []).map((p) => p.id)).size === (r.papers ?? []).length, 'papers: duplicate paper ids (dedupe failed)');
  need(Array.isArray(r.venues) && Array.isArray(r.collaborators) && Array.isArray(r.robots) && Array.isArray(r.hall) && Array.isArray(r.fallbacks), 'venues, collaborators, robots, hall, fallbacks must be arrays');
  need(isObj(r.participants) && Array.isArray(r.participants.studies), 'participants.studies required');
  need(isObj(r.archive), 'archive required');
  if (r.network) {
    const ids = new Set(r.network.nodes.map((n) => n.id));
    r.network.edges.forEach((ed, i) => need(ids.has(ed.a) && ids.has(ed.b) && ed.a !== ed.b, `network.edges[${i}]: endpoints must be distinct nodes`));
    r.network.nodes.forEach((n) => need(Number.isFinite(n.x) && Number.isFinite(n.y), `network node ${n.id}: missing layout coordinates`));
  }
  if (r.chat) {
    need(!JSON.stringify(r.chat).match(/"(text|message|body)"\s*:/), 'chat: must store aggregates only (found a text field)');
  }
  for (const q of r.hall ?? []) {
    need(q.distractors.every((d) => d.id !== q.answer.id), `hall ${q.kind}: a distractor equals the answer`);
  }
  if (opts.requireReviewed) need(r.reviewed === true, 'research.json has not been reviewed: set "reviewed": true after checking the review report');
  if (opts.requireReviewed) need(!r.sample, 'research.json is the sample fixture');
  const text = JSON.stringify(R);
  for (const re of FORBIDDEN_SOURCE_WORDS) if (re.test(text)) e.push(`research.json mentions a content source (${re})`);
  return e;
}
