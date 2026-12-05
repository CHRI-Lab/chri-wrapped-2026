// Generates the Sunday Mini from the answer bank (content/2026.json) plus up to 4 data
// entries from the research file, validates it, and writes it into the research file.
// Usage: npx tsx scripts/build-crossword.ts [--sample] [--check]
//   --check  only validate the crossword already stored in the file (used by the build).
// Exits non-zero if the grid is invalid or no fill exists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFromContent, validate } from './lib/crossword';
import type { Handwritten, Research, Crossword } from '../src/types';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sample = process.argv.includes('--sample');
const checkOnly = process.argv.includes('--check');
const researchPath = path.join(root, 'content', sample ? 'research.sample.json' : 'research.json');
const H: Handwritten = JSON.parse(fs.readFileSync(path.join(root, 'content/2026.json'), 'utf8'));
const R: Research = JSON.parse(fs.readFileSync(researchPath, 'utf8'));
const dict: Record<string, string> = JSON.parse(fs.readFileSync(path.join(root, 'scripts/crossword-words.json'), 'utf8')).words;

function show(cw: Crossword): void {
  console.log('\n  ' + cw.grid.map((r) => r.split('').map((c) => (c === '#' ? '■' : c)).join(' ')).join('\n  '));
  for (const e of cw.entries) console.log(`  ${String(e.num).padStart(2)} ${e.dir.padEnd(6)} ${e.answer.padEnd(6)} ${e.starred ? '*' : ' '} ${e.clue}`);
}

const { cw: generated, allowed, data } = buildFromContent(H, R, dict, 6000);
let cw = generated;
if (checkOnly) {
  cw = R.crossword;
  for (const e of cw?.entries ?? []) if (e.starred) allowed.add(e.answer);
}
const errors = validate(cw, allowed);
if (errors.length || !cw) {
  console.error(`✗ crossword invalid (${path.basename(researchPath)}):\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}
const bankUsed = cw.entries.filter((e) => H.crossword.bank.some((b) => b.answer === e.answer)).length;
console.log(`✓ crossword valid — ${cw.entries.length} entries, ${bankUsed} from the bank, ${cw.entries.filter((e) => e.starred).length} from data (candidates: ${data.map((d) => d.answer).join(', ') || 'none'})`);
show(cw);
if (!checkOnly) {
  R.crossword = cw;
  fs.writeFileSync(researchPath, JSON.stringify(R, null, 2) + '\n');
  console.log(`\nwrote crossword → ${path.relative(root, researchPath)}`);
}
