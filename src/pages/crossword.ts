// Page 14 — Game: The Sunday Mini (5×5 crossword). Answer key on the back.
import './crossword.css';
import { h } from '../lib/dom';
import { flipSheet, gameBar, markRevealed, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import type { Crossword, CrosswordEntry, Handwritten } from '../types';

const GAME = 'crossword';
const MAX = 5;
const N = 5;

interface Ent extends CrosswordEntry { cells: number[] }

const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Points: 5 if solved with no reveals, minus 1 per revealed square, at least 1 when solved. */
export function crosswordPoints(solved: boolean, reveals: number, skipped: boolean): number {
  if (skipped || !solved) return 0;
  return Math.max(1, MAX - reveals);
}

function withCells(cw: Crossword): Ent[] {
  return cw.entries.map((e) => ({
    ...e,
    cells: Array.from({ length: e.answer.length }, (_, k) => (e.dir === 'across' ? e.row * N + e.col + k : (e.row + k) * N + e.col)),
  }));
}

function answerKey(cw: Crossword, H: Handwritten): HTMLElement {
  const nums = new Map(cw.entries.map((e) => [e.row * N + e.col, e.num]));
  const grid = h('div', { class: 'xw-grid xw-key', role: 'img', 'aria-label': `Answer key: ${cw.entries.map((e) => `${e.num} ${e.dir} ${e.answer}`).join(', ')}` });
  for (let i = 0; i < N * N; i++) {
    const ch = cw.grid[Math.floor(i / N)][i % N];
    grid.append(ch === '#' ? h('div', { class: 'xw-cell black' }) : h('div', { class: 'xw-cell' }, nums.has(i) ? h('span', { class: 'xw-num' }, String(nums.get(i))) : null, h('span', { class: 'xw-letter' }, ch)));
  }
  const list = (dir: 'across' | 'down') => h('div', {}, h('h3', { class: 'xw-h' }, dir === 'across' ? 'Across' : 'Down'),
    h('ol', { class: 'xw-clues static' }, cw.entries.filter((e) => e.dir === dir).map((e) =>
      h('li', {}, h('span', { class: 'xw-n mono' }, String(e.num)), h('span', {}, h('strong', { class: 'mono' }, e.answer), ' · ', e.clue, e.starred ? h('span', { class: 'star', 'aria-label': 'from this year\'s data' }, ' ★') : null)))));
  return h('div', {},
    h('span', { class: 'eyebrow' }, 'The Sunday Mini · Answer key'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'The ', h('em', {}, 'answers')),
    h('div', { class: 'cols xw-layout' }, h('div', {}, grid), h('div', { class: 'xw-cluecols' }, list('across'), list('down'))),
    h('p', { class: 'muted mono xw-note' }, `★ ${H.crossword.theme}`));
}

const page: PageModule = (ctx) => {
  const { H, R } = ctx;
  registerGame(GAME, MAX);
  const root = h('div', { class: 'xw' });
  const backSlot = h('div', {});
  let api: { onEnter: () => void; onLeave: () => void } = { onEnter() {}, onLeave() {} };

  function build(cw: Crossword): void {
    const ents = withCells(cw);
    const sol = cw.grid.join('');
    const nums = new Map(cw.entries.map((e) => [e.row * N + e.col, e.num]));
    const inputs: (HTMLInputElement | null)[] = [];
    const revealed = new Set<number>();
    let dir: 'across' | 'down' = 'across';
    let cur = sol.split('').findIndex((c) => c !== '#');
    let seconds = 0, timer: number | null = null, started = false, done = false, reveals = 0;

    const timeEl = h('span', { class: 'xw-time mono', 'aria-label': 'Timer' }, '0:00');
    const bar = gameBar({ label: 'Game · The Sunday Mini', max: MAX, onSkip: () => finish(true) });
    const clueBar = h('p', { class: 'xw-current', 'aria-live': 'polite' });
    const status = h('p', { class: 'xw-status mono', 'aria-live': 'polite' });
    const gridEl = h('div', { class: 'xw-grid', role: 'grid', 'aria-label': 'Crossword grid', 'data-keys': true, 'data-noswipe': true });
    const clueItems = new Map<Ent, HTMLElement>();

    const entFor = (cell: number, d: 'across' | 'down') => ents.find((e) => e.dir === d && e.cells.includes(cell));
    const tick = () => { seconds++; timeEl.textContent = mmss(seconds); };
    const startTimer = () => { if (!timer && started && !done) timer = window.setInterval(tick, 1000); };
    const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };

    for (let i = 0; i < N * N; i++) {
      if (sol[i] === '#') { gridEl.append(h('div', { class: 'xw-cell black', 'aria-hidden': 'true' })); inputs.push(null); continue; }
      const a = entFor(i, 'across'), d = entFor(i, 'down');
      const label = `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}${a ? `, ${a.num} across` : ''}${d ? `, ${d.num} down` : ''}`;
      const inp = h('input', { class: 'xw-input', type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '1', 'aria-label': label, 'data-cell': i });
      const cell = h('div', { class: 'xw-cell', role: 'gridcell' }, nums.has(i) ? h('span', { class: 'xw-num', 'aria-hidden': 'true' }, String(nums.get(i))) : null, inp);
      gridEl.append(cell);
      inputs.push(inp);
      inp.addEventListener('focus', () => { cur = i; if (!entFor(i, dir)) dir = dir === 'across' ? 'down' : 'across'; paint(); });
      inp.addEventListener('mousedown', (e) => { if (document.activeElement === inp) { e.preventDefault(); toggle(); } });
      inp.addEventListener('keydown', (e) => onKey(e, i));
      inp.addEventListener('input', () => {
        const v = inp.value.toUpperCase().replace(/[^A-Z]/g, '');
        inp.value = v.slice(-1);
        if (inp.value) { begin(); inp.classList.remove('wrong'); step(1); afterChange(); }
      });
    }

    function begin(): void { if (!started) { started = true; startTimer(); } }
    function toggle(): void { const o = dir === 'across' ? 'down' : 'across'; if (entFor(cur, o)) { dir = o; paint(); } }
    function focusCell(i: number): void { inputs[i]?.focus({ preventScroll: true }); }
    function step(delta: 1 | -1): void {
      const e = entFor(cur, dir); if (!e) return;
      const k = e.cells.indexOf(cur) + delta;
      if (k >= 0 && k < e.cells.length) focusCell(e.cells[k]);
    }
    function move(dr: number, dc: number): void {
      let r = Math.floor(cur / N) + dr, c = (cur % N) + dc;
      while (r >= 0 && r < N && c >= 0 && c < N) { const i = r * N + c; if (inputs[i]) { focusCell(i); return; } r += dr; c += dc; }
    }
    function nextEntry(back: boolean): void {
      const e = entFor(cur, dir); const k = e ? ents.indexOf(e) : -1;
      const n = ents[(k + (back ? -1 : 1) + ents.length) % ents.length];
      dir = n.dir; focusCell(n.cells.find((c) => !inputs[c]!.value) ?? n.cells[0]);
    }
    function onKey(e: KeyboardEvent, i: number): void {
      if (done && !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key)) return;
      const inp = inputs[i]!;
      const arrows: Record<string, [number, number, 'across' | 'down']> = { ArrowLeft: [0, -1, 'across'], ArrowRight: [0, 1, 'across'], ArrowUp: [-1, 0, 'down'], ArrowDown: [1, 0, 'down'] };
      if (arrows[e.key]) {
        e.preventDefault(); e.stopPropagation();
        const [dr, dc, d] = arrows[e.key];
        if (dir !== d && entFor(cur, d)) { dir = d; paint(); } else move(dr, dc);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        if (revealed.has(i)) { step(-1); return; }
        if (inp.value) { inp.value = ''; afterChange(); } else { step(-1); const j = cur; if (inputs[j] && !revealed.has(j)) { inputs[j]!.value = ''; afterChange(); } }
      } else if (e.key === 'Delete') { e.preventDefault(); if (!revealed.has(i)) { inp.value = ''; afterChange(); } }
      else if (e.key === ' ' ) { e.preventDefault(); toggle(); }
      else if (e.key === 'Tab') { e.preventDefault(); nextEntry(e.shiftKey); }
      else if (e.key === 'Enter') { e.preventDefault(); nextEntry(false); }
      else if (/^[a-zA-Z]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (revealed.has(i)) { step(1); return; }
        inp.value = e.key.toUpperCase(); inp.classList.remove('wrong'); begin(); step(1); afterChange();
      }
    }
    function paint(): void {
      const e = entFor(cur, dir);
      inputs.forEach((inp, k) => {
        if (!inp) return;
        const cell = inp.parentElement!;
        cell.classList.toggle('in-word', !!e && e.cells.includes(k));
        cell.classList.toggle('active', k === cur);
      });
      clueItems.forEach((li, en) => li.classList.toggle('current', en === e));
      clueBar.replaceChildren(e ? h('span', {}, h('strong', { class: 'mono' }, `${e.num}${e.dir === 'across' ? 'A' : 'D'}`), ' ', e.clue, e.starred ? ' ★' : '') : '');
    }
    function afterChange(): void {
      if (done) return;
      const full = inputs.every((inp, i) => !inp || inp.value === sol[i]);
      if (full) finish(false);
    }
    function finish(skipped: boolean, restore?: number): void {
      if (done) return;
      done = true; stopTimer();
      inputs.forEach((inp, i) => { if (inp) { inp.value = sol[i]; inp.readOnly = true; inp.classList.remove('wrong'); } });
      const pts = restore ?? crosswordPoints(true, reveals, skipped);
      if (restore === undefined) setScore(GAME, pts, true);
      bar.skip.hidden = true;
      [checkBtn, revealBtn, clearBtn].forEach((b) => { b.disabled = true; });
      bar.status.textContent = `Done · ${pts} / ${MAX} pts`;
      status.textContent = restore !== undefined ? 'Solved.' : skipped ? 'Here is the finished grid. The answer key is on the back.' : `Solved in ${mmss(seconds)}${reveals ? ` with ${reveals} revealed square${reveals === 1 ? '' : 's'}` : ', no help needed'}. +${pts}`;
      gridEl.classList.add('solved');
      markRevealed(root);
    }

    const checkBtn = h('button', { class: 'btn ghost small', type: 'button' }, 'Check');
    const revealBtn = h('button', { class: 'btn ghost small', type: 'button' }, 'Reveal square');
    const clearBtn = h('button', { class: 'btn ghost small', type: 'button' }, 'Clear');
    checkBtn.addEventListener('click', () => {
      let wrong = 0;
      inputs.forEach((inp, i) => { if (inp && inp.value) { const bad = inp.value !== sol[i]; inp.classList.toggle('wrong', bad); if (bad) wrong++; } });
      status.textContent = wrong ? `${wrong} square${wrong === 1 ? '' : 's'} to fix.` : 'Everything so far is right.';
    });
    revealBtn.addEventListener('click', () => {
      const inp = inputs[cur]; if (!inp || revealed.has(cur)) return;
      begin();
      if (inp.value !== sol[cur]) { reveals++; }
      inp.value = sol[cur]; inp.readOnly = true; revealed.add(cur); inp.parentElement!.classList.add('revealed'); inp.classList.remove('wrong');
      status.textContent = `${reveals} square${reveals === 1 ? '' : 's'} revealed.`;
      afterChange(); if (!done) focusCell(cur);
    });
    clearBtn.addEventListener('click', () => {
      inputs.forEach((inp, i) => { if (inp && !revealed.has(i)) { inp.value = ''; inp.classList.remove('wrong'); } });
      status.textContent = 'Cleared.'; focusCell(cur);
    });

    const clueList = (d: 'across' | 'down') => h('div', {}, h('h3', { class: 'xw-h' }, d === 'across' ? 'Across' : 'Down'),
      h('ol', { class: 'xw-clues' }, ents.filter((e) => e.dir === d).map((e) => {
        const li = h('li', {}, h('button', { type: 'button', class: 'xw-clue' },
          h('span', { class: 'xw-n mono' }, String(e.num)), h('span', {}, e.clue, e.starred ? h('span', { class: 'star', title: 'From this year\'s data' }, ' ★') : null)));
        li.querySelector('button')!.addEventListener('click', () => { dir = e.dir; focusCell(e.cells.find((c) => !inputs[c]!.value) ?? e.cells[0]); });
        clueItems.set(e, li);
        return li;
      })));

    root.replaceChildren(
      h('span', { class: 'eyebrow' }, 'Game'),
      h('h2', { class: 'headline', tabindex: '-1' }, 'The ', h('em', {}, 'Sunday Mini')),
      bar.el,
      h('div', { class: 'cols xw-layout' },
        h('div', { class: 'xw-left' },
          h('div', { class: 'xw-toolbar' }, timeEl, h('span', { class: 'spacer' }), checkBtn, revealBtn, clearBtn),
          clueBar, gridEl, status,
          h('aside', { class: 'xw-theme card' }, h('span', { class: 'eyebrow' }, 'This edition'), h('p', {}, H.crossword.theme),
            cw.entries.some((e) => e.starred) ? h('p', { class: 'mono muted xw-star-note' }, '★ Clue drawn from this year\'s numbers') : null)),
        h('div', { class: 'xw-cluecols' }, clueList('across'), clueList('down'))),
      h('p', { class: 'muted mono xw-help' }, 'Type to fill · arrows move · space or click switches direction · Tab jumps to the next clue'));
    backSlot.replaceChildren(answerKey(cw, H));
    paint();
    api = {
      onEnter: () => startTimer(),
      onLeave: () => stopTimer(),
    };
    const prev = getScore(GAME);
    if (prev?.done) finish(false, prev.score);
  }

  if (R.crossword) build(R.crossword);
  else {
    // Fallback: generate from the answer bank in the browser (never an empty page).
    root.append(h('span', { class: 'eyebrow' }, 'Game'), h('h2', { class: 'headline' }, 'The ', h('em', {}, 'Sunday Mini')), h('p', { class: 'dek' }, 'Setting the grid…'));
    // themed bank only: the general word list never ships to the browser
    import('../../scripts/lib/crossword').then((lib) => {
      const { cw } = lib.buildFromContent({ ...H, crossword: { ...H.crossword, themedOnly: true } }, R, {}, 3000);
      if (cw) build(cw);
    }).catch((err) => console.warn('crossword fallback failed', err));
  }

  return {
    el: flipSheet(root, backSlot, { detailsLabel: 'Answer key ↻' }),
    onEnter: () => api.onEnter(),
    onLeave: () => api.onLeave(),
  };
};
export default page;
