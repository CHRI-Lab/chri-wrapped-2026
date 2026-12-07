import './cover.css';
import { h, s, fmt } from '../lib/dom';
import { flipSheet, countUp, type PageModule } from '../lib/page';

export function robotMotif(): SVGSVGElement {
  const svg = s('svg', { class: 'robot-motif', viewBox: '0 0 120 140', 'aria-hidden': 'true' });
  svg.append(
    s('line', { x1: 60, y1: 8, x2: 60, y2: 24, stroke: 'currentColor', 'stroke-width': 3 }),
    s('circle', { cx: 60, cy: 8, r: 5, fill: 'var(--highlight)' }),
    s('rect', { x: 22, y: 24, width: 76, height: 56, rx: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }),
    s('circle', { cx: 45, cy: 50, r: 7, fill: 'var(--accent)' }),
    s('circle', { cx: 75, cy: 50, r: 7, fill: 'var(--accent)' }),
    s('path', { d: 'M46 66 Q60 74 74 66', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }),
    s('rect', { x: 34, y: 86, width: 52, height: 40, rx: 8, fill: 'var(--accent-2)', opacity: 0.55 }),
    s('path', { d: 'M34 96 L12 116 M86 96 L108 116', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }),
  );
  return svg;
}

const page: PageModule = (ctx) => {
  const { H, R } = ctx;
  const generated = R.twin?.mode === 'mutual' && R.twin.groups.length ? H.cover.generatedCoverLine.template : H.cover.generatedCoverLine.fallback;
  const lines = [...H.cover.coverLines, generated];
  const [lab, issue] = [H.meta.title.replace(/\s*Wrapped\s*$/i, ''), H.meta.issue];

  // honours: every Best Paper and Honourable Mention on the trophy shelf, best papers first
  const AWARD = /(best paper|honourable mention)/i;
  const honours = H.trophies.filter((t) => AWARD.test(t.title)).map((t) => {
    const award = t.title.match(AWARD)![1];
    const venue = t.title.replace(AWARD, '').replace(/\(([^)]*)\)/, '').replace(/\s+/g, ' ').trim();
    const note = t.title.match(/\(([^)]*)\)/)?.[1];
    return { best: /best/i.test(award), award: award.replace(/\b\w/g, (c) => c.toUpperCase()), venue, note };
  }).sort((a, b) => Number(b.best) - Number(a.best));
  const nBest = honours.filter((x) => x.best).length, nHm = honours.length - nBest;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const honoursEl = honours.length ? h('section', { class: 'cover-honours', 'aria-label': 'Honours this year' },
    h('p', { class: 'ch-head' }, [nBest ? plural(nBest, 'Best Paper') : '', nHm ? plural(nHm, 'Honourable Mention') : ''].filter(Boolean).join(' · ')),
    h('ul', { class: 'ch-list' }, honours.map((x) => h('li', { class: `ch-badge${x.best ? ' best' : ''}` },
      h('span', { class: 'ch-icon', 'aria-hidden': 'true' }, x.best ? '🏆' : '🏅'),
      h('span', { class: 'ch-venue' }, x.venue),
      h('span', { class: 'ch-award' }, x.award + (x.note ? ` · ${x.note}` : '')))))) : null;

  const front = h('div', { class: 'cover' },
    h('div', { class: 'cover-top' },
      h('img', { class: 'cover-logo', src: `${import.meta.env.BASE_URL}chri-logo.png`, alt: 'CHRI Lab logo' }),
      h('span', { class: 'mono cover-issue' }, `Vol. ${H.meta.year} · Wrapped`)),
    h('h1', { class: 'cover-title', tabindex: '-1' }, h('span', {}, `${lab} — `), h('em', {}, issue)),
    h('p', { class: 'cover-tag' }, H.meta.tagline),
    h('p', { class: 'slop-pill slop-pill-shimmer party-countdown' },
      h('span', { class: 'slop-dot slop-dot-amber' }), '✨ ',
      h('span', { class: 'yr' }, String(H.meta.year)), h('span', { class: 'arrow' }, ' → '), h('span', { class: 'yr' }, String(H.meta.year + 1)),
      ' · see the year out with us'),
    honoursEl,
    h('div', { class: 'cover-body' },
      h('ul', { class: 'cover-lines' }, lines.map((l, i) => h('li', {}, h('span', { class: 'mono n' }, String(i + 1).padStart(2, '0')), h('span', {}, l)))),
      robotMotif()),
  );

  const t = R.totals;
  const rTiles = [
    { v: t.papers, l: `${H.meta.year} papers` },
    { v: t.citations, l: `citations in ${H.meta.year}` },
    { v: t.stamps, l: 'venue stamps' },
    { v: t.participants, l: 'participants met (at least)' },
  ].filter((x) => x.v > 0);
  const all = [...H.numbers.map((n) => ({ v: n.value, l: n.label })), ...rTiles];
  const back = h('div', { class: 'numbers' },
    h('span', { class: 'eyebrow' }, 'The year in numbers'),
    h('h2', { class: 'headline', tabindex: '-1' }, `${H.meta.year}, `, h('em', {}, 'counted')),
    h('div', { class: 'tiles numbers-grid' }, all.map((n) =>
      h('div', { class: 'tile' }, h('div', { class: 'v', 'data-countup': n.v }, fmt(n.v)), h('div', { class: 'l' }, n.l)))),
  );

  const sheet = flipSheet(front, back, { detailsLabel: 'The year in numbers ↻' });
  sheet.querySelector('[data-flip="details"]')!.addEventListener('click', () => back.querySelectorAll<HTMLElement>('[data-countup]').forEach(countUp));
  return { el: sheet };
};
export default page;
