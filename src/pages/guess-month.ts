import './games.css';
import { h } from '../lib/dom';
import { flipSheet, gameBar, markRevealed, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { monthPoints } from '../lib/games/guess-month';
import { MONTHS, type MonthKey } from '../types';

const ID = 'guess-month';

const page: PageModule = (ctx) => {
  const events = ctx.H.guessMonth;
  const max = events.length * 2;
  registerGame(ID, max);
  let i = 0, total = 0;
  const guesses: (MonthKey | null)[] = events.map(() => null);

  const root = h('div', { class: 'gm' });
  const bar = gameBar({ label: 'Game · Guess the month', max, onSkip: () => finish(true) });
  const progress = h('span', { class: 'mono muted gm-progress' });
  const card = h('div', { class: 'gm-card card', 'aria-live': 'polite' });
  const feedback = h('p', { class: 'gm-feedback', 'aria-live': 'polite' });
  const grid = h('div', { class: 'month-grid', role: 'group', 'aria-label': 'Pick a month', 'data-keys': true });
  const nextBtn = h('button', { class: 'btn', type: 'button', hidden: true }, 'Next event →');
  const buttons = MONTHS.map((m, k) => {
    const b = h('button', { class: 'month-btn', type: 'button', 'data-month': m }, m);
    b.addEventListener('click', () => guess(m));
    b.addEventListener('keydown', (e) => {
      const cols = window.innerWidth >= 700 ? 6 : 4;
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
      if (d) { e.preventDefault(); e.stopPropagation(); buttons[(k + d + 12) % 12].focus(); }
    });
    return b;
  });
  grid.append(...buttons);

  function show(): void {
    progress.textContent = `Event ${i + 1} of ${events.length} · ${total} pts`;
    card.replaceChildren(h('span', { class: 'eyebrow' }, 'When did this happen?'), h('p', { class: 'gm-event' }, events[i].event));
    feedback.textContent = '';
    buttons.forEach((b) => { b.disabled = false; b.className = 'month-btn'; });
    nextBtn.hidden = true;
  }
  function guess(m: MonthKey): void {
    if (guesses[i]) return;
    const ans = events[i].month;
    const pts = monthPoints(m, ans);
    guesses[i] = m; total += pts;
    buttons.forEach((b) => { b.disabled = true; const bm = b.dataset.month; if (bm === ans) b.classList.add('is-answer'); else if (bm === m) b.classList.add('is-wrong'); });
    feedback.textContent = pts === 2 ? `Exactly right: ${ans}. +2` : pts === 1 ? `So close: it was ${ans}. +1` : `It was ${ans}.`;
    progress.textContent = `Event ${i + 1} of ${events.length} · ${total} pts`;
    setScore(ID, total, false);
    if (i === events.length - 1) { nextBtn.textContent = 'See results →'; }
    nextBtn.hidden = false; nextBtn.focus();
  }
  nextBtn.addEventListener('click', () => { if (i < events.length - 1) { i++; show(); buttons[0].focus(); } else finish(false); });

  function summary(score: number, skipped: boolean): HTMLElement {
    return h('div', { class: 'reveal-enter' },
      h('h3', { class: 'subhead' }, skipped ? 'The answers' : `You scored ${score} / ${max}`),
      h('ol', { class: 'gm-summary' }, events.map((e, k) => h('li', {},
        h('span', { class: 'mono gm-ans' }, e.month),
        h('span', {}, e.event),
        guesses[k] ? h('span', { class: 'mono muted' }, ` · you said ${guesses[k]}`) : null))));
  }
  function finish(skipped: boolean): void {
    setScore(ID, total, true);
    bar.skip.hidden = true;
    bar.status.textContent = `Done · ${total} / ${max} pts`;
    play.replaceWith(summary(total, skipped));
    markRevealed(root);
  }

  const play = h('div', {}, progress, card, grid, feedback, h('div', { class: 'btn-row' }, nextBtn));
  root.append(
    h('span', { class: 'eyebrow' }, 'Game'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'Guess ', h('em', {}, 'the month')),
    h('p', { class: 'dek' }, 'One event at a time. 2 points for the exact month, 1 if you are one month off.'),
    bar.el, play);

  const prev = getScore(ID);
  if (prev?.done) { total = prev.score; bar.skip.hidden = true; bar.status.textContent = `Done · ${prev.score} / ${max} pts`; play.replaceWith(summary(prev.score, false)); }
  else show();
  return { el: flipSheet(root) };
};
export default page;
