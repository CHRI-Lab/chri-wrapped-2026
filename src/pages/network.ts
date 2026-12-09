// Page 8 — Inside the lab network (front) and our outside collaborators (back).
import './network.css';
import { h, s } from '../lib/dom';
import { flipSheet, teaser, tiles, takeaway, type PageModule, type PageCtx } from '../lib/page';
import type { Collaborator, NetEdge, NetNode } from '../types';

const VB = 640;           // square viewBox
const C = VB / 2;
const INNER_R = 0.68;     // inner nodes fit inside this fraction of the half-width
const RING_R = 0.9;       // "Next year's links" ring

interface Pos { id: string; x: number; y: number; ring: boolean; papers: number }
interface Edge { a: string; b: string; w: number; isNew: boolean; papers: string[]; drafts: number }

const firstOf = (ctx: PageCtx, id: string) => ctx.shortName(id);

/** Fit precomputed inner coordinates into the circle and spread ring nodes evenly on the outer ring. */
function layout(nodes: NetNode[], extraRing: string[]): Map<string, Pos> {
  const inner = nodes.filter((n) => !n.ring);
  const ringIds = [...nodes.filter((n) => n.ring).map((n) => n.id), ...extraRing.filter((id) => !nodes.some((n) => n.id === id))];
  const cx = inner.length ? inner.reduce((a, n) => a + n.x, 0) / inner.length : 0;
  const cy = inner.length ? inner.reduce((a, n) => a + n.y, 0) / inner.length : 0;
  const maxR = Math.max(1e-6, ...inner.map((n) => Math.hypot(n.x - cx, n.y - cy)));
  const out = new Map<string, Pos>();
  for (const n of inner) out.set(n.id, { id: n.id, x: C + ((n.x - cx) / maxR) * INNER_R * C, y: C + ((n.y - cy) / maxR) * INNER_R * C, ring: false, papers: n.papers });
  ringIds.forEach((id, i) => {
    const a = -Math.PI / 2 + (i + 0.5) * (2 * Math.PI / Math.max(1, ringIds.length));
    out.set(id, { id, x: C + Math.cos(a) * RING_R * C, y: C + Math.sin(a) * RING_R * C, ring: true, papers: nodes.find((n) => n.id === id)?.papers ?? 0 });
  });
  return out;
}

