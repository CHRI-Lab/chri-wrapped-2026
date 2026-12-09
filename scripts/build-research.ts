// Build-time research data. Run by hand:  npm run research   (or  npm run research:sample  for the offline fixture)
// Writes content/research.json (reviewed:false) and prints a review report. The site never calls an API.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Handwritten, Member, Research } from '../src/types';
import { loadEnv } from './lib/env';
import { S2Source, FixtureSource, gatherInput, type DataSource } from './lib/s2';
import { computeResearch } from './lib/pipeline';
import { reviewReport } from './lib/report';
import type { RobotAliases } from './lib/metrics/robots';
import type { SectorRules } from './lib/metrics/archive';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

async function main() {
  const fixture = process.argv.includes('--fixture');
  const YEAR = 2026;
  const H = rd<Handwritten>('content/2026.json');
  const robots = rd<{ robots: RobotAliases[] }>('scripts/robots.json').robots;
  const sectors = rd<SectorRules>('scripts/sectors.json');
  const members = rd<{ members: Member[] }>(fixture ? 'tests/fixtures/s2/authors.json' : 'content/authors.json').members;

  const missing = members.filter((m) => !m.s2Ids?.length);
  if (!fixture && missing.length) {
    console.error('\nSemantic Scholar author IDs are missing for:\n' + missing.map((m) => `  - ${m.name} (${m.id})`).join('\n'));
    console.error('\nAdd each person\'s ID(s) to "s2Ids" in content/authors.json (the number at the end of their');
    console.error('semanticscholar.org/author/<name>/<ID> page). People are never matched by name.');
    console.error('If someone has no profile yet, set "s2Ids": ["none"] to confirm and they will be skipped.\n');
    process.exit(1);
  }
  const active = members.map((m) => ({ ...m, s2Ids: m.s2Ids.filter((id) => id !== 'none') }));

  const env = loadEnv(path.join(ROOT, '.env'));
  const src: DataSource = fixture ? new FixtureSource(path.join(ROOT, 'tests/fixtures/s2')) : new S2Source(env.S2_API_KEY || undefined, path.join(ROOT, '.cache/s2'));
  const input = await gatherInput(src, active, YEAR, (s) => console.error(`· ${s}`));
  const { research, stats } = computeResearch(input, { H, members: active, robots, sectors, year: YEAR });

  const outFile = fixture ? 'tests/fixtures/research.fixture.json' : 'content/research.json';
  // keep blocks produced by the other build scripts
  try {
    const prev = rd<Research>(outFile);
    if (prev.chat) research.chat = prev.chat;
    if (prev.crossword) research.crossword = prev.crossword;
    if (prev.reach) { research.reach = prev.reach; research.fallbacks.push(...prev.fallbacks.filter((f) => f.startsWith('Reach:'))); }
  } catch { /* first run */ }
  if (fixture) research.sample = true;
  fs.writeFileSync(path.join(ROOT, outFile), JSON.stringify(research, null, 2) + '\n');

  const report = reviewReport(research, stats, active, H);
  fs.mkdirSync(path.join(ROOT, '.cache'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, '.cache/review-report.txt'), report + '\n');
  if (!fixture) fs.writeFileSync(path.join(ROOT, '.cache/lab-papers.json'), JSON.stringify(stats.countedEra, null, 2) + '\n');   // read by npm run lens
  console.log(report);
  console.log(`\nWrote ${outFile}. Report saved to .cache/review-report.txt.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
