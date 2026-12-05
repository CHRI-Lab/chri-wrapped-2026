import '@fontsource/newsreader/400.css';
import '@fontsource/newsreader/500.css';
import '@fontsource/newsreader/400-italic.css';
import '@fontsource/newsreader/500-italic.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/700.css';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles/base.css';
import { handwritten as H, research as R, members, memberName, shortName } from './content';
import { registry } from './pages';
import { h } from './lib/dom';
import { onScore, totals } from './lib/score';
import type { PageView } from './lib/page';

const app = document.getElementById('app')!;
const pages = H.pages;
const N = pages.length;
let current = 0;

const scorePill = h('span', { class: 'score-pill', 'aria-live': 'polite' });
const updateScore = () => { const t = totals(); scorePill.textContent = `Score ${t.score}`; };
onScore(updateScore);

const top = h('header', { class: 'mag-top' },
  h('img', { src: `${import.meta.env.BASE_URL}chri-logo.png`, alt: 'CHRI Lab logo' }),
  h('span', { class: 'masthead' }, `CHRI Lab · ${H.meta.issue}`),
  h('span', { class: 'spacer' }),
  scorePill);

const track = h('div', { class: 'track' });
const stage = h('main', { class: 'stage', 'aria-roledescription': 'magazine' }, track);
const prevBtn = h('button', { class: 'nav-btn', type: 'button', 'aria-label': 'Previous page' }, '←');
const nextBtn = h('button', { class: 'nav-btn', type: 'button', 'aria-label': 'Next page' }, '→');
const counter = h('span', { class: 'counter', 'aria-live': 'polite' });
const curlPrev = h('button', { class: 'curl prev', type: 'button', 'aria-label': 'Previous page (corner)' });
const curlNext = h('button', { class: 'curl next', type: 'button', 'aria-label': 'Next page (corner)' });
stage.append(h('nav', { class: 'mag-nav', 'aria-label': 'Pages' }, prevBtn, counter, nextBtn), curlPrev, curlNext);
const mag = h('div', { class: 'mag' }, top, stage);
app.append(mag);

const views: PageView[] = [];
const pageEls: HTMLElement[] = [];
pages.forEach((p, i) => {
  const mod = registry[p.type];
  const el = h('article', { class: 'page' + (p.dark ? ' dark' : ''), id: `page-${i + 1}`, 'data-page': p.id, 'aria-label': `Page ${i + 1} of ${N}: ${p.title}` });
  let view: PageView;
  try {
    view = mod({ H, R, members, page: p, index: i, total: N, memberName, shortName });
  } catch (err) {
    console.warn(`page ${p.id} failed to render`, err);
    view = { el: h('div', { class: 'sheet' }, h('section', { class: 'face' }, h('div', { class: 'inner' }, h('h2', { class: 'headline' }, p.title)))) };
  }
  el.append(view.el);
  track.append(el);
  views.push(view); pageEls.push(el);
});

function go(i: number, focus = false): void {
  const next = Math.max(0, Math.min(N - 1, i));
  if (next !== current) views[current]?.onLeave?.();
  current = next;
  track.style.transform = `translateX(${-100 * current}%)`;
  pageEls.forEach((el, k) => { el.inert = k !== current; el.setAttribute('aria-hidden', String(k !== current)); });
  counter.textContent = `${current + 1} / ${N}`;
  prevBtn.disabled = current === 0; nextBtn.disabled = current === N - 1;
  curlPrev.hidden = current === 0; curlNext.hidden = current === N - 1;
  mag.classList.toggle('on-dark', !!pages[current].dark);
  const hash = `#/${current + 1}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);
  views[current]?.onEnter?.();
  if (focus) (pageEls[current].querySelector('.face:not([inert]) h1, .face:not([inert]) h2') as HTMLElement | null)?.focus?.({ preventScroll: true });
}

prevBtn.addEventListener('click', () => go(current - 1));
nextBtn.addEventListener('click', () => go(current + 1));
curlPrev.addEventListener('click', () => go(current - 1));
curlNext.addEventListener('click', () => go(current + 1));

// keyboard: arrows / PageUp/PageDown, unless the focus is inside a game that owns the keys
document.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if (t.closest('input, textarea, select, [data-keys]')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(current + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(current - 1); }
  else if (e.key === 'Home') { go(0); } else if (e.key === 'End') { go(N - 1); }
});

// swipe (ignored when the gesture starts on an element that needs the pointer)
let sx = 0, sy = 0, st = 0, tracking = false;
stage.addEventListener('pointerdown', (e) => {
  if ((e.target as HTMLElement).closest('[data-noswipe], input, button, a, svg.interactive, [data-keys]')) return;
  tracking = true; sx = e.clientX; sy = e.clientY; st = performance.now();
});
stage.addEventListener('pointerup', (e) => {
  if (!tracking) return; tracking = false;
  const dx = e.clientX - sx, dy = e.clientY - sy, dt = performance.now() - st;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 900) go(current + (dx < 0 ? 1 : -1));
});
stage.addEventListener('pointercancel', () => { tracking = false; });

window.addEventListener('hashchange', () => { const m = /^#\/(\d+)/.exec(location.hash); if (m) go(Number(m[1]) - 1); });
const m0 = /^#\/(\d+)/.exec(location.hash);
updateScore();
go(m0 ? Number(m0[1]) - 1 : 0);
