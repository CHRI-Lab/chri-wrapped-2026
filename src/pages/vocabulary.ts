import './vocabulary.css';
import { h } from '../lib/dom';
import { flipSheet, teaser, tiles, takeaway, type PageModule } from '../lib/page';
import { hBars } from '../lib/charts';
import type { VocabTerm } from '../types';

const ratio = (r: number) => `${r >= 10 ? Math.round(r) : r.toFixed(1)}×`;

export function vocabSummary(template: string, terms: VocabTerm[]): string {
  const t = terms.slice(0, 3);
  return template
    .replace(/\{t1\}/g, t[0]?.term ?? '').replace(/\{t2\}/g, t[1]?.term ?? '').replace(/\{t3\}/g, t[2]?.term ?? '')
    .replace(/\{r1\}/g, t[0] ? ratio(t[0].ratio).replace('×', '') : '');
}

const page: PageModule = (ctx) => {
  const { H, R } = ctx;
  const terms = R.vocabulary?.terms ?? [];

  if (terms.length < 3) {
    // Fallback: the venue mix of the papers of the year.
    const counts = new Map<string, number>();
    for (const p of H.papersOfYear) counts.set(p.venue, (counts.get(p.venue) ?? 0) + 1);
    const rows = [...counts].map(([label, value]) => ({ label, value, valueLabel: `${value}` }));
    const front = h('div', {},
      h('span', { class: 'eyebrow' }, 'Our 2026 vocabulary'),
      h('h2', { class: 'headline', tabindex: '-1' }, 'Where our ', h('em', {}, 'words'), ' went'),
      h('p', { class: 'dek' }, 'The papers of the year, by venue.'),
      h('div', { class: 'chart-wrap vocab-chart' }, hBars(rows, { title: rows.map((r) => `${r.label}: ${r.value}`).join(', ') })),
      takeaway(`${H.papersOfYear.length} papers of the year across ${counts.size} venues.`));
    return { el: flipSheet(front) };
  }

  const top = terms.slice(0, Math.min(6, Math.max(4, terms.length)));
  const summary = vocabSummary(H.vocabularyTemplates.summary, terms);
  const paperTitle = (id: string) => R.papers.find((p) => p.id === id)?.title ?? id;

  const front = teaser({
    eyebrow: 'Our 2026 vocabulary',
    headline: 'Four words gave our 2026 papers away.',
    definition: `Words we used far more often than ${R.vocabulary!.peerPapers.toLocaleString('en-AU')} peer papers in our field this year: our rate divided by theirs.`,
    button: 'Reveal the words →',
    reveal: () => [
      h('h2', { class: 'headline', tabindex: '-1' }, top.slice(0, 4).map((t, i) => [i ? ' · ' : '', h('em', {}, t.term)]).flat()),
      h('div', { class: 'chart-wrap vocab-chart' }, hBars(top.map((t, i) => ({ label: t.term, value: t.ratio, valueLabel: ratio(t.ratio), highlight: i === 0 })),
        { title: `Over-indexed terms: ${top.map((t) => `${t.term} ${ratio(t.ratio)}`).join(', ')}`, color: 'var(--accent)', highlightColor: 'var(--highlight-on-ink)' })),
      tiles([
        { v: ratio(top[0].ratio), l: `"${top[0].term}" vs peers`, small: true },
        { v: terms.length, l: 'signature terms', count: true },
        { v: R.vocabulary!.peerPapers, l: 'peer papers compared', count: true },
      ]),
      takeaway(summary),
    ],
  });

  const back = h('div', {},
    h('span', { class: 'eyebrow' }, 'Details'),
    h('h2', { class: 'subhead', tabindex: '-1' }, 'The top 15, and where they appear'),
    h('ol', { class: 'vocab-list' }, terms.slice(0, 15).map((t) => h('li', {},
      h('div', { class: 'vl-head' }, h('strong', {}, t.term), h('span', { class: 'mono' }, `${ratio(t.ratio)} · ${t.labPapers} papers`)),
      h('ul', { class: 'vl-papers' }, t.paperIds.map((id) => h('li', {}, paperTitle(id))))))));
  return { el: flipSheet(front, back, { gateDetails: true }) };
};
export default page;
