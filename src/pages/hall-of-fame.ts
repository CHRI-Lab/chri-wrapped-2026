// Page 10 — Citation hall of fame: three "guess before you read" rounds.
import './hall-of-fame.css';
import { h, s, fmt } from '../lib/dom';
import { flipSheet, tiles, takeaway, gameBar, markRevealed, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { hallOptions, scoreHallAnswer, formatHallValue, citationSeries, peakOf, HALL_POINTS_PER_ROUND } from '../lib/games/hall';
import type { HallPaper, HallQuestion } from '../types';

const GAME = 'hall';
const ROUND_TITLE: Record<HallQuestion['kind'], string> = { hit: 'Top of the charts', evergreen: 'Evergreen', deepcut: 'Deep cut', breakout: 'Breakout' };

const page: PageModule = (ctx) => {
  const qs = ctx.R.hall.slice(0, 3);
  const intro = [
    h('span', { class: 'eyebrow' }, ctx.page.title),
    h('h2', { class: 'headline' }, 'Guess ', h('em', {}, 'before you read')),
  ];
  if (!qs.length) {
    return { el: flipSheet(h('div', {}, ...intro, h('p', { class: 'dek' }, 'Our papers keep finding new readers. The hall of fame opens once the citations are counted.'))) };
  }
  const max = qs.length * HALL_POINTS_PER_ROUND;
  registerGame(GAME, max);
  const picks: (string | null | undefined)[] = qs.map(() => undefined);   // undefined = not played, null = skipped
  const rounds = h('div', { class: 'hall-rounds' });
  let score = 0;

  const bar = gameBar({
    label: `Game · ${qs.length} rounds`, max,
    onSkip: () => { qs.forEach((_, i) => { if (picks[i] === undefined) picks[i] = null; }); finishAll(); renderAll(); },
  });
  const summary = h('div', { 'aria-live': 'polite' });

  const finishAll = () => {
    score = qs.reduce((a, q, i) => a + scoreHallAnswer(q, picks[i] ?? null), 0);
    setScore(GAME, score, true);
    bar.status.textContent = `${score} / ${max} pts`;
    bar.skip.hidden = true;
    summary.replaceChildren(takeaway(summaryLine(qs)));
    markRevealed(rounds);
  };

  const renderAll = () => {
    rounds.replaceChildren();
    for (let i = 0; i < qs.length; i++) {
      const played = picks[i] !== undefined;
      rounds.append(roundEl(qs[i], i, picks[i], (id) => {
        picks[i] = id;
        bar.status.textContent = `${qs.reduce((a, q, k) => a + (picks[k] !== undefined ? scoreHallAnswer(q, picks[k] ?? null) : 0), 0)} / ${max} pts`;
        if (picks.every((p) => p !== undefined)) finishAll();
        renderAll();
        const el = rounds.children[i]?.querySelector<HTMLElement>('.hall-answer');
        el?.focus({ preventScroll: false });
      }));
      if (!played) break;   // reveal rounds one at a time
    }
  };

  if (getScore(GAME)?.done) {
    qs.forEach((_, i) => { picks[i] = null; });
    const sc = getScore(GAME)!;
    bar.status.textContent = `${sc.score} / ${max} pts`; bar.skip.hidden = true;
    summary.replaceChildren(takeaway(summaryLine(qs)));
  }
  renderAll();

  const front = h('div', {}, ...intro,
    h('p', { class: 'dek' }, 'Three of our papers with a story in their citation counts. Pick one in each round, then read why.'),
    bar.el, rounds, summary);
  return { el: flipSheet(front) };
};

function summaryLine(qs: HallQuestion[]): string {
  return qs.map((q) => `${ROUND_TITLE[q.kind]}: “${q.answer.title}”`).join(' · ');
}

function roundEl(q: HallQuestion, i: number, pick: string | null | undefined, onPick: (id: string) => void): HTMLElement {
  const opts = hallOptions(q, 11 + i * 7);
  const played = pick !== undefined;
  const list = h('div', { class: 'hall-opts', role: 'group', 'aria-label': `Round ${i + 1} options` }, opts.map((p, k) => {
    const isAns = p.id === q.answer.id;
    const b = h('button', {
      class: 'hall-opt' + (played && isAns ? ' right' : '') + (played && pick === p.id && !isAns ? ' wrong' : ''),
      type: 'button', disabled: played,
      'aria-label': `Option ${String.fromCharCode(65 + k)}: ${p.title}, ${p.venue ?? ''} ${p.year}${played ? (isAns ? ' — correct answer' : pick === p.id ? ' — your pick' : '') : ''}`,
    },
      h('span', { class: 'hall-letter mono' }, played && isAns ? '✓' : played && pick === p.id ? '✗' : String.fromCharCode(65 + k)),
      h('span', { class: 'hall-opt-t' }, p.title),
      h('span', { class: 'hall-opt-m mono' }, [p.venue, p.year].filter(Boolean).join(' · ')));
    if (!played) b.addEventListener('click', () => onPick(p.id));
    return b;
  }));
  const verdict = played ? h('p', { class: 'game-done' }, pick === null ? 'Skipped. Here is the answer.' : pick === q.answer.id ? `Correct: +${HALL_POINTS_PER_ROUND} pts` : 'Not this time.') : null;
  return h('section', { class: 'hall-round', 'aria-label': `Round ${i + 1}: ${ROUND_TITLE[q.kind]}` },
    h('div', { class: 'hall-round-head' }, h('span', { class: 'tag' }, `Round ${i + 1} · ${ROUND_TITLE[q.kind]}`)),
    h('h3', { class: 'subhead' }, q.question),
    list, verdict, played ? answerCard(q) : null);
}

function answerCard(q: HallQuestion): HTMLElement {
  const p = q.answer;
  const series = citationSeries(p);
  const title = p.url ? h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title) : h('span', {}, p.title);
  return h('div', { class: 'hall-answer card reveal-enter', tabindex: '-1' },
    h('h4', { class: 'hall-title' }, title),
    h('p', { class: 'muted hall-meta mono' }, [p.venue, p.year].filter(Boolean).join(' · ')),
    p.coauthors.length ? h('p', { class: 'hall-co' }, p.coauthors.join(', ')) : null,
    tiles([
      { v: formatHallValue(q, p), l: q.valueLabel, small: true },
      { v: p.total, l: 'citations in total' },
      { v: p.c2026, l: 'citations in 2026' },
    ]),
    series.length > 1 ? lineChart(p, series) : null);
}

