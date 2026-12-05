// Shared page building blocks: flip sheet, teaser → reveal, tiles, takeaway, count-up.
import { h, reducedMotion, fmt } from './dom';
import type { Handwritten, Research, PageRef, Member } from '../types';

export interface PageCtx {
  H: Handwritten;
  R: Research;
  members: Member[];
  page: PageRef;
  index: number;       // 0-based
  total: number;
  memberName: (id: string) => string;
  shortName: (id: string) => string;   // short label (authors.json `short`, else first name)
}

export interface PageView {
  el: HTMLElement;            // the .sheet element (built with flipSheet)
  onEnter?: () => void;       // called when the page becomes current
  onLeave?: () => void;
}

export type PageModule = (ctx: PageCtx) => PageView;

/** Build the two-sided sheet. The back side is optional. */
export function flipSheet(front: HTMLElement, back?: HTMLElement | null, opts: { gateDetails?: boolean; detailsLabel?: string } = {}): HTMLElement {
  const sheet = h('div', { class: 'sheet', 'data-side': 'front' });
  const frontFace = h('section', { class: 'face front', 'aria-label': 'Front of page' }, h('div', { class: 'inner' }, front));
  sheet.append(frontFace);
  if (back) {
    const backFace = h('section', { class: 'face back', 'aria-label': 'Back of page', inert: true }, h('div', { class: 'inner' }, back));
    const toBack = h('button', { class: 'btn ghost flip-btn', 'data-flip': 'details', type: 'button' }, opts.detailsLabel ?? 'See details ↻');
    const toFront = h('button', { class: 'btn ghost small', 'data-flip': 'front', type: 'button', style: 'margin-bottom:14px' }, '← Back to page');
    if (opts.gateDetails) toBack.hidden = true;
    front.append(toBack);
    backFace.querySelector('.inner')!.prepend(toFront);
    const flip = (toBackSide: boolean) => {
      sheet.classList.toggle('flipped', toBackSide);
      sheet.dataset.side = toBackSide ? 'back' : 'front';
      frontFace.inert = toBackSide;
      backFace.inert = !toBackSide;
      backFace.scrollTop = 0;
      (toBackSide ? toFront : toBack).focus({ preventScroll: true });
    };
    toBack.addEventListener('click', () => flip(true));
    toFront.addEventListener('click', () => flip(false));
    sheet.append(backFace);
    sheet.addEventListener('revealed', () => { toBack.hidden = false; });
  }
  return sheet;
}

/** Signal that a page's main reveal happened (un-gates "See details"). */
export function markRevealed(from: Element): void {
  from.dispatchEvent(new CustomEvent('revealed', { bubbles: true }));
  const sheet = from.closest('.sheet') as HTMLElement | null;
  if (sheet) sheet.dataset.state = 'revealed';
}

/** Teaser (headline + definition + Reveal button) that swaps itself for the reveal content. */
export function teaser(o: { eyebrow: string; headline: string; definition: string; button: string; reveal: () => Node | Node[] }): HTMLElement {
  const wrap = h('div', { class: 'tr' });
  const btn = h('button', { class: 'btn accent', type: 'button', 'data-action': 'reveal' }, o.button);
  const t = h('div', { class: 'teaser' },
    h('span', { class: 'eyebrow' }, o.eyebrow),
    h('h2', { class: 'headline' }, o.headline),
    h('p', { class: 'dek' }, o.definition),
    h('div', { class: 'btn-row' }, btn));
  wrap.append(t);
  btn.addEventListener('click', () => {
    const content = o.reveal();
    const r = h('div', { class: 'reveal-enter', tabindex: '-1' },
      h('span', { class: 'eyebrow' }, o.eyebrow),
      ...(Array.isArray(content) ? content : [content]));
    t.replaceWith(r);
    r.focus({ preventScroll: true });
    markRevealed(r);
    r.querySelectorAll<HTMLElement>('[data-countup]').forEach(countUp);
  });
  return wrap;
}

export function tiles(items: { v: string | number; l: string; small?: boolean; count?: boolean }[]): HTMLElement {
  return h('div', { class: 'tiles' }, items.map((t) =>
    h('div', { class: 'tile' },
      h('div', { class: 'v' + (t.small ? ' small' : ''), ...(t.count && typeof t.v === 'number' ? { 'data-countup': t.v } : {}) }, typeof t.v === 'number' ? fmt(t.v) : t.v),
      h('div', { class: 'l' }, t.l))));
}

export function takeaway(text: string): HTMLElement {
  return h('p', { class: 'takeaway', role: 'note' }, h('span', {}, text));
}

/** Animate a number from 0 to its data-countup value. Final text is always correct. */
export function countUp(el: HTMLElement): void {
  const target = Number(el.dataset.countup);
  if (!Number.isFinite(target)) return;
  if (reducedMotion() || target === 0) { el.textContent = fmt(target); return; }
  const start = performance.now(), dur = 1100;
  const step = (t: number) => {
    const p = Math.min(1, (t - start) / dur);
    el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Standard game header: title, points available, and a Skip & reveal button. */
export function gameBar(o: { label: string; max: number; onSkip: () => void }): { el: HTMLElement; status: HTMLElement; skip: HTMLButtonElement } {
  const status = h('span', { class: 'game-status', 'aria-live': 'polite' }, `Up to ${o.max} pts`);
  const skip = h('button', { class: 'btn ghost small', type: 'button', 'data-action': 'skip' }, 'Skip & reveal');
  skip.addEventListener('click', o.onSkip);
  return { el: h('div', { class: 'game-bar' }, h('span', { class: 'eyebrow', style: 'margin:0' }, o.label), status, skip), status, skip };
}