function degreeLeader(edges: Edge[]): string | null {
  const nb = new Map<string, Set<string>>();
  for (const e of edges) {
    if (!nb.has(e.a)) nb.set(e.a, new Set());
    if (!nb.has(e.b)) nb.set(e.b, new Set());
    nb.get(e.a)!.add(e.b); nb.get(e.b)!.add(e.a);
  }
  let best: string | null = null, n = -1;
  for (const [id, set] of nb) if (set.size > n) { best = id; n = set.size; }
  return best;
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const page: PageModule = (ctx) => {
  const { R, H } = ctx;
  const net = R.network;
  const back = collaboratorsBack(ctx);

  if (!net || net.nodes.length === 0) {
    // Fallback: who wrote what, straight from the papers of the year.
    const front = h('div', {},
      h('span', { class: 'eyebrow' }, ctx.page.title),
      h('h2', { class: 'headline' }, 'Written ', h('em', {}, 'together')),
      h('p', { class: 'dek' }, 'Every paper of the year was a team effort.'),
      h('ul', { class: 'net-fallback' }, H.papersOfYear.map((p) => h('li', { class: 'card' }, h('span', { class: 'tag' }, p.venue), ' ', h('strong', {}, p.authors), h('div', { class: 'muted' }, p.exactTitle ? `“${p.title}”` : p.title)))));
    return { el: flipSheet(front, back) };
  }

  const chatExclude = new Set(ctx.members.filter((m) => m.excludeFromChat).map((m) => m.id));
  const paperEdges: Edge[] = net.edges.map((e: NetEdge) => ({ a: e.a, b: e.b, w: e.papers.length + (e.drafts ?? 0), isNew: e.firstTime, papers: e.papers, drafts: e.drafts ?? 0 }));
  const chatNodes = R.chat ? R.chat.nodes.filter((id) => !chatExclude.has(id)) : [];
  const chatEdges: Edge[] = R.chat ? R.chat.edges.filter((e) => !chatExclude.has(e.a) && !chatExclude.has(e.b) && e.a !== e.b).map((e) => ({ a: e.a, b: e.b, w: e.count, isNew: false, papers: [], drafts: 0 })) : [];
  const pos = layout(net.nodes, chatNodes);

  const newMembers = new Set<string>();
  for (const e of net.edges) if (e.firstTime) { newMembers.add(e.a); newMembers.add(e.b); }
  const N = newMembers.size;
  const windowText = net.widened ? `${net.window[0]}–${net.window[1]}` : String(net.window[1]);
  const headline = N > 0
    ? `This year, ${N} lab members wrote together for the first time.`
    : `This year, ${net.edges.length} pairs of lab members shared a byline.`;
  const hasDrafts = net.edges.some((e) => (e.drafts ?? 0) > 0);
  const definition = `A link joins two lab members who co-authored a paper${hasDrafts ? ' or a manuscript' : ''} in ${windowText}. Thicker means more written together; “first-time” means they had never published together before ${R.year}.`;

  const paperTitle = (id: string) => R.papers.find((p) => p.id === id)?.title ?? id;

  const front = h('div', {}, teaser({
    eyebrow: ctx.page.title,
    headline,
    definition,
    button: 'Reveal the network →',
    reveal: () => {
      let mode: 'paper' | 'chat' = 'paper';
      const graphHost = h('div', { class: 'net-graph', 'data-noswipe': true });
      const side = h('div', { class: 'net-side' });
      const panel = h('div', { class: 'net-panel card', 'aria-live': 'polite' }, h('p', { class: 'muted' }, 'Tap or focus a person to see their links.'));
      const tilesHost = h('div', {});
      const takeHost = h('div', {});

      const draw = () => {
        const nodesIn = mode === 'paper' ? [...pos.values()].filter((p) => net.nodes.some((n) => n.id === p.id)) : [...pos.values()].filter((p) => chatNodes.includes(p.id));
        const edges = mode === 'paper' ? paperEdges : chatEdges;
        graphHost.replaceChildren(graph(ctx, nodesIn, edges, mode, panel, paperTitle));
        panel.replaceChildren(h('p', { class: 'muted' }, 'Tap or focus a person to see their links.'));
        if (mode === 'paper') {
          const mc = net.mostConnected ?? degreeLeader(paperEdges);
          tilesHost.replaceChildren(tiles([
            { v: net.edges.length, l: 'internal pairs', count: true },
            { v: net.firstTimePairs, l: 'first-time pairs', count: true },
            { v: mc ? firstOf(ctx, mc) : '—', l: 'most connected', small: true },
          ]));
          const ft = net.edges.filter((e) => e.firstTime && e.papers.length).sort((x, y) => y.papers.length - x.papers.length)[0];
          takeHost.replaceChildren(takeaway(net.highlight
            ?? (ft ? `${firstOf(ctx, ft.a)} and ${firstOf(ctx, ft.b)}: a first-time pair, ${ft.papers.length} paper${ft.papers.length > 1 ? 's' : ''} together already.` : `${net.edges.length} pairs of lab members wrote together in ${windowText}.`)));
        } else {
          const mc = degreeLeader(chatEdges);
          const strongest = chatEdges.slice().sort((x, y) => y.w - x.w)[0];
          const paperPairs = new Set(paperEdges.map((e) => pairKey(e.a, e.b)));
          const waiting = chatEdges.filter((e) => !paperPairs.has(pairKey(e.a, e.b))).length;
          tilesHost.replaceChildren(tiles([
            { v: mc ? firstOf(ctx, mc) : '—', l: 'most connected', small: true },
            { v: strongest ? `${firstOf(ctx, strongest.a)} & ${firstOf(ctx, strongest.b)}` : '—', l: 'strongest pair', small: true },
            { v: waiting, l: 'papers waiting to happen', count: true },
          ]));
          takeHost.replaceChildren(takeaway(strongest
            ? `In conversation, ${firstOf(ctx, strongest.a)} and ${firstOf(ctx, strongest.b)} were the busiest pair, and ${waiting} pairs talk often but have yet to write together.`
            : 'The conversation layer is still warming up.'));
        }
        tilesHost.querySelectorAll<HTMLElement>('[data-countup]').forEach((el) => { el.textContent = el.dataset.countup!; });
      };

      const toggle = R.chat && chatEdges.length ? h('div', { class: 'net-toggle', role: 'group', 'aria-label': 'Network layer' },
        ...(['paper', 'chat'] as const).map((m) => {
          const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(m === mode), 'data-mode': m }, m === 'paper' ? 'On paper' : 'In conversation');
          b.addEventListener('click', () => {
            mode = m;
            b.parentElement!.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            draw();
          });
          return b;
        })) : null;

      draw();
      side.append(toggle ?? '', tilesHost, panel);
      return [
        h('h2', { class: 'subhead' }, headline),
        h('div', { class: 'net-layout' }, graphHost, side),
        takeHost,
      ];
    },
  }));
  return { el: flipSheet(front, back, { gateDetails: true }) };
};

