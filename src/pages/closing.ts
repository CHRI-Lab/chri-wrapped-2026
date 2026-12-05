// Page 15 — Closing: "See you in 2027", new doctors, what's coming, and the score card.
import './closing.css';
import { h } from '../lib/dom';
import { flipSheet, type PageModule } from '../lib/page';
import { allScores, onScore, resetScores, totals } from '../lib/score';
import { drawScoreCard, downloadCanvas, gameLabel, verdict, cardFilename } from '../lib/scorecard';

const page: PageModule = (ctx) => {
  const { H } = ctx;
  const [lead, ...rest] = H.closing.headline.split(' ');
  const canvas = h('canvas', { class: 'scorecard-canvas', width: 1080, height: 1350, role: 'img' });
  const summary = h('ul', { class: 'score-rows' });
  const totalEl = h('p', { class: 'score-total' });
  const logoSrc = `${import.meta.env.BASE_URL}chri-logo.png`;
  let drawn = false;

  // optional name on the card; remembered on this device only
  const NAME_KEY = 'chri-wrapped-2026:name';
  let saved = '';
  try { saved = localStorage.getItem(NAME_KEY) ?? ''; } catch { /* storage unavailable */ }
  const nameInput = h('input', { id: 'sc-name', class: 'sc-name', type: 'text', maxlength: 40, autocomplete: 'name', placeholder: 'Lab member', value: saved });
  const card = () => ({ masthead: `CHRI Lab · ${H.meta.issue}`, tagline: H.meta.tagline, scores: allScores(), date: new Date(), name: nameInput.value });
  let t0: number | undefined;
  nameInput.addEventListener('input', () => {
    try { localStorage.setItem(NAME_KEY, nameInput.value); } catch { /* ignore */ }
    clearTimeout(t0); t0 = window.setTimeout(() => { if (drawn) void drawScoreCard(canvas, card(), logoSrc); }, 150);
  });
  const nameField = h('div', { class: 'sc-name-field' }, h('label', { for: 'sc-name', class: 'mono' }, 'Your name on the card (optional)'), nameInput);

  const refresh = (): void => {
    const s = allScores();
    const t = totals(s);
    totalEl.replaceChildren(h('span', { class: 'big' }, String(t.score)), h('span', { class: 'of' }, ` / ${t.max}`), h('span', { class: 'verdict mono' }, verdict(t.score, t.max)));
    summary.replaceChildren(...Object.entries(s).map(([id, g]) => h('li', {}, h('span', {}, gameLabel(id)), h('span', { class: 'mono' }, g.done ? `${g.score} / ${g.max}` : `– / ${g.max}`))));
    canvas.setAttribute('aria-label', `Score card: ${t.score} of ${t.max} points across ${t.games} games (${t.played} played).`);
    if (drawn) void drawScoreCard(canvas, { ...card(), scores: s }, logoSrc);
  };
  onScore(refresh);

  const download = h('button', { class: 'btn accent', type: 'button' }, 'Download my score card');
  download.addEventListener('click', async () => {
    await drawScoreCard(canvas, card(), logoSrc);
    drawn = true;
    downloadCanvas(canvas, cardFilename(nameInput.value));
  });
  const again = h('button', { class: 'btn ghost small', type: 'button' }, 'Play again');
  again.addEventListener('click', () => { if (confirm('Reset all game scores?')) { resetScores(); location.hash = '#/1'; location.reload(); } });

  const front = h('div', { class: 'closing' },
    h('span', { class: 'eyebrow' }, `${H.meta.issue} · Closing`),
    h('h2', { class: 'headline closing-head', tabindex: '-1' }, `${lead} `, h('em', {}, rest.join(' '))),
    h('section', { class: 'doctors', 'aria-label': 'New doctors' },
      h('p', { class: 'eyebrow' }, 'Congratulations, Doctors'),
      h('div', { class: 'doc-cards' }, H.closing.doctors.map((d) => h('div', { class: 'doc' }, h('span', { class: 'cap', 'aria-hidden': 'true' }, '🎓'), h('span', { class: 'doc-name' }, d))))),
    h('div', { class: 'cols closing-cols' },
      h('section', { 'aria-label': 'Coming up' },
        h('p', { class: 'eyebrow' }, 'Coming in 2027'),
        h('ul', { class: 'coming' }, H.closing.coming.map((c) => h('li', {}, c))),
        h('p', { class: 'thanks' }, H.meta.thanks)),
      h('section', { class: 'scorecard', 'aria-label': 'Your score card' },
        h('p', { class: 'eyebrow' }, 'Lab member score card'),
        h('div', { class: 'sc-grid' },
          h('div', {}, totalEl, summary, nameField, h('div', { class: 'btn-row' }, download, again)),
          h('div', { class: 'canvas-wrap' }, canvas)))));

  refresh();
  return {
    el: flipSheet(front),
    onEnter: () => {
      if (!drawn) { drawn = true; void drawScoreCard(canvas, card(), logoSrc); }
      else refresh();
    },
  };
};
export default page;
