// Pure 5×5 mini-crossword generator + validator. No Node or DOM imports, so it runs
// at build time (scripts/build-crossword.ts) and, as a fallback, in the browser.
import type { Crossword, CrosswordEntry, Handwritten, Research } from '../../src/types';

export type Kind = 'bank' | 'data' | 'dict';
export interface Source { answer: string; clue: string; kind: Kind }

export const SIZE = 5;

export const normalise = (w: string): string =>
  w.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

interface Slot { dir: 'across' | 'down'; row: number; col: number; cells: number[] }

/** All maximal runs of white cells of length >= 2 (so the validator can reject 2s). */
export function runs(grid: string[]): Slot[] {
  const out: Slot[] = [];
  const n = grid.length;
  for (const dir of ['across', 'down'] as const) {
    for (let a = 0; a < n; a++) {
      let start = -1;
      for (let b = 0; b <= n; b++) {
        const r = dir === 'across' ? a : b, c = dir === 'across' ? b : a;
        const white = b < n && grid[r][c] !== '#';
        if (white && start < 0) start = b;
        if (!white && start >= 0) {
          if (b - start >= 2) {
            const cells: number[] = [];
            for (let k = start; k < b; k++) cells.push(dir === 'across' ? a * n + k : k * n + a);
            out.push({ dir, row: dir === 'across' ? a : start, col: dir === 'across' ? start : a, cells });
          }
          start = -1;
        }
      }
    }
  }
  return out;
}

