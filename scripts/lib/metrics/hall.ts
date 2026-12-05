// Citation hall of fame: evergreen, deep cut and breakout (self-citations already excluded upstream).
import type { HallPaper, HallQuestion } from '../../../src/types';

export interface CitedPaper {
  id: string; title: string; url?: string; venue: string | null; year: number; coauthors: string[];
  byYear: Record<string, number>;
}

const c = (p: CitedPaper, y: number) => p.byYear[String(y)] ?? 0;
const total = (p: CitedPaper) => Object.values(p.byYear).reduce((a, b) => a + b, 0);

/** Consecutive years ending at `year` with at least one citation. */
export function citedRun(p: CitedPaper, year = 2026): number {
  let n = 0;
  while (c(p, year - n) > 0) n++;
  return n;
}

export function breakoutRatio(p: CitedPaper, year = 2026): number {
  return Math.round((c(p, year) / Math.max(1, c(p, year - 1))) * 100) / 100;
}

function toHall(p: CitedPaper, value: number, year: number): HallPaper {
  const byYear: Record<string, number> = {};
  for (let y = p.year; y <= year; y++) byYear[String(y)] = c(p, y);
  return { id: p.id, title: p.title, ...(p.url ? { url: p.url } : {}), venue: p.venue, year: p.year, coauthors: p.coauthors, citationsByYear: byYear, total: total(p), c2026: c(p, year), value };
}

/**
 * Pick 2 distractors from a similar period whose value is strictly "worse" than the answer's,
 * so no distractor also satisfies the question.
 */
export function pickDistractors(pool: CitedPaper[], answer: CitedPaper, value: (p: CitedPaper) => number, worse: (v: number, best: number) => boolean, n = 2): CitedPaper[] {
  const best = value(answer);
  const cands = pool.filter((p) => p.id !== answer.id && worse(value(p), best));
  // nearest publication year first, then the most competitive value
  cands.sort((a, b) => Math.abs(a.year - answer.year) - Math.abs(b.year - answer.year) || Math.abs(value(a) - best) - Math.abs(value(b) - best) || a.id.localeCompare(b.id));
  return cands.slice(0, n);
}

/** Cited in every year after the one it was published in, up to `year` (a 2025 paper only needs 2026). */
export function citedEveryYear(p: CitedPaper, year = 2026): boolean {
  for (let y = p.year + 1; y <= year; y++) if (c(p, y) === 0) return false;
  return p.year < year;
}

/**
 * Three rounds about RECENT work: papers published in the `window` years before `year` (default 2022–2025).
 * Each round has a different answer, and distractors come from the same window with strictly lower values.
 *   1. hit        — most citations in `year`
 *   2. evergreen  — cited every year since it came out, with the most citations overall
 *   3. breakout   — highest year/previous-year ratio among papers with ≥ 10 citations in `year`
 *                   (fallback: next most-cited paper of the last two years)
 */
export function hallOfFame(papers: CitedPaper[], year: number, fallbacks: string[], window = 4): HallQuestion[] {
  const from = year - window, to = year - 1;
  const pool = papers.filter((p) => p.year >= from && p.year <= to);
  const used = new Set<string>();
  const out: HallQuestion[] = [];
  const span = `${from}–${to}`;
  const push = (q: HallQuestion) => { out.push(q); used.add(q.answer.id); };
  const free = (p: CitedPaper) => !used.has(p.id);

  // 1. Top of the charts
  const hits = pool.filter((p) => c(p, year) > 0 && free(p)).sort((a, b) => c(b, year) - c(a, year) || total(b) - total(a) || a.id.localeCompare(b.id));
  if (hits[0]) {
    const a = hits[0];
    const d = pickDistractors(pool, a, (p) => c(p, year), (v, best) => v < best);
    push({ kind: 'hit', question: `Which of our ${span} papers was cited most in ${year}?`, valueLabel: `citations in ${year}`, answer: toHall(a, c(a, year), year), distractors: d.map((p) => toHall(p, c(p, year), year)) });
  } else fallbacks.push(`Hall of fame: no ${span} paper cited in ${year} for "Top of the charts".`);

  // 2. Evergreen: cited every year since publication, most citations overall
  const ever = pool.filter((p) => citedEveryYear(p, year) && free(p)).sort((a, b) => total(b) - total(a) || a.year - b.year || a.id.localeCompare(b.id));
  if (ever[0]) {
    const a = ever[0];
    // distractors: from the window, fewer citations overall (cited every year or not), never the round-1 answer
    const d = pickDistractors(pool.filter(free), a, total, (v, best) => v < best);
    push({ kind: 'evergreen', question: `Which ${span} paper has been cited every year since it came out, with the most citations overall?`, valueLabel: 'citations in total', answer: toHall(a, total(a), year), distractors: d.map((p) => toHall(p, total(p), year)) });
  } else fallbacks.push(`Hall of fame: no ${span} paper cited every year since publication for "Evergreen".`);

  // 3. Breakout
  const qual = pool.filter((p) => c(p, year) >= 10 && free(p)).sort((a, b) => breakoutRatio(b, year) - breakoutRatio(a, year) || c(b, year) - c(a, year) || a.id.localeCompare(b.id));
  if (qual[0]) {
    const a = qual[0];
    const d = pickDistractors(pool.filter((p) => c(p, year) > 0 && free(p)), a, (p) => breakoutRatio(p, year), (v, best) => v < best);
    push({ kind: 'breakout', question: `Which paper broke out in ${year}, with the biggest jump on ${year - 1}?`, valueLabel: `× vs ${year - 1}`, answer: toHall(a, breakoutRatio(a, year), year), distractors: d.map((p) => toHall(p, breakoutRatio(p, year), year)) });
  } else {
    const recent = pool.filter((p) => p.year >= year - 2 && c(p, year) > 0 && free(p)).sort((a, b) => c(b, year) - c(a, year) || a.id.localeCompare(b.id));
    if (recent[0]) {
      const a = recent[0];
      const d = pickDistractors(recent, a, (p) => c(p, year), (v, best) => v < best);
      push({ kind: 'breakout', question: `Which of our ${year - 2}–${year - 1} papers was cited most in ${year}?`, valueLabel: `citations in ${year}`, answer: toHall(a, c(a, year), year), distractors: d.map((p) => toHall(p, c(p, year), year)), fallback: true });
      fallbacks.push(`Hall of fame: no ${span} paper with ≥10 citations in ${year}; "Breakout" uses the ${year - 2}–${year - 1} paper with the most ${year} citations.`);
    } else fallbacks.push('Hall of fame: no "Breakout" candidate.');
  }
  for (const q of out) if (q.distractors.length < 2) fallbacks.push(`Hall of fame: "${q.kind}" has only ${q.distractors.length} valid distractor(s).`);
  return out;
}