function graph(ctx: PageCtx, nodes: Pos[], edges: Edge[], mode: 'paper' | 'chat', panel: HTMLElement, paperTitle: (id: string) => string): SVGSVGElement {
  const ids = new Set(nodes.map((n) => n.id));
  const es = edges.filter((e) => ids.has(e.a) && ids.has(e.b));
  const maxW = Math.max(1, ...es.map((e) => e.w));
  const width = (w: number) => (mode === 'paper' ? 2.5 + 3 * w : 2 + 12 * (w / maxW));
  const label = mode === 'paper'
    ? `Co-authorship network of ${nodes.length} lab members with ${es.length} links; ${es.filter((e) => e.isNew).length} are first-time pairs.`
    : `Conversation network of ${nodes.length} lab members with ${es.length} links.`;
  const svg = s('svg', { class: 'chart interactive net-svg', viewBox: `-40 -44 ${VB + 80} ${VB + 84}`, role: 'group', 'aria-label': label });
  svg.append(s('title', {}, label));

  // outer ring
  const ringCount = nodes.filter((n) => n.ring).length;
  if (ringCount) {
    svg.append(s('circle', { class: 'net-ring', cx: C, cy: C, r: RING_R * C, fill: 'none' }));
    const lbl = s('text', { class: 'net-ring-label', x: C, y: -26, 'text-anchor': 'middle' }, 'Next year’s links');
    svg.append(lbl);
  }

  const eg = s('g', { class: 'net-edges' });
  for (const e of es) {
    const A = nodes.find((n) => n.id === e.a)!, B = nodes.find((n) => n.id === e.b)!;
    const line = s('line', { class: 'net-edge' + (e.isNew ? ' new' : '') + (mode === 'chat' ? ' chat' : ''), x1: A.x, y1: A.y, x2: B.x, y2: B.y, 'stroke-width': width(e.w), 'data-a': e.a, 'data-b': e.b });
    eg.append(line);
    if (e.isNew) {
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      const tag = s('g', { class: 'net-new', 'data-a': e.a, 'data-b': e.b });
      tag.append(s('rect', { x: mx - 24, y: my - 11, width: 48, height: 22, rx: 11 }), s('text', { x: mx, y: my + 5, 'text-anchor': 'middle' }, 'NEW'));
      eg.append(tag);
    }
  }
  svg.append(eg);

  const ng = s('g', { class: 'net-nodes' });
  const select = (id: string | null) => {
    svg.classList.toggle('has-sel', !!id);
    svg.querySelectorAll('[data-a]').forEach((el) => el.classList.toggle('hl', !!id && (el.getAttribute('data-a') === id || el.getAttribute('data-b') === id)));
    svg.querySelectorAll('.net-node').forEach((el) => el.classList.toggle('sel', el.getAttribute('data-id') === id));
    if (!id) return;
    const mine = es.filter((e) => e.a === id || e.b === id).sort((x, y) => y.w - x.w);
    const name = ctx.memberName(id);
    if (!mine.length) {
      panel.replaceChildren(h('strong', {}, name), h('p', { class: 'muted' }, mode === 'paper' ? 'New to the lab: their first shared byline is on next year’s list.' : 'Quietly getting started.'));
      return;
    }
    if (mode === 'paper') {
      const papers = [...new Set(mine.flatMap((e) => e.papers))];
      const drafts = mine.reduce((s0, e) => s0 + e.drafts, 0);
      panel.replaceChildren(...[h('strong', {}, name),
        h('p', { class: 'muted' }, `Wrote with ${mine.map((e) => firstOf(ctx, e.a === id ? e.b : e.a)).join(', ')}`),
        papers.length ? h('ul', { class: 'net-papers' }, papers.map((p) => h('li', {}, paperTitle(p)))) : null,
        drafts ? h('p', { class: 'muted net-drafts' }, `+ ${drafts} manuscript${drafts > 1 ? 's' : ''} in the works`) : null].filter((x): x is HTMLElement => x !== null));
    } else {
      panel.replaceChildren(h('strong', {}, name),
        h('p', { class: 'muted' }, `Most often in conversation with ${mine.slice(0, 5).map((e) => firstOf(ctx, e.a === id ? e.b : e.a)).join(', ')}.`));
    }
  };
  for (const n of nodes) {
    const r = n.ring ? 11 : 15 + 7 * Math.sqrt(n.papers);
    const g = s('g', { class: 'net-node' + (n.ring ? ' ring' : ''), 'data-id': n.id, tabindex: '0', role: 'button', 'aria-label': `${ctx.memberName(n.id)}${mode === 'paper' ? `, ${n.papers} paper${n.papers === 1 ? '' : 's'}` : ''}` });
    g.append(s('circle', { cx: n.x, cy: n.y, r }));
    const below = n.y < C || n.ring ? r + 22 : -(r + 8);
    g.append(s('text', { x: n.x, y: n.y + (n.ring ? (n.y < C ? -(r + 8) : r + 22) : below), 'text-anchor': 'middle' }, firstOf(ctx, n.id)));
    const act = () => select(g.classList.contains('sel') ? null : n.id);
    g.addEventListener('click', act);
    g.addEventListener('keydown', (ev) => { const k = (ev as KeyboardEvent).key; if (k === 'Enter' || k === ' ') { ev.preventDefault(); act(); } });
    ng.append(g);
  }
  svg.append(ng);
  return svg;
}

