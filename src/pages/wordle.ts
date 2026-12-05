import './wordle.css';
import { h } from '../lib/dom';
import { flipSheet, gameBar, markRevealed, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { scoreGuess, isValidGuess, puzzlePoints, pickDataWord, type Mark } from '../lib/games/wordle';

const ID = 'wordle';
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const RANK: Record<Mark, number> = { absent: 0, present: 1, correct: 2 };

const page: PageModule = (ctx) => {
  const { H, R } = ctx;
  const dataWord = pickDataWord(R.vocabulary?.terms);
  const puzzles = [
    ...H.wordle.puzzles,
    dataWord ? { word: dataWord, why: H.wordle.fromData.why } : { word: H.wordle.fromData.fallbackWord, why: H.wordle.fromData.fallbackWhy },
  ].map((p) => ({ word: p.word.toUpperCase(), why: p.why }));
  const max = puzzles.length * 6;
  registerGame(ID, max);

  let pi = 0, row = 0, cur = '', over = false, total = 0;
  const results: number[] = [];
  const keyState: Record<string, Mark> = {};

  const bar = gameBar({ label: 'Game · Lab Wordle', max, onSkip: () => endPuzzle(false, true) });
  const title = h('p', { class: 'mono wd-title' });
  const board = h('div', { class: 'wd-board', role: 'grid', 'aria-label': 'Guesses' });
  const live = h('p', { class: 'wd-live', 'aria-live': 'polite' });
  const why = h('p', { class: 'wd-why' });
  const nextBtn = h('button', { class: 'btn', type: 'button', hidden: true }, 'Next puzzle →');
  const kb = h('div', { class: 'wd-kb', 'aria-label': 'Keyboard' });
  const keyEls: Record<string, HTMLButtonElement> = {};
  ROWS.forEach((r, k) => {
    const rowEl = h('div', { class: 'wd-kb-row' });
    if (k === 2) rowEl.append(key('Enter', 'ENTER', true));
    for (const c of r) rowEl.append(key(c, c));
    if (k === 2) rowEl.append(key('⌫', 'BACK', true, 'Delete letter'));
    kb.append(rowEl);
  });
  function key(label: string, code: string, wide = false, aria?: string): HTMLButtonElement {
    const b = h('button', { class: 'wd-key' + (wide ? ' wide' : ''), type: 'button', 'aria-label': aria ?? label, tabindex: '-1' }, label);
    b.addEventListener('click', () => { press(code); game.focus({ preventScroll: true }); });
    if (code.length === 1) keyEls[code] = b;
    return b;
  }

  const cells: HTMLElement[][] = [];
  function buildBoard(): void {
    board.replaceChildren(); cells.length = 0;
    for (let r = 0; r < 6; r++) {
      const re = h('div', { class: 'wd-row', role: 'row' });
      const rc: HTMLElement[] = [];
      for (let c = 0; c < 5; c++) { const cell = h('div', { class: 'wd-cell', role: 'gridcell' }); rc.push(cell); re.append(cell); }
      cells.push(rc); board.append(re);
    }
  }
  function startPuzzle(): void {
    row = 0; cur = ''; over = false;
    for (const k of Object.keys(keyState)) delete keyState[k];
    Object.values(keyEls).forEach((b) => (b.dataset.mark = ''));
    buildBoard();
    title.textContent = `Puzzle ${pi + 1} of ${puzzles.length}${pi === 0 ? ' · warm-up' : ''}`;
    why.textContent = ''; live.textContent = 'Type a five-letter word and press Enter.';
    nextBtn.hidden = true; bar.skip.hidden = false;
  }
  function paintRow(): void {
    for (let c = 0; c < 5; c++) { cells[row][c].textContent = cur[c] ?? ''; cells[row][c].classList.toggle('filled', !!cur[c]); }
  }
  function press(code: string): void {
    if (over) return;
    if (code === 'BACK') { cur = cur.slice(0, -1); paintRow(); return; }
    if (code === 'ENTER') { submit(); return; }
    if (/^[A-Z]$/.test(code) && cur.length < 5) { cur += code; paintRow(); }
  }
  function submit(): void {
    if (!isValidGuess(cur)) { live.textContent = 'Five letters, please.'; board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); return; }
    const marks = scoreGuess(cur, puzzles[pi].word);
    marks.forEach((m, c) => {
      const cell = cells[row][c]; cell.dataset.mark = m; cell.style.animationDelay = `${c * 90}ms`;
      cell.setAttribute('aria-label', `${cur[c]} ${m === 'correct' ? 'in the right spot' : m === 'present' ? 'in the word, wrong spot' : 'not in the word'}`);
      const L = cur[c];
      if (!keyState[L] || RANK[m] > RANK[keyState[L]]) { keyState[L] = m; keyEls[L].dataset.mark = m; }
    });
    const solved = marks.every((m) => m === 'correct');
    live.textContent = `${cur}: ${marks.map((m) => (m === 'correct' ? '🟩' : m === 'present' ? '🟨' : '⬜')).join('')}`;
    row++; cur = '';
    if (solved) endPuzzle(true); else if (row === 6) endPuzzle(false);
  }
  function endPuzzle(solved: boolean, skipped = false): void {
    if (over) return;
    over = true;
    const pts = skipped ? 0 : puzzlePoints(solved, row);
    results[pi] = pts; total = results.reduce((a, b) => a + b, 0);
    const p = puzzles[pi];
    if (!solved) for (let c = 0; c < 5; c++) { const r = Math.min(row, 5); if (skipped || row < 6) { cells[r][c].textContent = p.word[c]; cells[r][c].dataset.mark = 'reveal'; } }
    live.textContent = solved ? `Solved in ${row}. +${pts}` : `The word was ${p.word}.`;
    why.replaceChildren(h('strong', {}, p.word), ` — ${p.why}`);
    bar.status.textContent = `${total} / ${max} pts`;
    bar.skip.hidden = true;
    const last = pi === puzzles.length - 1;
    setScore(ID, total, last);
    nextBtn.textContent = last ? 'See all four →' : 'Next puzzle →';
    nextBtn.hidden = false; nextBtn.focus();
  }
  nextBtn.addEventListener('click', () => {
    if (pi < puzzles.length - 1) { pi++; startPuzzle(); game.focus(); } else finish();
  });
  function finishedView(score: number): HTMLElement {
    return h('div', { class: 'reveal-enter' },
      h('h3', { class: 'subhead' }, `Lab Wordle · ${score} / ${max} pts`),
      h('ol', { class: 'wd-done' }, puzzles.map((p, k) => h('li', {}, h('span', { class: 'mono wd-word' }, p.word), h('span', {}, p.why), results[k] !== undefined ? h('span', { class: 'mono muted' }, ` +${results[k]}`) : null))));
  }
  function finish(): void { game.replaceWith(finishedView(total)); markRevealed(root); }

  const game = h('div', { class: 'wd', tabindex: '0', 'data-keys': true, 'aria-label': 'Wordle board. Type letters, Enter to guess, Backspace to delete.' },
    title, board, live, why, h('div', { class: 'btn-row' }, nextBtn), kb);
  game.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return; // let buttons work
    const k = e.key;
    if (k === 'Enter') { e.preventDefault(); press('ENTER'); }
    else if (k === 'Backspace') { e.preventDefault(); press('BACK'); }
    else if (/^[a-zA-Z]$/.test(k)) { e.preventDefault(); press(k.toUpperCase()); }
  });

  const root = h('div', {},
    h('span', { class: 'eyebrow' }, 'Game'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'Lab ', h('em', {}, 'Wordle')),
    h('p', { class: 'dek' }, 'Four puzzles, six guesses each. Any five-letter word counts as a guess. Points: 7 minus the guesses you used.'),
    bar.el, game);

  const prev = getScore(ID);
  if (prev?.done) { bar.skip.hidden = true; bar.status.textContent = `Done · ${prev.score} / ${max} pts`; game.replaceWith(finishedView(prev.score)); }
  else startPuzzle();
  return { el: flipSheet(root) };
};
export default page;
