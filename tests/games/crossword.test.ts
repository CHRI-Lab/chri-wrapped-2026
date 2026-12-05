import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFromContent, validate, legalPatterns, patternProblems, generate, numberEntries, dataEntries } from '../../scripts/lib/crossword';
import type { Handwritten, Research, Crossword } from '../../src/types';

const H: Handwritten = JSON.parse(fs.readFileSync('content/2026.json', 'utf8'));
const dict: Record<string, string> = JSON.parse(fs.readFileSync('scripts/crossword-words.json', 'utf8')).words;
const sample: Research = JSON.parse(fs.readFileSync('content/research.sample.json', 'utf8'));

describe('crossword', () => {
  it('every word-list entry is 3-5 letters A-Z with a clue', () => {
    for (const [w, c] of Object.entries(dict)) {
      expect(w).toMatch(/^[A-Z]{3,5}$/);
      expect(c.trim().length).toBeGreaterThan(0);
    }
  });

  it('legal patterns have no 2-letter runs, full coverage and connectivity', () => {
    const pats = legalPatterns();
    expect(pats.length).toBeGreaterThan(10);
    for (const p of pats) expect(patternProblems(p)).toEqual([]);
  });

  it('generator output on the real answer bank passes the validator', () => {
    const { cw, allowed } = buildFromContent(H, null, dict, 6000);
    expect(cw).not.toBeNull();
    expect(validate(cw, allowed)).toEqual([]);
    const bank = new Set(H.crossword.bank.map((b) => b.answer));
    expect(cw!.entries.some((e) => bank.has(e.answer))).toBe(true);
  });

  it('themed-only: every entry is from the lab bank or the data, never the general word list', () => {
    expect(H.crossword.themedOnly).toBe(true);
    const { cw, data } = buildFromContent(H, sample, dict, 6000);
    const lab = new Set([...H.crossword.bank.map((b) => b.answer), ...data.map((d) => d.answer)]);
    for (const e of cw!.entries) expect(lab.has(e.answer)).toBe(true);
  });

  it('the stored sample crossword is valid', () => {
    const allowed = new Set([...H.crossword.bank.map((b) => b.answer), ...(sample.crossword?.entries ?? []).filter((e) => e.starred).map((e) => e.answer)]);
    expect(validate(sample.crossword, allowed)).toEqual([]);
  });

  it('is deterministic', () => {
    const a = generate({ bank: H.crossword.bank.map((b) => ({ ...b, kind: 'bank' as const })), data: [], dict: {}, nodeLimit: 3000 });
    const b = generate({ bank: H.crossword.bank.map((b) => ({ ...b, kind: 'bank' as const })), data: [], dict: {}, nodeLimit: 3000 });
    expect(a).toEqual(b);
  });

  const allowed = new Set(['CAT', 'COT', 'ACT', 'TOE', 'TEA', 'ATE', 'EAT', 'ACE']);
  const mk = (grid: string[]): Crossword => ({ size: 5, grid, entries: numberEntries(grid, () => ({ clue: 'clue', starred: false })) });

  it('rejects a two-letter run', () => {
    const errs = validate(mk(['CAT##', 'O####', 'TO###', '#####', '#####']), allowed);
    expect(errs.some((e) => e.includes('two-letter'))).toBe(true);
  });

  it('rejects a run that is not a word', () => {
    const errs = validate(mk(['CAT##', 'O#O##', 'XQZ##', '#####', '#####']), allowed);
    expect(errs.some((e) => e.includes('XQZ'))).toBe(true);
  });

  it('rejects a wrong size and a missing clue', () => {
    expect(validate({ size: 4, grid: ['AAAA'], entries: [] }, allowed)).toEqual(['grid must be 5×5']);
    const cw = mk(['CAT##', 'O#O##', 'TOE##', '#####', '#####']);
    cw.entries[0].clue = '';
    expect(validate(cw, allowed).some((e) => e.includes('no clue'))).toBe(true);
  });

  it('data entries are starred-length-safe and skip bank words', () => {
    const d = dataEntries(H, sample);
    for (const e of d) { expect(e.answer).toMatch(/^[A-Z]{3,5}$/); expect(H.crossword.bank.some((b) => b.answer === e.answer)).toBe(false); }
    expect(d.length).toBeLessThanOrEqual(4);
  });
});
