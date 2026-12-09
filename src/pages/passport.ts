import './passport.css';
import { h } from '../lib/dom';
import { flipSheet, tiles, type PageModule } from '../lib/page';
import type { Handwritten, Research, StampH } from '../types';

export interface Stamp extends StampH { paperIds: string[] }

/** Merge H stamps with R venues (by short name, case-insensitive). */
export function mergeStamps(H: Handwritten, R: Research): Stamp[] {
  const out: Stamp[] = H.passport.stamps.map((s) => ({ ...s, paperIds: [] }));
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const v of R.venues) {
    const hit = out.find((s) => key(s.short) === key(v.short));
    if (hit) hit.paperIds = [...new Set([...hit.paperIds, ...v.paperIds])];
    else out.push({ short: v.short, full: v.full, year: v.year, kind: 'published', paperIds: v.paperIds });
  }
  return out;
}

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; };
const KIND_LABEL = { published: 'Published', presented: 'Presented', visited: 'Visited' } as const;

const page: PageModule = (ctx) => {
  const { H, R } = ctx;
  const stamps = mergeStamps(H, R);
  const poy = (k: string) => H.papersOfYear.find((p) => p.key === k);
  const paperCount = (s: Stamp) => {
    const titles = new Set<string>();
    // same paper, different punctuation/casing → one title; a data paper whose title matches a hand-written one is not counted twice
    const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
    const same = (a: string) => [...titles].some((b) => b === a || (a.length > 30 && b.length > 30 && (a.startsWith(b) || b.startsWith(a))));
    (s.paperKeys ?? []).forEach((k) => { const p = poy(k); if (p && p.exactTitle) titles.add(norm(p.title)); });
    s.paperIds.forEach((id) => { const p = R.papers.find((q) => q.id === id); if (p && !p.workshop && !same(norm(p.title))) titles.add(norm(p.title)); });
    // topic-line entries (not exact titles) count only when no data paper stands in for them
    (s.paperKeys ?? []).forEach((k) => { const p = poy(k); if (p && !p.exactTitle && titles.size < (s.paperKeys?.length ?? 0)) titles.add(`topic:${k}`); });
    return titles.size || (s.paperKeys?.length ?? 0) + s.paperIds.length;
  };
  const countries = new Set(stamps.map((s) => s.country).filter(Boolean));
  let busiest: Stamp | null = null;
  for (const s of stamps) if (!busiest || paperCount(s) > paperCount(busiest)) busiest = s;

  const dialog = h('dialog', { class: 'stamp-dialog', 'aria-labelledby': 'stamp-dialog-title' });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  function open(s: Stamp): void {
    const items: Node[] = [];
    for (const k of s.paperKeys ?? []) { const p = poy(k); if (p) items.push(h('li', {}, p.exactTitle ? `“${p.title}”` : p.title, h('span', { class: 'muted' }, ` — ${p.authors}`), p.award ? h('span', { class: 'tag award', style: 'margin-left:6px' }, p.award) : null)); }
    for (const id of s.paperIds) {
      const p = R.papers.find((q) => q.id === id);
      const n = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (p && !(s.paperKeys ?? []).some((k) => n(poy(k)?.title ?? '') === n(p.title)))
        items.push(h('li', {}, p.url ? h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.title) : p.title, p.workshop ? h('span', { class: 'tag', style: 'margin-left:6px' }, 'Workshop') : null));
    }
    dialog.replaceChildren(...[
      h('h3', { id: 'stamp-dialog-title', class: 'subhead' }, s.short),
      h('p', { class: 'mono muted', style: 'font-size:13px;margin:0 0 8px' }, [s.full, [s.city, s.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')),
      s.visa ? h('p', { class: 'tag new' }, 'Visa approved: accepted, not out yet') : null,
      s.note ? h('p', {}, s.note) : null,
      items.length ? h('ul', { class: 'stamp-papers' }, items) : null,
      h('form', { method: 'dialog' }, h('button', { class: 'btn small' }, 'Close'))].filter(Boolean) as HTMLElement[]);
    dialog.showModal();
  }

  const spread = h('div', { class: 'passport', 'aria-label': 'Passport stamps' },
    h('div', { class: 'pp-page pp-left' },
      h('div', { class: 'pp-id' },
        h('img', { src: `${import.meta.env.BASE_URL}chri-logo.png`, alt: '', width: 64, height: 64 }),
        h('div', {}, h('div', { class: 'mono pp-k' }, 'Holder'), h('div', { class: 'pp-v' }, 'CHRI Lab'),
          h('div', { class: 'mono pp-k' }, 'Issue'), h('div', { class: 'pp-v' }, String(H.meta.year)))),
      h('p', { class: 'mono pp-mrz', 'aria-hidden': 'true' }, `P<CHRI<<LAB<<${H.meta.year}<<<<<<<<<<<<`),
      h('ul', { class: 'pp-legend' }, (['published', 'presented', 'visited'] as const).map((k) => h('li', {}, h('span', { class: `ink-dot ink-${k}` }), KIND_LABEL[k])))),
    h('ul', { class: 'pp-page pp-stamps' }, stamps.map((s) => {
      const hs = hash(s.short);
      const rot = ((hs % 17) - 8);
      return h('li', {},
        h('button', { type: 'button', class: `stamp ink-${s.kind}${s.visa ? ' visa' : ''}`, style: `--rot:${rot}deg`, 'aria-label': `${s.short}, ${s.visa ? 'visa approved' : KIND_LABEL[s.kind].toLowerCase()}${s.city ? ', ' + s.city : ''}. Open details`, onclick: () => open(s) },
          h('span', { class: 'st-kind' }, s.visa ? 'VISA APPROVED' : KIND_LABEL[s.kind]),
          h('span', { class: 'st-name' }, s.short),
          h('span', { class: 'st-meta' }, [s.city, String(s.year)].filter(Boolean).join(' · ')),
          s.count && s.count > 1 ? h('span', { class: 'st-count' }, `×${s.count}`) : null));
    })));

  const front = h('div', {},
    h('span', { class: 'eyebrow' }, 'Venue passport'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'Stamped ', h('em', {}, `${stamps.length} times`)),
    h('p', { class: 'dek' }, 'Every venue we published at, presented at or visited this year. Tap a stamp to open it.'),
    spread,
    tiles([
      { v: stamps.length, l: 'stamps' },
      ...(countries.size ? [{ v: countries.size, l: 'countries (known)' }] : []),
      ...(busiest ? [{ v: busiest.short, l: 'busiest venue', small: true }] : []),
    ]),
    h('h3', { class: 'subhead', style: 'margin-top:28px' }, 'The trophy shelf'),
    h('ul', { class: 'shelf' }, H.trophies.map((t) => h('li', { class: 'trophy' + (t.bonus ? ' bonus' : '') },
      h('span', { class: 'tr-icon', 'aria-hidden': 'true' }, t.bonus ? '✈' : '🏆'),
      h('span', { class: 'tr-title' }, t.title),
      t.who ? h('span', { class: 'mono tr-who' }, t.who) : null,
      t.bonus ? h('span', { class: 'tag' }, 'Bonus') : null))),
    dialog);

  const back = h('div', {},
    h('span', { class: 'eyebrow' }, 'Papers of the year'),
    h('h2', { class: 'subhead', tabindex: '-1' }, 'The papers that got us stamped'),
    h('ul', { class: 'poy' }, H.papersOfYear.map((p) => h('li', { class: 'card' },
      h('div', { class: 'poy-badges' }, h('span', { class: 'tag' }, p.venue), p.award ? h('span', { class: 'tag award' }, p.award) : null, p.status ? h('span', { class: 'tag' }, p.status) : null),
      h('p', { class: 'poy-title' }, p.url ? h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.exactTitle ? `“${p.title}”` : p.title) : (p.exactTitle ? `“${p.title}”` : p.title)),
      h('p', { class: 'mono muted poy-auth' }, p.authors)))));

  return { el: flipSheet(front, back) };
};
export default page;
