// Venue normalisation: long venue strings -> passport short names, merged with the handwritten stamps.
import type { StampH, StampR } from '../../../src/types';
import type { S2Paper } from '../s2types';

type Style = 'conf' | 'year4' | 'journal';
const RULES: { re: RegExp; short: string; style: Style }[] = [
  { re: /transactions on human[- ]robot interaction|^thri$|\bj\. hum\.-robot interact/i, short: 'THRI', style: 'journal' },
  { re: /\bro-?man\b|robot and human interactive communication/i, short: 'RO-MAN', style: 'conf' },
  { re: /international journal of social robotics|^ijsr$/i, short: 'IJSR', style: 'journal' },
  { re: /conference on human[- ]robot interaction|^(acm\/ieee )?hri\b|\(hri\)/i, short: 'HRI', style: 'conf' },
  { re: /international journal of human[- ]computer studies|^ijhcs$/i, short: 'IJHCS', style: 'journal' },
  { re: /transactions on computer[- ]human interaction|^tochi$/i, short: 'TOCHI', style: 'journal' },
  { re: /human factors in computing systems|^chi\b|\bchi '?\d\d\b|chi extended abstracts/i, short: 'CHI', style: 'conf' },
  { re: /designing interactive systems|^dis\b/i, short: 'DIS', style: 'conf' },
  { re: /computer[- ]supported cooperative work|^cscw\b/i, short: 'CSCW', style: 'conf' },
  { re: /australasian conference on robotics and automation|^acra\b/i, short: 'ACRA', style: 'year4' },
  { re: /robotics and automation letters|^ra-?l$/i, short: 'RA-L', style: 'journal' },
  { re: /international conference on robotics and automation|^icra\b/i, short: 'ICRA', style: 'conf' },
  { re: /intelligent robots and systems|^iros\b/i, short: 'IROS', style: 'conf' },
  { re: /user interface software and technology|^uist\b/i, short: 'UIST', style: 'conf' },
  { re: /interactive,? mobile,? wearable|^imwut$/i, short: 'IMWUT', style: 'journal' },
  { re: /intelligent user interfaces|^iui\b/i, short: 'IUI', style: 'conf' },
  { re: /human[- ]agent interaction|^hai\b/i, short: 'HAI', style: 'conf' },
  { re: /intelligent virtual agents|^iva\b/i, short: 'IVA', style: 'conf' },
  { re: /conference on robot learning|^corl\b/i, short: 'CoRL', style: 'conf' },
  { re: /frontiers in robotics and ai/i, short: 'Frontiers in Robotics & AI', style: 'journal' },
  { re: /australian conference on human[- ]computer interaction|^ozchi\b/i, short: 'OzCHI', style: 'conf' },
  { re: /multimodal interaction|^icmi\b/i, short: 'ICMI', style: 'conf' },
  { re: /augmented humans|^ahs?$/i, short: 'AHs', style: 'conf' },   // S2 sometimes resolves "AHs" to an unrelated hardware conference
  { re: /^science robotics$/i, short: 'Science Robotics', style: 'journal' },
];
const EXCLUDE = /arxiv|biorxiv|medrxiv|ssrn|research square|preprints?\b|techrxiv|psyarxiv|osf preprints/i;

export function normaliseVenue(raw: string | null | undefined, year: number | null, altNames: string[] = []): { short: string; full: string } | null {
  const full = (raw ?? '').trim();
  if (!full || EXCLUDE.test(full)) return null;
  const candidates = [full, ...altNames];
  for (const rule of RULES) {
    if (candidates.some((c) => rule.re.test(c.trim()))) {
      const y = year ?? 0;
      if (rule.short === 'AHs') return { short: y ? `AHs '${String(y).slice(2)}` : 'AHs', full: 'Augmented Humans International Conference' };
      const short = rule.style === 'conf' && y ? `${rule.short} '${String(y).slice(2)}` : rule.style === 'year4' && y ? `${rule.short} ${y}` : rule.short;
      return { short, full };
    }
  }
  // Unknown venue: prefer a short alternate name, else a cleaned version of the full name.
  const alt = altNames.find((a) => a.length <= 14 && /^[A-Z][A-Za-z0-9&\-' ]+$/.test(a));
  if (alt) return { short: alt, full };
  const cleaned = full.replace(/^proceedings of (the )?/i, '').replace(/\b(19|20)\d\d\b/g, '').replace(/\s{2,}/g, ' ').trim();
  return { short: cleaned, full };
}

export function venueOf(p: S2Paper): { short: string; full: string } | null {
  return normaliseVenue(p.venue || p.publicationVenue?.name || '', p.year, p.publicationVenue?.alternate_names ?? []);
}

/** Canonical key so "HRI 2027" and "HRI '27" compare equal. */
export function stampKey(short: string): string {
  const m = /^(.*?)\s*(?:'(\d\d)|(\d{4}))$/.exec(short.trim());
  if (!m) return short.trim().toLowerCase();
  const year = m[2] ? 2000 + Number(m[2]) : Number(m[3]);
  return `${m[1].trim().toLowerCase()}|${year}`;
}

/**
 * Stamps from 2026 lab papers. Shorts that match a handwritten stamp take the handwritten spelling,
 * so the UI can deduplicate by `short`.
 */
export function venueStamps(papers2026: S2Paper[], hStamps: StampH[]): StampR[] {
  const hByKey = new Map(hStamps.map((s) => [stampKey(s.short), s.short]));
  const byShort = new Map<string, StampR>();
  for (const p of papers2026) {
    const v = venueOf(p);
    if (!v) continue;
    const short = hByKey.get(stampKey(v.short)) ?? v.short;
    const s = byShort.get(short) ?? { short, full: v.full, year: p.year ?? 2026, paperIds: [] };
    s.paperIds.push(p.paperId);
    byShort.set(short, s);
  }
  return [...byShort.values()].sort((a, b) => b.paperIds.length - a.paperIds.length || a.short.localeCompare(b.short));
}

/** Number of distinct stamps once handwritten and data stamps are merged. */
export function mergedStampCount(hStamps: StampH[], rStamps: StampR[]): number {
  return new Set([...hStamps.map((s) => stampKey(s.short)), ...rStamps.map((s) => stampKey(s.short))]).size;
}
