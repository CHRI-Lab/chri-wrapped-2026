// Production build gate: content schemas, the review flag, and the crossword.
// Run automatically by `npm run build`. Set RESEARCH=sample to check the fixture instead.
import fs from 'node:fs';
import { validateHandwritten, validateResearch } from '../src/lib/schema';

const sample = process.env.RESEARCH === 'sample';
const file = sample ? 'content/research.sample.json' : 'content/research.json';
const H = JSON.parse(fs.readFileSync('content/2026.json', 'utf8'));
const R = JSON.parse(fs.readFileSync(file, 'utf8'));

const errors = [
  ...validateHandwritten(H, JSON.parse(fs.readFileSync('content/authors.json', 'utf8')).members).map((e) => `2026.json: ${e}`),
  ...validateResearch(R, { requireReviewed: !sample }).map((e) => `${file}: ${e}`),
];

// Crossword: every across/down entry must be in the answer bank, the data entries or the word list.
try {
  const { validate, dataEntries, normalise } = await import('./lib/crossword');
  const dict: Record<string, string> = JSON.parse(fs.readFileSync('scripts/crossword-words.json', 'utf8')).words;
  const allowed = new Set<string>([
    ...H.crossword.bank.map((b: { answer: string }) => normalise(b.answer)),
    ...dataEntries(H, R).map((d) => normalise(d.answer)),
    ...(H.crossword.themedOnly ? [] : Object.keys(dict).map(normalise)),
  ]);
  if (!R.crossword) errors.push(`${file}: no crossword grid — run \`npm run crossword\``);
  else errors.push(...validate(R.crossword, allowed).map((e) => `crossword: ${e}`));
} catch (err) {
  errors.push(`crossword check could not run: ${(err as Error).message}`);
}

if (errors.length) {
  console.error('\n✗ Content check failed:\n' + errors.map((e) => '  - ' + e).join('\n') + '\n');
  process.exit(1);
}
console.log(`✓ Content check passed (${file})`);