function lineChart(p: HallPaper, series: { year: number; count: number }[]): SVGSVGElement {
  const W = 400, H = 170, L = 30, Rr = 10, T = 26, B = 24;
  const maxV = Math.max(1, ...series.map((d) => d.count));
  const x = (i: number) => L + (i / Math.max(1, series.length - 1)) * (W - L - Rr);
  const y = (v: number) => T + (1 - v / maxV) * (H - T - B);
  const peak = peakOf(series)!;
  const last = series[series.length - 1];
  const label = `Citations per year for “${p.title}”, ${series[0].year}–${last.year}. Peak ${peak.count} in ${peak.year}; ${last.count} in ${last.year}.`;
  const svg = s('svg', { class: 'chart hall-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
  svg.append(s('title', {}, label));
  for (const v of [0, maxV]) {
    svg.append(s('line', { class: 'grid', x1: L, x2: W - Rr, y1: y(v), y2: y(v) }));
    svg.append(s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, String(v)));
  }
  const d = series.map((pt, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(pt.count).toFixed(1)}`).join('');
  svg.append(s('path', { class: 'area', d: `${d}L${x(series.length - 1)},${y(0)}L${x(0)},${y(0)}Z` }));
  svg.append(s('path', { class: 'line', d }));
  const tickEvery = series.length > 6 ? Math.ceil(series.length / 5) : 1;
  series.forEach((pt, i) => {
    const lastI = series.length - 1;
    if ((i % tickEvery === 0 && lastI - i >= Math.max(2, tickEvery / 2)) || i === lastI) svg.append(s('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, String(pt.year)));
  });
  const mark = (pt: { year: number; count: number }, cls: string, text: string, above = true) => {
    const i = series.indexOf(pt);
    svg.append(s('circle', { class: cls, cx: x(i), cy: y(pt.count), r: 5 }));
    const anchor = i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle';
    svg.append(s('text', { class: `lbl ${cls}`, x: x(i), y: y(pt.count) + (above ? -10 : 18), 'text-anchor': anchor }, text));
  };
  if (peak !== last) mark(peak, 'peak', `peak ${fmt(peak.count)} (${peak.year})`);
  mark(last, 'now', `${last.year}: ${fmt(last.count)}`, peak === last || y(last.count) > T + 14);
  return svg;
}

export default page;
