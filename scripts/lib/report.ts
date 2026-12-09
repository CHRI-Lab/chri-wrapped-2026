// Human-readable review report printed before anything ships.
import type { Research, Member, Handwritten } from '../../src/types';
import type { PipelineStats } from './pipeline';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const top = <T>(xs: T[], n = 10) => xs.slice(0, n);

export function reviewReport(R: Research, stats: PipelineStats | null, members: Member[], H: Handwritten): string {
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  const title = (id: string) => R.papers.find((p) => p.id === id)?.title ?? id;
  const L: string[] = [];
  const h = (s: string) => { L.push('', `== ${s} ${'='.repeat(Math.max(0, 70 - s.length))}`); };
  L.push(`CHRI Lab Wrapped — research review report (${R.year})`, `generated ${R.generatedAt}${R.sample ? '  [SAMPLE]' : ''}`);

  h('Totals');
  L.push(`2026 lab papers: ${R.totals.papers}   citations in 2026 (no self-cites): ${R.totals.citations}   stamps: ${R.totals.stamps}   participants: ${R.totals.participants}`);
  if (stats) {
    L.push(`all-time lab papers: ${stats.labPapersAll}`);
    L.push(`top 10 papers by 2026 citations:`);
    for (const p of top(stats.citationsByPaper)) L.push(`  ${String(p.c2026).padStart(4)}  ${p.title}`);
  }

  h('2026 papers');
  for (const p of R.papers) L.push(`  [${p.venueShort ?? 'no venue'}] ${p.title}  (${p.authors.map((a) => a.name + (a.memberId ? '*' : '')).join(', ')})`);
  L.push('  (* = lab member)');

  h('Vocabulary (top 10)');
  if (R.vocabulary) for (const t of top(R.vocabulary.terms)) L.push(`  ${t.term.padEnd(18)} ×${t.ratio.toFixed(2).padStart(6)}  in ${t.labPapers} lab papers`);
  else L.push('  (none)');
  L.push(`  peer baseline: ${R.vocabulary?.peerPapers ?? 0} abstracts`);

  h('Venue stamps');
  for (const s of H.passport.stamps) L.push(`  H  ${s.short.padEnd(18)} ${s.kind.padEnd(10)} city: ${s.city || '— MISSING'}${s.country ? `, ${s.country}` : ''}`);
  const hShorts = new Set(H.passport.stamps.map((s) => s.short));
  for (const s of R.venues) L.push(`  R  ${s.short.padEnd(18)} ${String(s.paperIds.length).padStart(2)} paper(s)${hShorts.has(s.short) ? '  (matches H stamp)' : '  NEW — city unknown'}   ← ${s.full}`);
  if (stats?.hStampsMissingCity.length) L.push(`  missing cities (H): ${stats.hStampsMissingCity.join(', ')}`);

  h('Inside network');
  if (R.network) {
    L.push(`  window ${R.network.window.join('–')}${R.network.widened ? ' (WIDENED)' : ''}; most connected: ${R.network.mostConnected ? name(R.network.mostConnected) : '—'}; first-time pairs: ${R.network.firstTimePairs}`);
    for (const e of R.network.edges) L.push(`  ${e.firstTime ? 'NEW ' : '    '}${name(e.a)} — ${name(e.b)}  ×${e.papers.length}`);
    L.push(`  outer ring: ${R.network.nodes.filter((n) => n.ring).map((n) => n.name).join(', ') || '—'}`);
    if (R.network.highlight) L.push(`  takeaway: ${R.network.highlight}`);
  }

  h('Outside collaborators (top 10)');
  for (const c of top(R.collaborators)) L.push(`  ${(c.badge ?? '—').padEnd(9)} ${c.name.padEnd(28)} years: ${c.years.join(' ')}${c.gap !== undefined ? `  gap ${c.gap}` : ''}${c.streak ? `  streak ${c.streak}` : ''}`);
  L.push(`  (${R.collaborators.length} outside co-authors in 2026)`);

  h('Participants');
  for (const s of R.participants.studies) L.push(`  N=${String(s.n).padEnd(5)} ${s.mode.padEnd(8)} ${s.source.padEnd(8)} ${(s.setting ?? '').padEnd(6)} ${s.short}\n      "${s.snippet}"`);
  L.push(`  total ≥ ${R.participants.total}; slider game ${R.participants.gameEnabled ? 'ON' : 'OFF'}`);
  const without = R.papers.filter((p) => !R.participants.studies.some((s) => s.paperId === p.id));
  if (without.length) L.push(`  no N found (add to participants.overrides in content/2026.json if they had a study):`, ...without.map((p) => `    ${p.id}  ${p.title}`));

  h('Robots');
  for (const r of R.robots) {
    const hr = H.robots.find((x) => x.name === r.name);
    L.push(`  ${r.name}: ${r.paperIds.length} paper mention(s) + ${hr?.appearances.filter((a) => !a.footnote).length ?? 0} appearance(s)`);
    for (const id of r.paperIds) L.push(`      ${title(id)}`);
  }

  h('Citation hall of fame');
  for (const q of R.hall) {
    L.push(`  ${q.kind}${q.fallback ? ' (fallback)' : ''}: ${q.question}`);
    L.push(`    ✔ ${q.answer.title} (${q.answer.year}) — ${q.answer.value} ${q.valueLabel}`);
    for (const d of q.distractors) L.push(`    ✗ ${d.title} (${d.year}) — ${d.value} ${q.valueLabel}`);
  }

  h('Who cited it? (match game)');
  if (!R.citeMatch?.length) L.push('  no pairs; the game uses the hand-written paper ↔ author pairs');
  for (const c of R.citeMatch ?? []) L.push(`  ${(members.find((m) => m.id === c.memberId)?.name ?? c.memberId).padEnd(22)} ← "${c.ref.title}" (${c.ref.by}${c.ref.venue ? ', ' + c.ref.venue : ''}${c.ref.year ? ' ' + c.ref.year : ''})  cited in ${c.timesCited} of their first-authored 2026 paper(s)`);
  L.push('');
  h('Archive');
  L.push(`  years cited: ${R.archive.yearsCited}; median cited-paper age: ${R.archive.medianAge ?? '—'}; most-cited year: ${R.archive.mostCitedYear ?? '—'}`);
  L.push(`  by year: ${R.archive.byYear.map((r) => `${r.year}:${r.citations}`).join(' ')}`);
  L.push(`  countries (top 10): ${top(R.archive.countries).map((c) => `${c.name} ${c.count}`).join(', ') || '—'}`);
  for (const s of top(R.archive.sightings)) L.push(`  sighting [${s.sector}] ${s.org} — "${s.citingTitle}" cites "${s.labPaperTitle}"`);
  for (const s of R.archive.surprising) L.push(`  surprising [${s.field}] "${s.title}" cites "${s.labPaperTitle}"`);

  h('Twin lab');
  if (R.twin) {
    L.push(`  mode: ${R.twin.mode}; window ${R.twin.window.join('–')}${R.twin.widened ? ' (WIDENED)' : ''}`);
    for (const g of top(R.twin.groups)) L.push(`  score ${String(g.score).padStart(3)}  ${g.senior} (${g.institution ?? (typeof H.twinInstitutions?.[g.senior] === 'object' ? `${(H.twinInstitutions[g.senior] as { institution: string }).institution} [override]` : 'institution unknown')}${g.country && !(g.institution ?? '').endsWith(g.country) ? `, ${g.country}` : ''})  they→us ${g.theyCitedUs}, us→them ${g.weCitedThem}, papers ${g.papers}`);
  } else L.push('  (none)');

  h('Standing on shoulders');
  if (R.shoulders) {
    L.push(`  references: ${R.shoulders.refs}; median age ${R.shoulders.medianAge ?? '—'}; foundational ≤ ${R.shoulders.foundationalCutoff}`);
    if (R.shoulders.oldest) L.push(`  oldest: ${R.shoulders.oldest.title} (${R.shoulders.oldest.year})`);
    if (R.shoulders.rarest) L.push(`  rarest find: ${R.shoulders.rarest.title} (${R.shoulders.rarest.year}, ${R.shoulders.rarest.citations} citation(s))`);
  }

  h('Chat layer');
  if (R.chat) L.push(...chatReport(R.chat, name));
  if (R.reach) {
    L.push('', 'REACH');
    for (const y of R.reach.openAccess) L.push(`  open access ${y.year}: ${y.open}/${y.total}`);
    for (const p of R.reach.patents) L.push(`  patent ${p.jurisdiction} ${p.year} "${p.title}" cites "${p.labPaperTitle}"${p.lang && p.lang !== 'en' && !H.patentGloss?.[p.id] ? '  ← needs an English gloss (2026.json patentGloss)' : ''}`);
  }
  else L.push('  no chat data (run `npm run chat`); "In conversation", emoji podium and newsroom fall back.');

  h('Fallbacks triggered');
  L.push(...(R.fallbacks.length ? R.fallbacks.map((f) => `  • ${f}`) : ['  none']));

  if (stats) {
    h('Data coverage');
    L.push(`  2026 lab papers missing an abstract: ${stats.missingAbstracts}/${R.papers.length} (${pct(R.papers.length ? stats.missingAbstracts / R.papers.length : 0)})`);
    L.push(`  peer papers missing an abstract: ${stats.peerMissingAbstracts}/${stats.peerPapers}`);
    L.push(`  citing authors with an affiliation: ${pct(stats.affiliationCoverage)} (missing ${pct(1 - stats.affiliationCoverage)})`);
    if (stats.membersWithoutPapers.length) L.push(`  members with no papers found: ${stats.membersWithoutPapers.join(', ')}`);
  }
  L.push('', 'Review content/research.json, then set "reviewed": true to allow the production build.');
  return L.join('\n');
}

export function chatReport(chat: NonNullable<Research['chat']>, name: (id: string) => string): string[] {
  const L: string[] = [];
  L.push(`  window ${chat.window.join(' → ')}; ${chat.nodes.length} members (Wafa excluded); ${chat.edges.length} pairs`);
  L.push('  strongest pairs: ' + chat.edges.slice(0, 3).map((e) => `${name(e.a)} — ${name(e.b)} ×${e.count}`).join('; '));
  L.push('  edge list:');
  for (const e of chat.edges) L.push(`    ${name(e.a)} — ${name(e.b)}  ×${e.count}`);
  L.push(`  emoji top 10: ${chat.emoji.map((e) => `${e.char ?? `:${e.name}:`} ${e.count}`).join('  ')}`);
  L.push(`  sharers top 5: ${chat.sharers.map((s, i) => `${i + 1}. ${name(s.memberId)} (${s.topic})`).join('  ')}`);
  return L;
}
