// Hand-rolled SVG charts. Stable API, shared by all pages.
//
//   hBars(rows, opts)   horizontal bar chart. rows: { label, value, valueLabel?, highlight? }[]
//   vBars(rows, opts)   vertical bar chart.   rows: { label, value, group? }[]; opts.groupColors maps group -> CSS colour
//   lineChart(points, opts) line chart.       points: { x: number, y: number, label?: string }[]
//
// Every chart returns an <svg class="chart" role="img"> whose aria-label is opts.title (the text alternative).
// Colours default to currentColor-friendly CSS variables so charts work on paper and dark pages.
import { s } from './dom';

export interface HBarRow { label: string; value: number; valueLabel?: string; highlight?: boolean }
export interface HBarOpts { title: string; width?: number; rowHeight?: number; labelWidth?: number; color?: string; highlightColor?: string; max?: number }

export function hBars(rows: HBarRow[], o: HBarOpts): SVGSVGElement {
  const W = o.width ?? 600, RH = o.rowHeight ?? 34, LW = o.labelWidth ?? 150, VW = 64;
  const H = rows.length * RH + 4;
  const max = o.max ?? Math.max(1, ...rows.map((r) => r.value));
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.title, preserveAspectRatio: 'xMinYMin meet' });
  svg.append(s('title', {}, o.title));
  rows.forEach((r, i) => {
    const y = i * RH + 2;
    const bw = Math.max(2, ((W - LW - VW) * r.value) / max);
    svg.append(
      s('text', { x: LW - 10, y: y + RH / 2 + 5, 'text-anchor': 'end', style: 'font-size:15px' }, r.label),
      s('rect', { x: LW, y: y + 6, width: bw, height: RH - 12, rx: 3, fill: r.highlight ? (o.highlightColor ?? 'var(--highlight)') : (o.color ?? 'var(--accent)') }),
      s('text', { x: LW + bw + 8, y: y + RH / 2 + 5, style: 'font-size:14px' }, r.valueLabel ?? String(r.value)),
    );
  });
  return svg;
}

export interface VBarRow { label: string; value: number; group?: string }
export interface VBarOpts { title: string; width?: number; height?: number; groupColors?: Record<string, string>; color?: string; labelEvery?: number; yLabel?: string }

export function vBars(rows: VBarRow[], o: VBarOpts): SVGSVGElement {
  const W = o.width ?? 640, H = o.height ?? 240, PL = 34, PB = 26, PT = 10;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const bw = (W - PL) / Math.max(1, rows.length);
  const every = o.labelEvery ?? Math.max(1, Math.ceil(rows.length / 12));
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.title });
  svg.append(s('title', {}, o.title));
  const ih = H - PB - PT;
  [0, 0.5, 1].forEach((f) => {
    const y = PT + ih * (1 - f);
    svg.append(s('line', { x1: PL, x2: W, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': 0.15 }),
      s('text', { x: PL - 6, y: y + 4, 'text-anchor': 'end' }, String(Math.round(max * f))));
  });
  rows.forEach((r, i) => {
    const bh = (ih * r.value) / max;
    const x = PL + i * bw;
    const fill = (r.group && o.groupColors?.[r.group]) || o.color || 'var(--accent)';
    svg.append(s('rect', { x: x + bw * 0.12, y: PT + ih - bh, width: bw * 0.76, height: Math.max(0, bh), rx: 2, fill }, s('title', {}, `${r.label}: ${r.value}`)));
    if (i % every === 0) svg.append(s('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }, r.label));
  });
  return svg;
}

export interface LinePoint { x: number; y: number; label?: string }
export interface LineOpts { title: string; width?: number; height?: number; color?: string; xFormat?: (x: number) => string }

export function lineChart(pts: LinePoint[], o: LineOpts): SVGSVGElement {
  const W = o.width ?? 560, H = o.height ?? 200, PL = 30, PR = 16, PT = 22, PB = 24;
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.title });
  svg.append(s('title', {}, o.title));
  if (!pts.length) return svg;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), ymax = Math.max(1, ...ys);
  const X = (x: number) => PL + (x1 === x0 ? (W - PL - PR) / 2 : ((x - x0) / (x1 - x0)) * (W - PL - PR));
  const Y = (y: number) => PT + (H - PT - PB) * (1 - y / ymax);
  const fmt = o.xFormat ?? ((x: number) => String(x));
  svg.append(s('line', { x1: PL, x2: W - PR, y1: Y(0), y2: Y(0), stroke: 'currentColor', 'stroke-opacity': 0.25 }));
  svg.append(s('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(''), fill: 'none', stroke: o.color ?? 'var(--accent)', 'stroke-width': 2.5 }));
  pts.forEach((p) => {
    svg.append(s('circle', { cx: X(p.x), cy: Y(p.y), r: p.label ? 5 : 3, fill: p.label ? 'var(--highlight)' : (o.color ?? 'var(--accent)') }));
    if (p.label) svg.append(s('text', { x: X(p.x), y: Y(p.y) - 10, 'text-anchor': 'middle' }, p.label));
  });
  svg.append(s('text', { x: PL, y: H - 6 }, fmt(x0)), s('text', { x: W - PR, y: H - 6, 'text-anchor': 'end' }, fmt(x1)));
  return svg;
}