/** Structural problems with a layout (letters are treated as white cells). */
export function patternProblems(grid: string[]): string[] {
  const errs: string[] = [];
  const rs = runs(grid);
  for (const s of rs) if (s.cells.length === 2) errs.push(`two-letter run at r${s.row + 1}c${s.col + 1} ${s.dir}`);
  const covered = new Set(rs.filter((s) => s.cells.length >= 3).flatMap((s) => s.cells));
  const whites: number[] = [];
  for (let i = 0; i < SIZE * SIZE; i++) if (grid[Math.floor(i / SIZE)][i % SIZE] !== '#') whites.push(i);
  for (const w of whites) if (!covered.has(w)) errs.push(`cell r${Math.floor(w / SIZE) + 1}c${(w % SIZE) + 1} is not in any 3+ entry`);
  if (!whites.length) return [...errs, 'grid has no white cells'];
  const seen = new Set([whites[0]]); const q = [whites[0]];
  while (q.length) {
    const c = q.pop()!; const r = Math.floor(c / SIZE), k = c % SIZE;
    for (const [dr, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, kk = k + dk;
      if (rr < 0 || kk < 0 || rr >= SIZE || kk >= SIZE) continue;
      const nb = rr * SIZE + kk;
      if (grid[rr][kk] !== '#' && !seen.has(nb)) { seen.add(nb); q.push(nb); }
    }
  }
  if (seen.size !== whites.length) errs.push('white cells are not all connected');
  return errs;
}

/** Every 180°-symmetric 5×5 layout with at most `maxBlacks` blacks that is a legal mini.
 *  Deterministic order, fewer blacks first. */
export function legalPatterns(maxBlacks = 6): string[][] {
  const out: string[][] = [];
  for (let m = 0; m < 1 << 13; m++) {
    const g: string[] = Array(25).fill('.');
    for (let i = 0; i < 13; i++) if ((m >> i) & 1) { g[i] = '#'; g[24 - i] = '#'; }
    if (g.filter((c) => c === '#').length > maxBlacks) continue;
    const grid = [0, 1, 2, 3, 4].map((r) => g.slice(r * 5, r * 5 + 5).join(''));
    if (patternProblems(grid).length === 0) out.push(grid);
  }
  const blacks = (p: string[]) => p.join('').split('#').length;
  return out.map((p, i) => [p, i] as const).sort((x, y) => blacks(x[0]) - blacks(y[0]) || x[1] - y[1]).map((x) => x[0]);
}

/** Up to 4 data-driven entries (starred), only those that fit a 5×5 and are plain A–Z. */
export function dataEntries(H: Handwritten, R: Research | null | undefined): Source[] {
  const taken = new Set(H.crossword.bank.map((b) => normalise(b.answer)));
  const out: Source[] = [];
  const add = (word: string, clue: string): boolean => {
    const w = normalise(word);
    if (w.length < 3 || w.length > 5 || taken.has(w) || out.length >= 4) return false;
    taken.add(w); out.push({ answer: w, clue, kind: 'data' }); return true;
  };
  const badgeClue: Record<string, (s?: number) => string> = {
    reunion: () => 'Outside co-author, reunited with the lab in 2026',
    streak: (s) => `Outside co-author on a ${s ?? 'multi'}-year streak with us`,
    comeback: () => 'Outside co-author making a 2026 comeback',
    new: () => 'Outside co-author, new to our papers in 2026',
  };
  const order = ['reunion', 'streak', 'comeback', 'new'];
  // up to two outside co-author surnames (page 8)
  let surnames = 0;
  const collabs = (R?.collaborators ?? []).filter((c) => c.badge).slice().sort((a, b) => order.indexOf(a.badge!) - order.indexOf(b.badge!));
  for (const c of collabs) {
    if (surnames >= 2) break;
    if (add(c.name.trim().split(/\s+/).pop() ?? '', badgeClue[c.badge!](c.streak))) surnames++;
  }
  // a signature term (page 4)
  for (const t of R?.vocabulary?.terms ?? []) {
    if (add(t.term, `Signature word in our 2026 papers (${Math.round(t.ratio * 10) / 10}× the field)`)) break;
  }
  // a robot name (page 9)
  const robots = (R?.robots ?? []).slice().sort((a, b) => b.paperIds.length - a.paperIds.length).map((r) => r.name);
  for (const r of [...robots, ...H.robots.map((x) => x.name)]) {
    if (add(r, "One of the lab's robots")) break;
  }
  return out;
}

function hash(s: string): number { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

export interface GenOpts { bank: Source[]; data: Source[]; dict: Record<string, string>; nodeLimit?: number; patterns?: string[][] }

/** Deterministic branch-and-bound search maximising the number of bank + data answers. */
export function generate(o: GenOpts): Crossword | null {
  const preferred = [...o.data, ...o.bank].map((s) => ({ ...s, answer: normalise(s.answer) }));
  const prefSet = new Map(preferred.map((p) => [p.answer, p]));
  const dictWords = Object.keys(o.dict).map(normalise).filter((w) => !prefSet.has(w))
    .sort((a, b) => hash(a + 'chri') - hash(b + 'chri') || (a < b ? -1 : 1));
  const byLen = new Map<number, string[]>();
  for (const w of [...preferred.map((p) => p.answer), ...dictWords]) {
    if (!byLen.has(w.length)) byLen.set(w.length, []);
    byLen.get(w.length)!.push(w);
  }
  const weight = (w: string | null): number => (w && prefSet.has(w) ? (prefSet.get(w)!.kind === 'data' ? 1.01 : 1) : 0);
  const nodeLimit = o.nodeLimit ?? 3000;
  let best: { grid: string[]; score: number } | null = null;

  for (const pattern of o.patterns ?? legalPatterns()) {
    const slots = runs(pattern).filter((s) => s.cells.length >= 3);
    const seeds: [number, string][] = [];
    for (const p of preferred) slots.forEach((s, i) => { if (s.cells.length === p.answer.length) seeds.push([i, p.answer]); });
    for (const [si, seedWord] of seeds) {
      const cells: string[] = pattern.join('').split('').map((ch) => (ch === '#' ? '#' : ''));
      const filled: (string | null)[] = slots.map(() => null);
      const used = new Set<string>();
      let nodes = 0;
      const place = (i: number, w: string): string[] => {
        const prev = slots[i].cells.map((c) => cells[c]);
        slots[i].cells.forEach((c, k) => { cells[c] = w[k]; });
        filled[i] = w; used.add(w); return prev;
      };
      const unplace = (i: number, prev: string[]): void => {
        slots[i].cells.forEach((c, k) => { cells[c] = prev[k]; });
        used.delete(filled[i]!); filled[i] = null;
      };
      const cands = (i: number): string[] => {
        const pat = slots[i].cells.map((c) => cells[c]);
        return (byLen.get(pat.length) ?? []).filter((w) => !used.has(w) && pat.every((ch, k) => !ch || ch === w[k]));
      };
      const solve = (): void => {
        if (++nodes > nodeLimit) return;
        const have = filled.reduce((a, w) => a + weight(w), 0);
        const open = filled.filter((w) => !w).length;
        if (best && have + open * 1.01 <= best.score) return;   // cannot beat the best so far
        let pick = -1, pickC: string[] = [];
        for (let i = 0; i < slots.length; i++) {
          if (filled[i]) continue;
          const c = cands(i);
          if (c.length === 0) return;
          if (pick < 0 || c.length < pickC.length) { pick = i; pickC = c; }
        }
        if (pick < 0) {
          if (!best || have > best.score) {
            const grid: string[] = [];
            for (let r = 0; r < SIZE; r++) grid.push(cells.slice(r * SIZE, r * SIZE + SIZE).join(''));
            best = { grid, score: have };
          }
          return;
        }
        for (const w of pickC) {
          const prev = place(pick, w);
          solve();
          unplace(pick, prev);
          if (nodes > nodeLimit) return;
        }
      };
      place(si, seedWord);
      solve();
    }
  }
  if (!best) return null;
  const clueFor = (w: string): { clue: string; starred: boolean } => {
    const p = prefSet.get(w);
    if (p) return { clue: p.clue, starred: p.kind === 'data' };
    return { clue: o.dict[w] ?? '', starred: false };
  };
  const b = best as { grid: string[]; score: number };
  return { size: SIZE, grid: b.grid, entries: numberEntries(b.grid, clueFor) };
}

/** Standard numbering: a cell is numbered if it starts an across or down entry (3+). */
export function numberEntries(grid: string[], clueFor: (w: string) => { clue: string; starred: boolean }): CrosswordEntry[] {
  const slots = runs(grid).filter((s) => s.cells.length >= 3);
  const startNum = new Map<number, number>();
  let num = 0;
  for (let i = 0; i < SIZE * SIZE; i++) if (slots.some((s) => s.cells[0] === i)) startNum.set(i, ++num);
  const entries = slots.map((s) => {
    const answer = s.cells.map((c) => grid[Math.floor(c / SIZE)][c % SIZE]).join('');
    return { num: startNum.get(s.cells[0])!, dir: s.dir, row: s.row, col: s.col, answer, ...clueFor(answer) };
  });
  return entries.sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'across' ? -1 : 1));
}

