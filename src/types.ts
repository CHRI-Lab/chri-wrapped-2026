// Shared schema for the two content files.
//  - content/2026.json      -> Handwritten   (H)
//  - content/research.json  -> Research      (R, written by scripts/build-research.ts + build-chat.ts + build-crossword.ts)
// Components never hard-code facts: everything they show comes from these two shapes.

export type MonthKey = 'Jan' | 'Feb' | 'Mar' | 'Apr' | 'May' | 'Jun' | 'Jul' | 'Aug' | 'Sep' | 'Oct' | 'Nov' | 'Dec';
export const MONTHS: MonthKey[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type PageType =
  | 'cover' | 'timeline' | 'guess-month' | 'vocabulary' | 'wordle' | 'passport' | 'match-paper'
  | 'network' | 'lab-floor' | 'hall-of-fame' | 'archive' | 'twin-lab' | 'lab-life' | 'crossword' | 'closing';

export interface PageRef { id: string; type: PageType; title: string; dark?: boolean }

export interface Person { name: string; role: string; origin?: string; month?: MonthKey }

export interface StampH {
  short: string;            // "HRI '26"
  full?: string;            // "ACM/IEEE International Conference on Human-Robot Interaction"
  year: number;
  kind: 'published' | 'presented' | 'visited';
  city?: string;            // left blank when unknown
  country?: string;         // left blank when unknown
  note?: string;            // event line, e.g. "Invited talk (Wafa)"
  visa?: boolean;           // accepted but not yet presented ("visa approved")
  paperKeys?: string[];     // keys into papersOfYear
  count?: number;           // e.g. Dagstuhl x2
}

export interface PaperOfYear {
  key: string;
  venue: string;            // short venue, must match a stamp short
  title: string;            // exact title, or a topic line
  exactTitle: boolean;      // true -> render in quotes
  authors: string;          // display string
  award?: string;           // "Honourable Mention (top 5%)"
  status?: string;          // e.g. "Accepted, to appear"
  url?: string;             // DOI / publisher page only
  firstAuthor: string;      // used by "Match the paper"
}

export interface Handwritten {
  papers?: { exclude: Record<string, string>; workshops?: Record<string, string>; notCounted?: Record<string, string>; include?: Record<string, string> };   // paper id → note; applied by the research script
  twinInstitutions?: Record<string, { institution: string; country: string } | string>;   // fills blanks in research twin groups
  meta: { title: string; issue: string; tagline: string; year: number; thanks: string; founded: number };   // founded: citation pages count only papers from this year on
  pages: PageRef[];
  cover: { coverLines: string[]; generatedCoverLine: { template: string; fallback: string } };
  numbers: { label: string; value: number; source: 'H' }[];
  timeline: { month: MonthKey; items: string[] }[];
  newFaces: Person[];
  guessMonth: { event: string; month: MonthKey }[];
  wordle: { puzzles: { word: string; why: string }[]; fromData: { why: string; fallbackWord: string; fallbackWhy: string } };
  passport: { stamps: StampH[] };
  papersOfYear: PaperOfYear[];
  trophies: { title: string; who?: string; bonus?: boolean }[];
  matchPaper: { pairs: { paperKey: string; label: string; author: string }[] };
  participants: { question: string; max: number; step: number; overrides: Record<string, { n: number; setting?: Setting; note?: string }>; exclude?: string[] };
  robots: { name: string; character: string; badge?: string; appearances: { label: string; month: string; footnote?: boolean }[] }[];
  diaries: { robot: string; when: string; text: string }[];
  emoji: { question: string; custom?: Record<string, string>; signature: string; signatureNote: string; fallbackPodium: string[]; fallbackOptions: string[]; distractors: string[] };
  newsroom: { question: string; templates: string[]; sharers?: { memberId: string; topic?: string; line?: string }[] };   // hand-written ranking, used when there is no chat data
  crossword: { bank: { answer: string; clue: string }[]; theme: string; themedOnly?: boolean };
  moments: { title: string; dek: string; headlines: Record<string, string>; fallback: { headline: string; month: string; total: number; emoji: string[] }[] };
  patentGloss?: Record<string, string>;
  manuscripts?: { year: number; members: string[] }[];   // unpublished co-written manuscripts (member ids only); feeds the network, stripped from the bundle   // patent id → English gloss of a non-English patent title
  closing: { doctors: string[]; coming: string[]; headline: string };
  vocabularyTemplates: { summary: string };
}

// ---------------------------------------------------------------- research

export type Setting = 'lab' | 'online' | 'field';

export interface LabPaper {
  id: string;
  title: string;
  year: number;
  venueShort: string | null;
  workshop?: boolean;       // workshop proposal: earns a stamp, not counted as a paper
  notCounted?: boolean;     // lab work, but not counted as a 2026 paper (e.g. not yet published)
  url?: string;             // DOI/publisher URL
  authors: { name: string; memberId?: string }[];
}

export interface VocabTerm { term: string; labPapers: number; labRate: number; peerRate: number; ratio: number; paperIds: string[] }

export interface StampR { short: string; full: string; year: number; paperIds: string[] }

export interface NetNode { id: string; name: string; papers: number; x: number; y: number; ring: boolean }
export interface NetEdge { a: string; b: string; papers: string[]; firstTime: boolean; drafts?: number }   // drafts: unpublished manuscripts together (never named)

export type Badge = 'reunion' | 'comeback' | 'streak' | 'new' | null;
export interface Collaborator { id: string; name: string; years: number[]; badge: Badge; streak?: number; gap?: number; papers2026: string[] }

export interface ParticipantStudy { paperId: string; short: string; n: number; source: 'abstract' | 'fulltext' | 'override'; snippet: string; setting?: Setting; mode: 'auto' | 'override' }

export interface HallPaper {
  id: string; title: string; url?: string; venue: string | null; year: number; coauthors: string[];
  citationsByYear: Record<string, number>; total: number; c2026: number;
  value: number;            // the value the question is about (run length / year / ratio)
}
export interface HallQuestion { kind: 'hit' | 'evergreen' | 'deepcut' | 'breakout'; question: string; valueLabel: string; answer: HallPaper; distractors: HallPaper[]; fallback?: boolean }

export interface CiteMatchPair { memberId: string; ref: { title: string; year: number | null; venue: string | null; by: string }; timesCited: number; citedIn: string[] }

export interface Sighting { org: string; sector: string; citingTitle: string; city?: string; country?: string; labPaperId: string; labPaperTitle: string }

export interface TwinGroup {
  senior: string; institution: string | null; country: string | null;
  theyCitedUs: number; weCitedThem: number; score: number; papers: number;
  links: { ours: string; theirs: string; weight: number }[];  // our paper title -> their paper title
}

export interface Research {
  generatedAt: string;
  reviewed: boolean;        // set to true by hand after the review gate
  sample?: boolean;         // true for the development fixture
  year: number;
  totals: { papers: number; citations: number; stamps: number; participants: number };
  papers: LabPaper[];       // 2026 lab papers
  vocabulary: { peerPapers: number; terms: VocabTerm[] } | null;
  venues: StampR[];
  network: { window: [number, number]; widened: boolean; nodes: NetNode[]; edges: NetEdge[]; mostConnected: string | null; firstTimePairs: number; highlight?: string } | null;
  collaborators: Collaborator[];
  participants: { studies: ParticipantStudy[]; total: number; gameEnabled: boolean };
  robots: { name: string; paperIds: string[] }[];
  hall: HallQuestion[];
  citeMatch?: CiteMatchPair[];   // "Who cited it?" game (page 7)
  archive: {
    byYear: { year: number; citations: number }[];
    medianAge: number | null; mostCitedYear: number | null; yearsCited: number;
    countries: { iso2: string; name: string; count: number }[];
    sightings: Sighting[];
    surprising: { title: string; field: string; labPaperTitle: string }[];
  };
  twin: { mode: 'mutual' | 'fans'; widened: boolean; window: [number, number]; groups: TwinGroup[] } | null;
  shoulders: {
    refs: number; medianAge: number | null; byYear: { year: number; count: number }[];
    oldest: { title: string; year: number; url?: string } | null;
    rarest: { title: string; year: number; citations: number; url?: string } | null;
    foundationalCutoff: number;
  } | null;
  chat: {
    window: [string, string];
    nodes: string[];                                  // member ids (Wafa excluded)
    edges: { a: string; b: string; count: number }[];
    emoji: { name: string; char: string | null; count: number }[];   // top 10; UI never shows counts
    sharers: { memberId: string; topic: string }[];                   // top 5, ranked, Wafa excluded
    moments?: { ts: string; channel: string; month: string; total: number; top: { name: string; char: string | null }[] }[];  // top 10 most-reacted lab posts (no text)
  } | null;
  reach?: {                 // written by scripts/build-lens.ts
    openAccess: { year: number; open: number; total: number }[];   // counted lab papers per year, founding year on
    patents: { id: string; title: string; lang: string | null; jurisdiction: string; year: number; labPaperTitle: string; labPaperYear: number }[];
  } | null;
  crossword: Crossword | null;
  fallbacks: string[];      // human-readable list of triggered fallbacks
}

export interface CrosswordEntry { num: number; dir: 'across' | 'down'; row: number; col: number; answer: string; clue: string; starred: boolean }
export interface Crossword { size: number; grid: string[]; entries: CrosswordEntry[] }   // grid rows, '#' = black

export interface Member { id: string; name: string; short?: string; s2Ids: string[]; role: string; joined: number | null; lead?: boolean; excludeFromChat?: boolean; excludeFromNetwork?: boolean; alumni?: boolean }
