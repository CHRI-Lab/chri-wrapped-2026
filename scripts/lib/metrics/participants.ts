// Study participant counts (N) from abstracts / open-access full text.
// Rule: take the LARGEST per-study N reported in a paper, never the sum of overlapping reports,
// and ignore explicit aggregates ("in total", "overall", "combined").
import type { ParticipantStudy, Setting } from '../../../src/types';

const NOUNS = 'participants|people|persons|users|subjects|respondents|volunteers|adults|older adults|children|students|workers|crowdworkers|individuals|participant pairs|dyads|pairs|teams|families|patients|clinicians|nurses|teachers|caregivers|novices|experts|operators|drivers|pedestrians|visitors|passersby|employees|interviewees';
const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const WORD_RE = '(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|ten|(?:one|two|three|four|five|six|seven|eight|nine)';

function wordToNum(w: string): number | null {
  const parts = w.toLowerCase().split(/[- ]/);
  let n = 0;
  for (const p of parts) { if (!(p in WORD_NUM)) return null; n += WORD_NUM[p]; }
  return n || null;
}

const PATTERNS: RegExp[] = [
  /\b[Nn]\s*=\s*(\d{1,3}(?:,\d{3})?|\d{1,5})\b/g,                                            // N = 24, (n=24)
  new RegExp(`\\b(\\d{1,3}(?:,\\d{3})|\\d{1,5})\\s+(?:[A-Za-z-]+\\s+){0,2}?(?:${NOUNS})\\b`, 'gi'), // 24 participants, 120 crowd workers
  new RegExp(`\\b(${WORD_RE})\\s+(?:[A-Za-z-]+\\s+){0,2}?(?:${NOUNS})\\b`, 'gi'),               // twenty-four participants
];
const AGGREGATE_BEFORE = /(in total|total of|overall|combined|altogether|in sum|across (all|both|the) (studies|experiments))[\s,:]*$/i;
const AGGREGATE_AFTER = /^[^.;]{0,25}?\b(in total|overall|combined|altogether|across (all|both|the) (studies|experiments))\b/i;

const THINGS = 'publications|papers|articles|studies|records|devices|systems|apps|applications|items|tasks|trials|sessions|images|videos|robots|documents|works|reviews|datasets|samples|frames|tangibles|prototypes|artifacts|artefacts|tools|posts|comments|tweets|projects';
const NOT_PEOPLE_AFTER = new RegExp(`^\\)?\\s*(?:[A-Za-z-]+\\s+){0,1}(?:${THINGS})\\b`, 'i');
const NOT_PEOPLE_BEFORE = new RegExp(`(?:${THINGS}|review of [a-z ]{0,30})\\s*\\(?\\s*$`, 'i');

export interface NMatch { n: number; snippet: string; index: number }

export function extractNs(text: string): NMatch[] {
  const out: NMatch[] = [];
  for (const [pi, re] of PATTERNS.entries()) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const raw = m[1];
      const n = /\d/.test(raw) ? Number(raw.replace(/,/g, '')) : wordToNum(raw);
      if (!n || n < 2 || n > 100000) continue;
      if (/\d/.test(raw) && n >= 1900 && n <= 2100 && !/^[Nn]/.test(m[0])) continue;  // looks like a year
      const i = m.index ?? 0;
      const before = text.slice(Math.max(0, i - 30), i);
      const after = text.slice(i + m[0].length, i + m[0].length + 40);
      if (AGGREGATE_BEFORE.test(before) || AGGREGATE_AFTER.test(after)) continue;
      // "N = 353 publications", "(n=65) tangible devices": counts of things, not people
      if ((pi === 0 && NOT_PEOPLE_AFTER.test(after)) || NOT_PEOPLE_BEFORE.test(before)) continue;
      // "four triads (each with one remote and two co-located participants)": a group's make-up, not a study's N
      if (/\b(each|per|every)\b[^.;()]{0,30}$/i.test(text.slice(Math.max(0, i - 45), i))) continue;
      // skip percentages / stats like "24% of participants"
      if (/%\s*$/.test(text.slice(i, i + raw.length + 1))) continue;
      const s = Math.max(0, i - 40), e = Math.min(text.length, i + m[0].length + 40);
      out.push({ n, index: i, snippet: (s > 0 ? '…' : '') + text.slice(s, e).replace(/\s+/g, ' ').trim() + (e < text.length ? '…' : '') });
    }
  }
  return out;
}

/** Largest per-study N in a paper, or null. */
export function largestN(text: string): NMatch | null {
  const ms = extractNs(text);
  if (!ms.length) return null;
  return ms.reduce((best, m) => (m.n > best.n ? m : best));
}

export function detectSetting(text: string): Setting | undefined {
  if (/in[- ]the[- ]wild|field (study|deployment|trial|experiment)|deployed (in|at)|in situ|longitudinal deployment|real[- ]world deployment/i.test(text)) return 'field';
  if (/\bonline\b|crowd|prolific|mturk|mechanical turk|web[- ]based (study|survey|experiment)|video[- ]based (online )?study/i.test(text)) return 'online';
  if (/laborator|lab study|lab[- ]based|in[- ]person|controlled (experiment|study)|user study/i.test(text)) return 'lab';
  return undefined;
}

/** Restrict full text to the method section where we can find it (avoids "a study with 300 participants [12]" in related work). */
export function methodSection(full: string): string {
  const start = full.search(/(?:^|\n)\s*(\d+(\.\d+)*\s*)?(method|methods|methodology|study design|experimental design|participants|user study|experiment)\b/i);
  if (start < 0) return full.slice(0, Math.floor(full.length * 0.4));
  const rest = full.slice(start);
  const end = rest.search(/\n\s*(\d+(\.\d+)*\s*)?(results|findings|discussion)\b/i);
  return end > 0 ? rest.slice(0, end) : rest.slice(0, 20000);
}

export interface PaperText { id: string; title: string; abstract?: string | null; fullText?: string | null }

export function participantStudies(
  papers: PaperText[],
  overrides: Record<string, { n: number; setting?: Setting; note?: string }> = {},
  exclude: string[] = [],
  shortTitle: (t: string) => string = (t) => t,
): { studies: ParticipantStudy[]; total: number; gameEnabled: boolean } {
  const studies: ParticipantStudy[] = [];
  for (const p of papers) {
    if (exclude.includes(p.id)) continue;
    const ov = overrides[p.id];
    if (ov) {
      studies.push({ paperId: p.id, short: shortTitle(p.title), n: ov.n, source: 'override', snippet: ov.note ?? 'Set by hand', setting: ov.setting ?? detectSetting(p.abstract ?? ''), mode: 'override' });
      continue;
    }
    let m = p.abstract ? largestN(p.abstract) : null;
    let source: 'abstract' | 'fulltext' = 'abstract';
    if (!m && p.fullText) { m = largestN(methodSection(p.fullText)); source = 'fulltext'; }
    if (!m) continue;
    const setting = detectSetting(`${p.abstract ?? ''} ${source === 'fulltext' ? methodSection(p.fullText ?? '') : ''}`);
    studies.push({ paperId: p.id, short: shortTitle(p.title), n: m.n, source, snippet: m.snippet, ...(setting ? { setting } : {}), mode: 'auto' });
  }
  studies.sort((a, b) => b.n - a.n);
  return { studies, total: studies.reduce((s, x) => s + x.n, 0), gameEnabled: studies.length >= 3 };
}