// ------------------------------------------------------------------ back: outside collaborators
type Filter = 'all' | 'reunion' | 'comeback' | 'streak' | 'new';
const BADGE: Record<string, string> = { reunion: 'Reunion', comeback: 'Comeback', streak: 'Streak', new: "New '26" };

function badgeText(c: Collaborator): string {
  if (c.badge === 'reunion') return `Reunion · ${c.gap ?? ''} yr gap`.replace(' ·  yr gap', '');
  if (c.badge === 'streak') return `Streak · ${c.streak ?? ''} yrs`;
  if (c.badge === 'comeback') return 'Comeback';
  if (c.badge === 'new') return "New '26";
  return '';
}

function collaboratorsBack(ctx: PageCtx): HTMLElement | null {
  const { R } = ctx;
  const list = R.collaborators.filter((c) => c.years.length);
  if (!list.length) return null;
  const y1 = R.year, y0 = Math.min(2011, y1 - 15);
  const reunions = list.filter((c) => c.badge === 'reunion').sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0));
  const big = reunions[0];
  const headline = big
    ? h('h2', { class: 'headline' }, `${big.name} and the lab: `, h('em', {}, `back together after ${big.gap} years`), '.')
    : h('h2', { class: 'headline' }, `${list.filter((c) => c.badge === 'new').length} new outside co-authors, `, h('em', {}, `${list.filter((c) => c.badge && c.badge !== 'new').length} old friends`), '.');

  const counts: Record<Filter, number> = { all: list.length, reunion: reunions.length, comeback: 0, streak: 0, new: 0 };
  for (const c of list) if (c.badge && c.badge !== 'reunion') counts[c.badge]++;
  let filter: Filter = 'all';
  const rows = h('div', { class: 'collab-rows', role: 'list' });
  const order: Record<string, number> = { reunion: 0, comeback: 1, streak: 2, new: 3 };
  const sorted = list.slice().sort((a, b) => (order[a.badge ?? ''] ?? 9) - (order[b.badge ?? ''] ?? 9) || (b.gap ?? b.streak ?? 0) - (a.gap ?? a.streak ?? 0) || a.name.localeCompare(b.name));

  const render = () => {
    rows.replaceChildren(...sorted.filter((c) => filter === 'all' || c.badge === filter).map((c) => collabRow(ctx, c, y0, y1)));
  };
  const chips = h('div', { class: 'collab-chips', role: 'group', 'aria-label': 'Filter collaborators' },
    ...(([['all', 'All'], ['reunion', 'Reunions'], ['comeback', 'Comebacks'], ['streak', 'Returning'], ['new', "New '26"]] as [Filter, string][])
      .filter(([k]) => k === 'all' || counts[k] > 0)
      .map(([k, l]) => {
        const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(k === filter) }, `${l} · ${counts[k]}`);
        b.addEventListener('click', () => { filter = k; chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); });
        return b;
      })));
  render();
  const axis = h('div', { class: 'collab-axis mono', 'aria-hidden': 'true' }, h('span', {}, String(y0)), h('span', {}, String(y1)));
  return h('div', {},
    h('span', { class: 'eyebrow' }, 'Our outside collaborators'),
    headline,
    h('p', { class: 'dek' }, `Each row is a co-author from outside the lab; a dot marks a year with a joint paper (${y0}–${y1}). Dashes bridge the gaps.`),
    chips, axis, rows,
    takeaway(big ? `Biggest reunion: ${big.name}, ${big.gap} years between joint papers.` : `${counts.new} first-time outside co-authors in ${y1}.`));
}

