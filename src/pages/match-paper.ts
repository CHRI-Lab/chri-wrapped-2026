import './games.css';
import './match-paper.css';
import { h, shuffle } from '../lib/dom';
import { flipSheet, gameBar, markRevealed, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { matchPoints, MATCH_POINTS_PER_PAIR } from '../lib/games/match';

const ID = 'match-paper';

const page: PageModule = (ctx) => {
  // "Who cited it?" from data when there are enough pairs, else the hand-written paper ↔ first-author game.
  const cm = ctx.R.citeMatch ?? [];
  const fromData = cm.length >= 3;
  const pairs: { label: string; sub?: string; author: string; note?: string }[] = fromData
    ? cm.map((c) => ({
        label: `“${c.ref.title}”`,
        sub: [c.ref.by, c.ref.venue, c.ref.year].filter(Boolean).join(' · '),
        author: ctx.shortName(c.memberId),
        note: c.timesCited > 1 ? `cited in ${c.timesCited} of their papers` : `cited in “${c.citedIn[0]}”`,
      }))
    : ctx.H.matchPaper.pairs;
  const max = pairs.length * MATCH_POINTS_PER_PAIR;
  registerGame(ID, max);
  const answers = pairs.map((p) => p.author);
  const authors = shuffle([...new Set(answers)], 11);
  const chosen: (string | null)[] = pairs.map(() => null);
  let selected: number | null = null;
  let locked = false;

  const live = h('p', { class: 'mp-live', 'aria-live': 'polite' }, fromData ? 'Pick a reference, then a person. Or drag a person onto a reference.' : 'Pick a title, then its first author. Or drag an author onto a title.');
  const bar = gameBar({ label: fromData ? 'Game · Who cited it?' : 'Game · Match the paper', max, onSkip: () => check(true) });
  const checkBtn = h('button', { class: 'btn accent', type: 'button', disabled: true }, 'Check pairs');
  checkBtn.addEventListener('click', () => check(false));

  const titleEls = pairs.map((p, i) => {
    const slot = h('span', { class: 'mp-slot mono' }, '—');
    const b = h('button', { class: 'mp-title', type: 'button', 'data-i': i, 'aria-pressed': 'false' }, h('span', { class: 'mp-t' }, p.label), p.sub ? h('span', { class: 'mp-sub mono' }, p.sub) : null, slot);
    b.addEventListener('click', () => { if (locked) return; selected = selected === i ? null : i; paint(); live.textContent = selected === null ? 'Selection cleared.' : `Selected: ${p.label}. Now pick an author.`; });
    return { b, slot };
  });
  const authorEls = authors.map((a) => {
    const b = h('button', { class: 'mp-author', type: 'button', 'data-author': a }, a);
    b.addEventListener('click', () => { if (locked) return; if (selected === null) { live.textContent = 'Pick a title first.'; return; } assign(selected, a); });
    b.addEventListener('pointerdown', (e) => startDrag(e, a, b));
    return b;
  });

  function assign(i: number, a: string): void {
    const prev = chosen.indexOf(a); if (prev >= 0) chosen[prev] = null;
    chosen[i] = a; selected = null; paint();
    live.textContent = `Paired ${pairs[i].label} with ${a}.`;
    const next = chosen.findIndex((c) => c === null);
    if (next >= 0) titleEls[next].b.focus();
  }
  function paint(): void {
    titleEls.forEach(({ b, slot }, i) => {
      b.setAttribute('aria-pressed', String(selected === i));
      slot.textContent = chosen[i] ?? '—';
      b.classList.toggle('paired', !!chosen[i]);
    });
    authorEls.forEach((b) => b.classList.toggle('used', chosen.includes(b.dataset.author!)));
    checkBtn.disabled = locked || chosen.some((c) => c === null);
  }

  // drag (pointer events)
  let ghost: HTMLElement | null = null;
  function startDrag(e: PointerEvent, a: string, src: HTMLElement): void {
    if (locked || e.button !== 0) return;
    const sx = e.clientX, sy = e.clientY;
    let dragging = false;
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
        dragging = true; ghost = h('div', { class: 'mp-ghost mono' }, a); document.body.append(ghost); src.classList.add('dragging');
      }
      if (ghost) { ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`; }
      const over = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.mp-title');
      titleEls.forEach(({ b }) => b.classList.toggle('drop', b === over));
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      src.classList.remove('dragging'); ghost?.remove(); ghost = null;
      titleEls.forEach(({ b }) => b.classList.remove('drop'));
      if (!dragging) return;
      const over = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest('.mp-title') as HTMLElement | null;
      if (over) assign(Number(over.dataset.i), a);
      src.addEventListener('click', (c) => c.stopImmediatePropagation(), { once: true, capture: true });
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }

  function check(skipped: boolean): void {
    if (locked) return;
    locked = true;
    const pts = skipped ? 0 : matchPoints(chosen, answers);
    setScore(ID, pts, true);
    showResult(pts, skipped);
  }
  function showResult(pts: number, skipped: boolean): void {
    locked = true;
    titleEls.forEach(({ b, slot }, i) => {
      b.disabled = true;
      const ok = chosen[i] === answers[i];
      b.classList.add(skipped || !chosen[i] ? 'answer' : ok ? 'right' : 'wrong');
      slot.textContent = (ok || skipped || !chosen[i] ? answers[i] : `${chosen[i]} → ${answers[i]}`) + (pairs[i].note ? ` · ${pairs[i].note}` : '');
    });
    authorEls.forEach((b) => (b.disabled = true));
    checkBtn.hidden = true; bar.skip.hidden = true;
    bar.status.textContent = `Done · ${pts} / ${max} pts`;
    live.textContent = skipped ? (fromData ? 'Here is who cited what.' : 'Here are the first authors.') : `${pts / MATCH_POINTS_PER_PAIR} of ${pairs.length} pairs right: ${pts} points.`;
    markRevealed(root);
  }

  const board = h('div', { class: 'mp-board', 'data-noswipe': true },
    h('div', { class: 'mp-col' }, h('h3', { class: 'mono mp-h' }, fromData ? 'References' : 'Titles'), ...titleEls.map((t) => t.b)),
    h('div', { class: 'mp-col mp-authors' }, h('h3', { class: 'mono mp-h' }, fromData ? 'Who cited it' : 'First authors'), ...authorEls));
  const root = h('div', {},
    h('span', { class: 'eyebrow' }, 'Game'),
    fromData
      ? h('h2', { class: 'headline', tabindex: '-1' }, 'Who ', h('em', {}, 'cited it?'))
      : h('h2', { class: 'headline', tabindex: '-1' }, 'Match ', h('em', {}, 'the paper')),
    h('p', { class: 'dek' }, fromData
      ? `Each of us leaned on one reference more than any other in the ${ctx.R.year} papers we led. Match each reference to the person who cited it. Two points per correct pair.`
      : 'Five papers of the year, five first authors. Two points per correct pair.'),
    bar.el, board, live, h('div', { class: 'btn-row' }, checkBtn));
  paint();
  const prev = getScore(ID);
  if (prev?.done) showResult(prev.score, true);
  return { el: flipSheet(root) };
};
export default page;
