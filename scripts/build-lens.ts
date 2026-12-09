// Build-time reach data. Run by hand after `npm run research`:  npm run lens
// Adds a `reach` block (open-access share, patents citing lab papers) to content/research.json and resets
// `reviewed` to false. Needs LENS_API_TOKEN in .env. Raw responses stay in .cache/lens (gitignored).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Handwritten, Research } from '../src/types';
import { loadEnv } from './lib/env';
import { PoliteClient } from './lib/http';
import { reach, type CountedPaper, type LensWork, type LensPatent } from './lib/metrics/reach';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;
const API = 'https://api.lens.org';

interface ScholarlyHit { external_ids?: { type: string; value: string }[]; is_open_access?: boolean; patent_citations?: { lens_id: string }[] }
interface PatentHit { lens_id: string; jurisdiction: string; date_published: string; biblio?: { invention_title?: { text: string; lang?: string }[] } }

async function main() {
  const token = loadEnv(path.join(ROOT, '.env')).LENS_API_TOKEN;
  if (!token) { console.log('No LENS_API_TOKEN in .env: reach layer skipped; the archive page leaves it out.'); return; }
  const listFile = path.join(ROOT, '.cache/lab-papers.json');
  if (!fs.existsSync(listFile)) { console.error('Run `npm run research` first (it writes .cache/lab-papers.json).'); process.exit(1); }
  const papers = JSON.parse(fs.readFileSync(listFile, 'utf8')) as CountedPaper[];
  const H = rd<Handwritten>('content/2026.json');
  const http = new PoliteClient(path.join(ROOT, '.cache/lens'), 1100, { authorization: `Bearer ${token}` });

  const dois = papers.map((p) => p.doi).filter((d): d is string => !!d);
  const works: LensWork[] = [];
  for (let i = 0; i < dois.length; i += 100) {
    const r = await http.json<{ data: ScholarlyHit[] }>(`${API}/scholarly/search`, { method: 'POST', body: {
      query: { terms: { doi: dois.slice(i, i + 100) } }, size: 100, include: ['external_ids', 'is_open_access', 'patent_citations'] } });
    for (const w of r.data) works.push({
      doi: w.external_ids?.find((e) => e.type === 'doi')?.value ?? null,
      isOpenAccess: w.is_open_access === true,   // the field is omitted for closed papers
      patentIds: (w.patent_citations ?? []).map((x) => x.lens_id) });
  }
  const ids = [...new Set(works.flatMap((w) => w.patentIds))];
  const patents: LensPatent[] = [];
  if (ids.length) {
    const r = await http.json<{ data: PatentHit[] }>(`${API}/patent/search`, { method: 'POST', body: {
      query: { terms: { lens_id: ids } }, size: 100, include: ['lens_id', 'jurisdiction', 'date_published', 'biblio.invention_title'] } });
    for (const p of r.data) patents.push({ id: p.lens_id, jurisdiction: p.jurisdiction, published: p.date_published, titles: p.biblio?.invention_title ?? [] });
  }

  const fallbacks: string[] = [];
  const out = reach(papers, works, patents, H.meta.founded, fallbacks);
  const R = rd<Research>('content/research.json');
  R.reach = out;
  R.fallbacks = [...R.fallbacks.filter((f) => !f.startsWith('Reach:')), ...fallbacks];
  R.reviewed = false;
  fs.writeFileSync(path.join(ROOT, 'content/research.json'), JSON.stringify(R, null, 2) + '\n');

  const pct = (o: number, t: number) => (t ? Math.round((o / t) * 100) : 0);
  console.log('\nREACH (review before setting "reviewed": true)');
  console.log(`  matched ${works.length} of ${dois.length} DOIs (${papers.length} counted papers since ${H.meta.founded})`);
  for (const y of out.openAccess) console.log(`  open access ${y.year}: ${y.open}/${y.total} (${pct(y.open, y.total)}%)`);
  for (const p of out.patents) console.log(`  patent ${p.jurisdiction} ${p.year} [${p.id}] "${p.title}" cites "${p.labPaperTitle}" (${p.labPaperYear})${p.lang && p.lang !== 'en' && !H.patentGloss?.[p.id] ? '  ← add an English gloss in 2026.json patentGloss' : ''}`);
  for (const f of fallbacks) console.log(`  ! ${f}`);
  console.log('\nWrote content/research.json (reviewed: false).');
}

main().catch((e) => { console.error(e); process.exit(1); });