function collabRow(ctx: PageCtx, c: Collaborator, y0: number, y1: number): HTMLElement {
  const W = 320, H = 22, n = y1 - y0 + 1, step = (W - 12) / (n - 1);
  const xs = (y: number) => 6 + (y - y0) * step;
  const yrs = [...new Set(c.years)].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
  const svg = s('svg', { class: 'chart collab-dots', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
  svg.append(s('line', { class: 'collab-base', x1: 6, x2: W - 6, y1: H / 2, y2: H / 2 }));
  for (let i = 1; i < yrs.length; i++) {
    const gap = yrs[i] - yrs[i - 1] > 1;
    svg.append(s('line', { class: 'collab-link' + (gap ? ' gap' : ''), x1: xs(yrs[i - 1]), x2: xs(yrs[i]), y1: H / 2, y2: H / 2 }));
  }
  for (const y of yrs) svg.append(s('circle', { class: 'collab-dot' + (y === y1 ? ' now' : ''), cx: xs(y), cy: H / 2, r: y === y1 ? 6 : 4.5 }));
  const details = h('div', { class: 'collab-papers', hidden: true },
    c.papers2026.length
      ? h('ul', {}, c.papers2026.map((id) => h('li', {}, ctx.R.papers.find((p) => p.id === id)?.title ?? id)))
      : h('p', { class: 'muted' }, `No joint paper in ${y1}.`));
  const btn = h('button', { class: 'collab-row', type: 'button', 'aria-expanded': 'false', 'aria-label': `${c.name}: joint papers in ${yrs.join(', ')}. ${badgeText(c)}` },
    h('span', { class: 'collab-name' }, c.name, c.badge ? h('span', { class: 'tag' + (c.badge === 'reunion' ? ' new' : c.badge === 'new' ? ' award' : '') }, badgeText(c) || BADGE[c.badge]) : null),
    svg);
  btn.addEventListener('click', () => { const open = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', String(open)); details.hidden = !open; });
  return h('div', { role: 'listitem', class: 'collab-item' }, btn, details);
}

export default page;