/** Returns a list of problems; empty means the crossword is valid. */
export function validate(cw: Crossword | null | undefined, allowed: Set<string>): string[] {
  if (!cw) return ['no crossword'];
  const { grid, entries } = cw;
  if (cw.size !== SIZE || grid.length !== SIZE || grid.some((r) => r.length !== SIZE)) return ['grid must be 5×5'];
  const errs: string[] = [];
  if (grid.some((r) => /[^A-Z#]/.test(r))) errs.push('grid may only hold A–Z and #');
  errs.push(...patternProblems(grid));
  const long = runs(grid).filter((s) => s.cells.length >= 3);
  for (const s of long) {
    const word = s.cells.map((c) => grid[Math.floor(c / SIZE)][c % SIZE]).join('');
    if (!allowed.has(word)) errs.push(`"${word}" is not in the bank, the data entries or the word list`);
    const e = entries.find((x) => x.dir === s.dir && x.row === s.row && x.col === s.col);
    if (!e) errs.push(`missing entry for ${word}`);
    else {
      if (e.answer !== word) errs.push(`entry ${e.num} ${e.dir} says ${e.answer} but the grid has ${word}`);
      if (!e.clue.trim()) errs.push(`entry ${e.num} ${e.dir} has no clue`);
    }
  }
  if (entries.length !== long.length) errs.push(`expected ${long.length} entries, found ${entries.length}`);
  const answers = entries.map((e) => e.answer);
  const dup = answers.filter((a, i) => answers.indexOf(a) !== i);
  if (dup.length) errs.push(`duplicate answers: ${dup.join(', ')}`);
  const expect = numberEntries(grid, () => ({ clue: 'x', starred: false }));
  for (const e of entries) {
    const x = expect.find((y) => y.dir === e.dir && y.row === e.row && y.col === e.col);
    if (x && x.num !== e.num) errs.push(`entry ${e.answer} should be numbered ${x.num}`);
  }
  return errs;
}

/** Convenience: build the sources from content and generate. */
export function buildFromContent(H: Handwritten, R: Research | null | undefined, dict: Record<string, string>, nodeLimit?: number, patterns?: string[][]): { cw: Crossword | null; allowed: Set<string>; data: Source[] } {
  if (H.crossword.themedOnly) dict = {};   // every entry must come from the lab's bank or the data
  const bank: Source[] = H.crossword.bank.map((b) => ({ answer: normalise(b.answer), clue: b.clue, kind: 'bank' }));
  const data = dataEntries(H, R);
  const cw = generate({ bank, data, dict, nodeLimit, patterns });
  const allowed = new Set([...bank.map((b) => b.answer), ...data.map((d) => d.answer), ...Object.keys(dict).map(normalise)]);
  return { cw, allowed, data };
}
