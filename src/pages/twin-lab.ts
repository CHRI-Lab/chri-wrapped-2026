// Page 12 — Game: Find our twin lab (front) · Standing on shoulders (back).
import './twin-lab.css';
import { h, s, fmt } from '../lib/dom';
import { flipSheet, gameBar, markRevealed, tiles, takeaway, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { twinCandidates, twinPoints, rankGroups, TWIN_POINTS } from '../lib/games/twin';
import type { Research, TwinGroup } from '../types';

const GAME = 'twin';

const where = (g: TwinGroup): string => [g.institution, g.country].filter(Boolean).join(' · ');
const trunc = (t: string, n: number): string => (t.length > n ? t.slice(0, Math.max(1, n - 1)).trimEnd() + '…' : t);
/** Split a label into at most two lines of ~n characters (word-wrapped, second line truncated). */
function twoLines(t: string, n: number): string[] {
  if (t.length <= n) return [t];
  const words = t.split(/\s+/); let a = '';
  while (words.length && (a + ' ' + words[0]).trim().length <= n) a = (a + ' ' + words.shift()).trim();
  if (!a) return [trunc(t, n)];
  return [a, trunc(words.join(' '), n)];
}
function label(x: number, y: number, t: string, n: number, anchor: 'start' | 'end'): SVGTextElement {
  const lines = twoLines(t, n);
  const el = s('text', { x, y: y + 4 - (lines.length - 1) * 7, 'text-anchor': anchor, style: 'font-size:12px' });
  lines.forEach((ln, i) => el.append(s('tspan', { x, dy: i ? 14 : 0 }, ln)));
  el.append(s('title', {}, t));
  return el;
}

/** Hand-rolled Sankey: our 2026 papers (left) → their papers we cited (right). */
function sankey(links: TwinGroup['links'], title: string): SVGSVGElement | null {
  const L = links.filter((l) => l.weight > 0);
  if (!L.length) return null;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 800;
  const W = Math.round(Math.min(760, Math.max(340, vw - 40)));
  const labelW = Math.round(W * 0.34);
  const chars = Math.max(12, Math.floor(labelW / 7.4));
  const left = [...new Set(L.map((l) => l.ours))];
  const right = [...new Set(L.map((l) => l.theirs))];
  const total = L.reduce((a, l) => a + l.weight, 0);
  const gap = 16, unitH = Math.max(14, Math.min(28, 200 / total));
  const colH = (names: string[], side: 'ours' | 'theirs') => names.reduce((a, n) => a + L.filter((l) => l[side] === n).reduce((x, l) => x + l.weight, 0) * unitH, 0) + gap * (names.length - 1);
  const H = Math.max(colH(left, 'ours'), colH(right, 'theirs')) + 8;
  const x0 = labelW + 8, x1 = W - labelW - 8, nodeW = 8;
  const svg = s('svg', { class: 'chart sankey', viewBox: `0 0 ${W} ${H}`, width: W, role: 'img', 'aria-label': title });
  svg.append(s('title', {}, title));
  const place = (names: string[], side: 'ours' | 'theirs') => {
    const pos = new Map<string, { y: number; h: number; off: number }>();
    let y = 4;
    for (const n of names) {
      const hgt = L.filter((l) => l[side] === n).reduce((x, l) => x + l.weight, 0) * unitH;
      pos.set(n, { y, h: hgt, off: 0 }); y += hgt + gap;
    }
    return pos;
  };
  const lp = place(left, 'ours'), rp = place(right, 'theirs');
  for (const l of L) {
    const a = lp.get(l.ours)!, b = rp.get(l.theirs)!;
    const th = l.weight * unitH;
    const ya = a.y + a.off + th / 2, yb = b.y + b.off + th / 2;
    a.off += th; b.off += th;
    const mx = (x0 + nodeW + x1) / 2;
    svg.append(s('path', { d: `M${x0 + nodeW},${ya} C${mx},${ya} ${mx},${yb} ${x1},${yb}`, fill: 'none', stroke: 'var(--accent)', 'stroke-opacity': '0.45', 'stroke-width': Math.max(2, th - 1) },
      s('title', {}, `${l.ours} → ${l.theirs} (${l.weight})`)));
  }
  for (const [n, p] of lp) {
    svg.append(s('rect', { x: x0, y: p.y, width: nodeW, height: Math.max(2, p.h), rx: 2, fill: 'var(--accent-ink)' }));
    svg.append(label(x0 - 6, p.y + p.h / 2, n, chars, 'end'));
  }
  for (const [n, p] of rp) {
    svg.append(s('rect', { x: x1, y: p.y, width: nodeW, height: Math.max(2, p.h), rx: 2, fill: 'var(--green-ink)' }));
    svg.append(label(x1 + nodeW + 6, p.y + p.h / 2, n, chars, 'start'));
  }
  return svg;
}

/** Year histogram split into foundational (≤ cutoff) and recent references. */
function yearBars(rows: { year: number; count: number }[], cutoff: number, title: string): SVGSVGElement {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 800;
  const W = Math.round(Math.min(900, Math.max(320, vw - 40))), H = Math.round(Math.min(260, Math.max(170, W * 0.32))), padL = 8, padB = 26;
  const ys = rows.filter((r) => r.count > 0);
  const min = Math.min(...ys.map((r) => r.year)), max = Math.max(...ys.map((r) => r.year));
  const span = Math.max(1, max - min + 1);
  const peak = Math.max(1, ...ys.map((r) => r.count));
  const bw = (W - padL * 2) / span;
  const svg = s('svg', { class: 'chart years', viewBox: `0 0 ${W} ${H}`, width: W, role: 'img', 'aria-label': title, preserveAspectRatio: 'xMinYMid meet' });
  svg.append(s('title', {}, title));
  for (const r of ys) {
    const x = padL + (r.year - min) * bw;
    const bh = ((H - padB - 8) * r.count) / peak;
    svg.append(s('rect', { x: x + 0.5, y: H - padB - bh, width: Math.max(1, bw - 1), height: bh, rx: 1, fill: r.year <= cutoff ? 'var(--accent-2)' : 'var(--accent)' },
      s('title', {}, `${r.year}: ${r.count}`)));
  }
  svg.append(s('line', { x1: padL, x2: W - padL, y1: H - padB, y2: H - padB, stroke: 'currentColor', 'stroke-opacity': '0.4' }));
  const ticks = [min, cutoff, max].filter((v, i, a) => v >= min && v <= max && a.indexOf(v) === i);
  for (const t of ticks) svg.append(s('text', { x: padL + (t - min + 0.5) * bw, y: H - 8, 'text-anchor': 'middle', style: 'font-size:13px' }, String(t)));
  return svg;
}

function shouldersSide(sh: NonNullable<Research['shoulders']>): HTMLElement {
  const found = sh.byYear.filter((r) => r.year <= sh.foundationalCutoff).reduce((a, r) => a + r.count, 0);
  const recent = sh.byYear.filter((r) => r.year > sh.foundationalCutoff).reduce((a, r) => a + r.count, 0);
  const title = `References cited in our 2026 papers by publication year: ${fmt(found)} foundational (${sh.foundationalCutoff} or earlier) and ${fmt(recent)} recent.`;
  return h('div', { class: 'shoulders' },
    h('span', { class: 'eyebrow' }, 'Standing on shoulders'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'What ', h('em', {}, 'we'), ' read'),
    h('p', { class: 'dek' }, 'Everything our 2026 papers cited, by the year it was published.'),
    tiles([
      { v: sh.refs, l: 'references cited' },
      { v: sh.medianAge != null ? `${sh.medianAge} yrs` : '—', l: 'median reference age' },
      { v: sh.oldest ? String(sh.oldest.year) : '—', l: 'oldest reference' },
    ]),
    sh.byYear.some((r) => r.count > 0) ? h('div', { class: 'chart-wrap' },
      yearBars(sh.byYear, sh.foundationalCutoff, title),
      h('p', { class: 'legend mono' },
        h('span', { class: 'sw found' }), `Foundational (≤ ${sh.foundationalCutoff})`,
        h('span', { class: 'sw recent' }), 'Recent')) : null,
    takeaway(sh.medianAge != null && sh.oldest
      ? `Half of what we cited is ${sh.medianAge} years old or less, and the oldest reference dates from ${sh.oldest.year}.`
      : title),
    h('div', { class: 'find-cards' },
      sh.oldest ? h('div', { class: 'card find' }, h('span', { class: 'tag' }, 'Oldest'),
        h('p', { class: 'find-title' }, sh.oldest.url ? h('a', { href: sh.oldest.url, target: '_blank', rel: 'noopener' }, sh.oldest.title) : sh.oldest.title),
        h('p', { class: 'mono muted' }, String(sh.oldest.year))) : null,
      sh.rarest ? h('div', { class: 'card find' }, h('span', { class: 'tag' }, 'Rarest find'),
        h('p', { class: 'find-title' }, sh.rarest.url ? h('a', { href: sh.rarest.url, target: '_blank', rel: 'noopener' }, sh.rarest.title) : sh.rarest.title),
        h('p', { class: 'mono muted' }, `${sh.rarest.year} · cited ${sh.rarest.citations} time${sh.rarest.citations === 1 ? '' : 's'} in total`)) : null));
}

const page: PageModule = (ctx) => {
  const T = ctx.R.twin;
  const sh = ctx.R.shoulders;
  const groups = T ? rankGroups(T.groups) : [];

  // No twin data at all: lead with the shoulders story, or a quiet closing note.
  if (!T || !groups.length) {
    const front = sh ? shouldersSide(sh) : h('div', { class: 'teaser' },
      h('span', { class: 'eyebrow' }, 'Find our twin lab'),
      h('h2', { class: 'headline' }, 'Our readers are ', h('em', {}, 'everywhere')),
      h('p', { class: 'dek' }, 'The search for our twin lab continues next year.'));
    return { el: flipSheet(front) };
  }

  const fans = T.mode === 'fans';
  const span = T.widened ? ' over the last three years' : ' this year';
  registerGame(GAME, TWIN_POINTS);
  const { candidates, answer } = twinCandidates(groups);
  const root = h('div', { class: 'twin' });
  const bar = gameBar({ label: fans ? 'Game · Our biggest fans' : 'Game · Find our twin lab', max: TWIN_POINTS, onSkip: () => finish(null, true) });
  const feedback = h('p', { class: 'twin-feedback', 'aria-live': 'polite' });
  const btns = candidates.map((g) => {
    const b = h('button', { class: 'twin-cand', type: 'button', 'data-senior': g.senior },
      h('span', { class: 'twin-senior' }, g.senior),
      h('span', { class: 'twin-inst mono' }, g.institution ?? 'Institution not listed'));
    b.addEventListener('click', () => finish(g, false));
    return b;
  });
  const grid = h('div', { class: 'twin-grid', role: 'group', 'aria-label': 'Candidate groups' }, btns);
  const revealSlot = h('div', {});

  function reveal(): HTMLElement {
    const g = answer!;
    const runners = groups.slice(1, 6);
    const sk = sankey(g.links, `Our 2026 papers linked to the papers of ${g.senior}'s group that we cited: ${g.links.map((l) => `${l.ours} to ${l.theirs}`).join('; ')}.`);
    return h('div', { class: 'reveal-enter twin-reveal' },
      h('span', { class: 'eyebrow' }, fans ? 'Our biggest fan' : 'Our twin lab'),
      h('h3', { class: 'subhead twin-name' }, `${g.senior}'s group`),
      where(g) ? h('p', { class: 'mono muted' }, where(g)) : null,
      tiles(fans
        ? [{ v: g.theyCitedUs, l: `they cited us${span}` }, { v: g.papers, l: 'papers involved' }]
        : [{ v: g.theyCitedUs, l: 'they cited us' }, { v: g.weCitedThem, l: 'we cited them' }, { v: g.papers, l: 'papers involved' }]),
      sk ? h('div', { class: 'chart-wrap sankey-wrap', 'data-noswipe': true },
        h('p', { class: 'sankey-cap mono' }, h('span', {}, 'Our papers'), h('span', {}, 'Their papers we cited')), sk) : null,
      takeaway(fans
        ? `${g.senior}'s group cited our work ${g.theyCitedUs} times${span}.`
        : `${g.senior}'s group cited us ${g.theyCitedUs} times and we cited them ${g.weCitedThem} times${span}.`),
      runners.length ? h('div', { class: 'mutual-strip' },
        h('span', { class: 'eyebrow' }, fans ? 'Also reading us' : '⇄ Mutual'),
        h('ul', {}, runners.map((r) => h('li', { class: 'chip-static' },
          h('strong', {}, r.senior), r.institution ? ` · ${r.institution}` : '',
          h('span', { class: 'mono muted' }, fans ? `  ${r.theyCitedUs}` : `  ${r.theyCitedUs} ⇄ ${r.weCitedThem}`))))) : null);
  }

  function finish(picked: TwinGroup | null, skipped: boolean, restore?: number): void {
    const pts = restore ?? (skipped ? 0 : twinPoints(picked, answer));
    if (restore === undefined) setScore(GAME, pts, true);
    btns.forEach((b) => {
      b.disabled = true;
      if (b.dataset.senior === answer!.senior) b.classList.add('is-answer');
      else if (picked && b.dataset.senior === picked.senior) b.classList.add('is-wrong');
    });
    bar.skip.hidden = true;
    bar.status.textContent = `Done · ${pts} / ${TWIN_POINTS} pts`;
    feedback.textContent = restore !== undefined ? '' : skipped ? '' : pts ? `Spot on. +${pts}` : `Not this time: it was ${answer!.senior}'s group.`;
    revealSlot.replaceChildren(reveal());
    markRevealed(root);
  }

  root.append(
    h('span', { class: 'eyebrow' }, 'Game'),
    h('h2', { class: 'headline', tabindex: '-1' }, fans ? h('em', {}, 'Our biggest fans') : ['Find our ', h('em', {}, 'twin lab')]),
    h('p', { class: 'dek' }, fans
      ? `The outside group that cited our work the most${span}. Which one is it?`
      : `Mutual love: the outside group that cites us most while we cite them most back${span}. Which one is it?`),
    bar.el, grid, feedback, revealSlot);

  const prev = getScore(GAME);
  if (prev?.done) finish(null, false, prev.score);

  return { el: flipSheet(root, sh ? shouldersSide(sh) : null, { detailsLabel: 'Standing on shoulders ↻' }) };
};
export default page;
