// Page 11 — Where the lab was read: the archive (front), crossover papers & ledger (back).
import './archive.css';
import { h, s, fmt } from '../lib/dom';
import { flipSheet, teaser, tiles, takeaway, type PageModule, type PageCtx } from '../lib/page';
import { worldTileMap } from '../lib/worldmap';


const page: PageModule = (ctx) => {
  const a = ctx.R.archive;
  const byYear = a.byYear.filter((d) => d.citations > 0).sort((x, y) => x.year - y.year);
  const back = backSide(ctx);
  if (!byYear.length) {
    const front = h('div', {},
      h('span', { class: 'eyebrow' }, ctx.page.title),
      h('h2', { class: 'headline' }, 'Our work, ', h('em', {}, 'out in the world')),
      h('p', { class: 'dek' }, `Our ${ctx.H.papersOfYear.length} papers of the year are just starting to find their readers. Next year’s issue will show where they travelled.`));
    return { el: flipSheet(front, back) };
  }
  // early years of the lab (founding year + 2) vs recent work
  const OLD_CUTOFF = (ctx.H.meta.founded ?? 2021) + 2;
  const total = byYear.reduce((s0, d) => s0 + d.citations, 0);
  const older = byYear.filter((d) => d.year <= OLD_CUTOFF).reduce((s0, d) => s0 + d.citations, 0);
  const oldestYear = byYear[0].year;
  const olderPct = Math.round((older / Math.max(1, total)) * 100);

  const front = h('div', {}, teaser({
    eyebrow: `${ctx.page.title} · The Archive`,
    headline: `How far back did ${ctx.R.year} reach into the CHRI archive?`,
    definition: `Every citation our papers received in ${ctx.R.year}, sorted by the year the cited paper came out.`,
    button: 'Reveal the archive →',
    reveal: () => {
      const countries = a.countries.slice().sort((x, y) => y.count - x.count);
      const mapLabel = countries.length
        ? `Countries of the authors who cited us in ${ctx.R.year}. Most: ${countries.slice(0, 5).map((c) => c.name).join(', ')}.`
        : 'Countries of citing authors: not available.';
      return [
        oldestYear <= (ctx.H.meta.founded ?? oldestYear)
          ? h('h2', { class: 'subhead' }, 'Readers reached all the way back to ', h('em', {}, `our first year, ${oldestYear}`), '.')
          : h('h2', { class: 'subhead' }, 'Readers reached all the way back to ', h('em', {}, String(oldestYear)), '.'),
        tiles([
          { v: a.yearsCited || byYear.length, l: 'years of work cited', count: true },
          { v: a.medianAge !== null ? `${a.medianAge} yrs` : '—', l: 'median cited-paper age' },
          { v: a.mostCitedYear !== null ? String(a.mostCitedYear) : '—', l: 'most-cited publication year' },
        ]),
        h('div', { class: 'arch-grid' }, h('div', {}, h('figure', { class: 'chart-wrap' }, barChart(byYear, ctx.R.year, OLD_CUTOFF),
          h('figcaption', { class: 'arch-legend mono' },
            h('span', { class: 'lg' }, h('span', { class: 'sw old' }), `Early years (${ctx.H.meta.founded}–${OLD_CUTOFF})`), ' ', h('span', { class: 'lg' }, h('span', { class: 'sw new' }), `Recent (${OLD_CUTOFF + 1}–${ctx.R.year})`))),
        takeaway(`${olderPct}% of our ${fmt(total)} citations in ${ctx.R.year} went to work from the lab's first three years (${ctx.H.meta.founded}–${OLD_CUTOFF}).`),
          openAccessLine(ctx)),
        countries.length ? h('div', { class: 'arch-map' },
          h('h3', { class: 'subhead' }, 'Who was reading'),
          h('figure', { class: 'chart-wrap', 'data-noswipe': true }, worldTileMap(countries, { label: mapLabel, home: 'AU' }),
            h('figcaption', { class: 'mono muted arch-map-cap' }, 'Darker tiles: more citing authors. Outlined: home.')),
          h('ol', { class: 'arch-countries' }, countries.slice(0, 8).map((c) => h('li', {}, c.name)))) : null),
      ].filter((x): x is HTMLElement => x !== null);
    },
  }));
  return { el: flipSheet(front, back, { gateDetails: true }) };
};

