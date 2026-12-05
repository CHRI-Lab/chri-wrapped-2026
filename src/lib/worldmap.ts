// Stylised world map: a tile-grid cartogram, one square per country, laid out roughly geographically.
// Keyed by ISO 3166-1 alpha-2. Rendered as inline SVG; no external data.
import { s } from './dom';

// [col, row, iso2]
export const TILES: [number, number, string][] = [
  [8, 0, 'GL'], [11, 0, 'IS'], [14, 0, 'NO'], [15, 0, 'SE'], [16, 0, 'FI'], [20, 0, 'RU'],
  [2, 1, 'CA'], [11, 1, 'IE'], [12, 1, 'GB'], [14, 1, 'DK'], [16, 1, 'EE'], [17, 1, 'LV'],
  [2, 2, 'US'], [12, 2, 'FR'], [13, 2, 'BE'], [14, 2, 'NL'], [15, 2, 'DE'], [16, 2, 'PL'], [17, 2, 'LT'], [18, 2, 'BY'], [22, 2, 'KZ'], [25, 2, 'MN'],
  [1, 3, 'MX'], [11, 3, 'PT'], [12, 3, 'ES'], [13, 3, 'CH'], [14, 3, 'AT'], [15, 3, 'CZ'], [16, 3, 'SK'], [17, 3, 'UA'], [21, 3, 'UZ'], [25, 3, 'CN'], [27, 3, 'KR'], [28, 3, 'JP'],
  [2, 4, 'CU'], [12, 4, 'LU'], [13, 4, 'IT'], [14, 4, 'SI'], [15, 4, 'HU'], [16, 4, 'RO'], [17, 4, 'MD'], [20, 4, 'TM'], [22, 4, 'KG'],
  [1, 5, 'GT'], [3, 5, 'DO'], [14, 5, 'HR'], [15, 5, 'RS'], [16, 5, 'BG'], [18, 5, 'GE'], [19, 5, 'AZ'], [20, 5, 'IR'], [21, 5, 'AF'], [23, 5, 'NP'], [26, 5, 'TW'],
  [2, 6, 'HN'], [3, 6, 'JM'], [14, 6, 'BA'], [15, 6, 'ME'], [16, 6, 'MK'], [17, 6, 'TR'], [18, 6, 'AM'], [19, 6, 'IQ'], [21, 6, 'PK'], [22, 6, 'IN'], [23, 6, 'BD'], [25, 6, 'HK'], [27, 6, 'PH'],
  [2, 7, 'CR'], [3, 7, 'PA'], [13, 7, 'MA'], [14, 7, 'AL'], [15, 7, 'GR'], [16, 7, 'CY'], [17, 7, 'SY'], [18, 7, 'LB'], [19, 7, 'JO'], [20, 7, 'KW'], [22, 7, 'LK'], [24, 7, 'MM'], [25, 7, 'TH'], [26, 7, 'VN'],
  [3, 8, 'CO'], [4, 8, 'VE'], [12, 8, 'DZ'], [13, 8, 'TN'], [14, 8, 'LY'], [15, 8, 'EG'], [17, 8, 'IL'], [18, 8, 'SA'], [19, 8, 'QA'], [20, 8, 'AE'], [25, 8, 'KH'], [26, 8, 'MY'], [27, 8, 'SG'],
  [3, 9, 'EC'], [4, 9, 'BR'], [11, 9, 'SN'], [12, 9, 'ML'], [13, 9, 'NE'], [14, 9, 'TD'], [15, 9, 'SD'], [16, 9, 'ET'], [18, 9, 'YE'], [19, 9, 'OM'], [26, 9, 'ID'],
  [3, 10, 'PE'], [4, 10, 'BO'], [11, 10, 'GH'], [12, 10, 'NG'], [13, 10, 'CM'], [15, 10, 'UG'], [16, 10, 'KE'],
  [3, 11, 'CL'], [4, 11, 'PY'], [5, 11, 'UY'], [13, 11, 'CD'], [15, 11, 'TZ'], [16, 11, 'RW'],
  [4, 12, 'AR'], [13, 12, 'AO'], [14, 12, 'ZM'], [15, 12, 'MZ'], [17, 12, 'MG'], [26, 12, 'AU'],
  [14, 13, 'NA'], [15, 13, 'ZW'], [28, 13, 'NZ'],
  [14, 14, 'ZA'],
];

const LIGHT: [number, number, number] = [0xE4, 0xDC, 0xCC];
const DARK: [number, number, number] = [0x3E, 0x5D, 0x74];
const lerp = (t: number) => '#' + LIGHT.map((c, i) => Math.round(c + (DARK[i] - c) * t).toString(16).padStart(2, '0')).join('');

/** Map of citing-author counts by ISO2 → SVG tile map. `home` gets an outline. */
export function worldTileMap(counts: { iso2: string; name: string; count: number }[], opts: { label: string; home?: string }): SVGSVGElement {
  const byIso = new Map(counts.map((c) => [c.iso2.toUpperCase(), c]));
  const max = Math.max(1, ...counts.map((c) => c.count));
  const T = 22, G = 2, cols = 29, rows = 15;
  const svg = s('svg', { class: 'chart worldmap', viewBox: `0 0 ${cols * T} ${rows * T}`, role: 'img', 'aria-label': opts.label });
  svg.append(s('title', {}, opts.label));
  for (const [c, r, iso] of TILES) {
    const d = byIso.get(iso);
    const t = d ? 0.18 + 0.82 * Math.sqrt(d.count / max) : 0;
    const g = s('g', { class: 'tile' + (d ? ' on' : '') });
    g.append(s('rect', { x: c * T + G / 2, y: r * T + G / 2, width: T - G, height: T - G, rx: 3, fill: d ? lerp(t) : 'var(--wm-empty)', stroke: iso === opts.home ? 'var(--highlight-ink)' : 'none', 'stroke-width': iso === opts.home ? 2 : 0 }));
    if (d) g.append(s('text', { x: c * T + T / 2, y: r * T + T / 2 + 3.5, 'text-anchor': 'middle', style: `font-size:9px;fill:${t > 0.5 ? '#FFFFFF' : '#2D3142'}` }, iso));
    if (d) g.append(s('title', {}, `${d.name}`));
    svg.append(g);
  }
  return svg;
}