function barChart(data: { year: number; citations: number }[], year: number, OLD_CUTOFF: number): SVGSVGElement {
  const all: { year: number; citations: number }[] = [];
  for (let y = data[0].year; y <= Math.max(year, data[data.length - 1].year); y++) all.push({ year: y, citations: data.find((d) => d.year === y)?.citations ?? 0 });
  const W = 420, H = 200, L = 30, Rr = 4, T = 12, B = 24;
  const max = Math.max(1, ...all.map((d) => d.citations));
  const bw = (W - L - Rr) / all.length;
  const label = `Bar chart of ${year} citations by publication year of the cited paper, ${all[0].year}–${all[all.length - 1].year}. Highest: ${all.reduce((b, d) => (d.citations > b.citations ? d : b)).year}.`;
  const svg = s('svg', { class: 'chart arch-bars', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
  svg.append(s('title', {}, label));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  for (const v of [0, Math.round(max / 2), max]) {
    svg.append(s('line', { class: 'grid', x1: L, x2: W - Rr, y1: y(v), y2: y(v) }));
    svg.append(s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, String(v)));
  }
  const every = all.length > 16 ? 5 : all.length > 10 ? 3 : all.length > 6 ? 2 : 1;
  all.forEach((d, i) => {
    const x = L + i * bw;
    const r = s('rect', { class: d.year <= OLD_CUTOFF ? 'old' : 'new', x: x + bw * 0.12, y: y(d.citations), width: bw * 0.76, height: Math.max(0, y(0) - y(d.citations)), rx: 2 });
    r.append(s('title', {}, `${d.year}: ${d.citations} citations`));
    svg.append(r);
    if ((all.length - 1 - i) % every === 0) svg.append(s('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }, String(d.year)));
  });
  return svg;
}

function backSide(ctx: PageCtx): HTMLElement {
  const a = ctx.R.archive;
  const head = [h('span', { class: 'eyebrow' }, 'Crossover papers & ledger')];
  if (a.sightings.length >= 2) {
    const byPaper = new Map<string, { title: string; sectors: Set<string>; orgs: Set<string> }>();
    for (const sg of a.sightings) {
      const e = byPaper.get(sg.labPaperId) ?? { title: sg.labPaperTitle, sectors: new Set(), orgs: new Set() };
      e.sectors.add(sg.sector); e.orgs.add(sg.org); byPaper.set(sg.labPaperId, e);
    }
    const sectors = [...new Set(a.sightings.map((x) => x.sector))];
    return h('div', {}, ...head,
      h('h2', { class: 'headline' }, 'Read ', h('em', {}, 'beyond campus')),
      h('p', { class: 'dek' }, 'Our papers cited by organisations outside universities.'),
      h('h3', { class: 'fig-title mono' }, 'Fig 1 · Crossover papers'),
      h('div', { class: 'cross-list' }, [...byPaper.values()].map((p) => h('div', { class: 'card cross' },
        h('div', { class: 'cross-t' }, p.title),
        h('div', { class: 'cross-tags' }, [...p.sectors].map((sec) => h('span', { class: 'tag' }, sec))),
        h('div', { class: 'muted cross-o' }, [...p.orgs].join(' · '))))),
      h('h3', { class: 'fig-title mono' }, 'Fig 2 · The ledger'),
      h('div', { class: 'ledger-wrap', 'data-noswipe': true, tabindex: '0', role: 'region', 'aria-label': 'Ledger of organisations, scrollable' },
        h('table', { class: 'ledger' },
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Organisation'), h('th', { scope: 'col' }, 'Sector'), h('th', { scope: 'col' }, 'Citing paper'), h('th', { scope: 'col' }, 'City'))),
          h('tbody', {}, a.sightings.map((sg) => h('tr', {},
            h('td', {}, sg.org), h('td', {}, sg.sector), h('td', {}, sg.citingTitle), h('td', {}, [sg.city, sg.country].filter(Boolean).join(', ') || '—')))))),
      takeaway(`${a.sightings.length} sightings across ${sectors.length} sector${sectors.length === 1 ? '' : 's'}: ${sectors.join(', ')}.`),
      patentBlock(ctx, 'Fig 3'));
  }
  if (a.surprising.length) {
    const list = a.surprising.slice(0, 3);
    return h('div', {}, ...head,
      h('h2', { class: 'headline' }, 'Surprising ', h('em', {}, 'fields')),
      h('p', { class: 'dek' }, 'Papers from well outside HRI, HCI and robotics that cited us this year.'),
      h('div', { class: 'cross-list' }, list.map((x) => h('div', { class: 'card cross' },
        h('span', { class: 'tag' }, x.field),
        h('div', { class: 'cross-t' }, x.title),
        h('div', { class: 'muted cross-o' }, `cited “${x.labPaperTitle}”`)))),
      takeaway(`Our work turned up in ${list.map((x) => x.field).join(', ')}.`),
      patentBlock(ctx, 'Fig 2'));
  }
  return h('div', {}, ...head,
    h('h2', { class: 'headline' }, 'Read ', h('em', {}, 'by our peers')),
    h('p', { class: 'dek' }, `In ${ctx.R.year}, our citations came from the research community we work in. Crossover sightings next year?`),
    patentBlock(ctx, 'Fig 1'));
}

const pct = (o: number, t: number) => Math.round((o / Math.max(1, t)) * 100);

/** "80% of our 2026 papers are free to read, up from 55% across 2021–2025." Null when there is too little to say. */
export function openAccessLine(ctx: PageCtx): HTMLElement | null {
  const oa = ctx.R.reach?.openAccess ?? [];
  const now = oa.find((d) => d.year === ctx.R.year);
  if (!now || now.total < 3) return null;
  const before = oa.filter((d) => d.year < ctx.R.year);
  const bOpen = before.reduce((s0, d) => s0 + d.open, 0), bTotal = before.reduce((s0, d) => s0 + d.total, 0);
  const head = `of our ${ctx.R.year} papers are free for anyone to read`;
  const tail = bTotal >= 5 && pct(now.open, now.total) > pct(bOpen, bTotal)
    ? `, up from ${pct(bOpen, bTotal)}% across ${before[0].year}–${before[before.length - 1].year}.` : '.';
  return h('p', { class: 'arch-oa' }, h('span', { class: 'arch-oa-n' }, `${pct(now.open, now.total)}%`), h('span', {}, head + tail));
}

const PATENT_OFFICES: Record<string, string> = { EP: 'European', WO: 'International (PCT)' };
function officeName(code: string): string {
  if (PATENT_OFFICES[code]) return PATENT_OFFICES[code];
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code; } catch { return code; }
}

/** Lab papers cited in patents. Null when there are none. */
export function patentBlock(ctx: PageCtx, fig: string): HTMLElement | null {
  const ps = ctx.R.reach?.patents ?? [];
  if (!ps.length) return null;
  return h('div', { class: 'arch-patents' },
    h('h3', { class: 'fig-title mono' }, `${fig} · ${ps.length === 1 ? 'In a patent' : `In ${ps.length} patents`}`),
    h('div', { class: 'cross-list' }, ps.map((p) => {
      const gloss = ctx.H.patentGloss?.[p.id];
      return h('div', { class: 'card cross patent' },
        h('span', { class: 'tag' }, `Patent · ${officeName(p.jurisdiction)} · ${p.year}`),
        h('div', { class: 'cross-t' }, gloss ?? p.title),
        gloss && p.lang && p.lang !== 'en' ? h('div', { class: 'muted cross-orig', lang: p.lang }, p.title) : null,
        h('div', { class: 'muted cross-o' }, `cites “${p.labPaperTitle}” (${p.labPaperYear})`));
    })));
}

export default page;
