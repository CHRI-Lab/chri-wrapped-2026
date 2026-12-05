// Canvas-drawn "lab member score card" (PNG download). No network: the logo is a bundled asset.
import type { GameScore } from './score';

export const GAME_LABELS: Record<string, string> = {
  'guess-month': 'Guess the month',
  wordle: 'Lab Wordle',
  'match-paper': 'Who cited it?',
  participants: 'How many people we met',
  hall: 'Citation hall of fame',
  twin: 'Find our twin lab',
  emoji: 'Emoji of the year',
  newsroom: 'The newsroom',
  crossword: 'The Sunday Mini',
};
export const gameLabel = (id: string): string => GAME_LABELS[id] ?? id.replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** A light-hearted verdict, in the language of peer review. */
export function verdict(score: number, max: number): string {
  if (max <= 0 || score <= 0) return 'Under review';
  const p = score / max;
  if (p >= 0.9) return 'Best Paper material';
  if (p >= 0.7) return 'Honourable Mention';
  if (p >= 0.45) return 'Accepted with minor revisions';
  return 'Revise & resubmit';
}

export interface CardData { masthead: string; tagline: string; scores: Record<string, GameScore>; date: Date; name?: string }

let logo: HTMLImageElement | null = null;
function loadLogo(src: string): Promise<HTMLImageElement | null> {
  if (logo?.complete) return Promise.resolve(logo);
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { logo = img; res(img); };
    img.onerror = () => res(null);
    img.src = src;
  });
}

export async function drawScoreCard(canvas: HTMLCanvasElement, d: CardData, logoSrc: string): Promise<void> {
  const W = 1080, H = 1350;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return;
  try { await (document as Document & { fonts?: FontFaceSet }).fonts?.ready; } catch { /* ignore */ }
  const img = await loadLogo(logoSrc);
  const serif = "'Newsreader', Georgia, serif", mono = "'JetBrains Mono', Menlo, monospace";
  const ids = Object.keys(d.scores);
  const total = ids.reduce((a, k) => a + d.scores[k].score, 0);
  const max = ids.reduce((a, k) => a + d.scores[k].max, 0);

  c.fillStyle = '#1A1E26'; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#7A9DB8'); g.addColorStop(1, '#85AD96');
  c.fillStyle = g; c.fillRect(0, 0, W, 14);
  // paper card
  c.fillStyle = '#F5F0E6'; roundRect(c, 60, 70, W - 120, H - 140, 18); c.fill();
  if (img) c.drawImage(img, 100, 110, 84, 84);
  c.fillStyle = '#46667E'; c.font = `600 24px ${mono}`; c.textBaseline = 'alphabetic';
  c.fillText(d.masthead.toUpperCase(), img ? 204 : 100, 148);
  c.fillStyle = '#5E6472'; c.font = `400 22px ${mono}`;
  c.fillText(d.tagline, img ? 204 : 100, 182);
  // the player's name (optional) replaces "Lab member", shrunk to fit the card
  const title = d.name?.trim() || 'Lab member';
  let size = 76;
  c.fillStyle = '#2D3142'; c.font = `500 ${size}px ${serif}`;
  while (c.measureText(title).width > W - 200 && size > 34) { size -= 4; c.font = `500 ${size}px ${serif}`; }
  c.fillText(title, 100, 310);
  c.font = `italic 500 76px ${serif}`; c.fillStyle = '#46667E';
  c.fillText('score card', 100, 390);
  // total
  c.fillStyle = '#2D3142'; c.font = `500 170px ${serif}`;
  const tStr = String(total);
  c.fillText(tStr, 100, 580);
  const tw = c.measureText(tStr).width;
  c.font = `400 54px ${serif}`; c.fillStyle = '#5E6472';
  c.fillText(` / ${max}`, 100 + tw, 580);
  c.fillStyle = '#B8441A'; c.font = `600 26px ${mono}`;
  c.fillText(verdict(total, max).toUpperCase(), 100, 636);
  // rows
  const rowH = Math.min(62, Math.floor((H - 200 - 700) / Math.max(1, ids.length)));
  const rowFont = Math.min(34, rowH - 18);
  let y = 700 + Math.round(rowH * 0.62);
  c.strokeStyle = '#D9D1C1'; c.lineWidth = 2;
  for (const id of ids) {
    const s = d.scores[id];
    c.beginPath(); c.moveTo(100, y - rowH * 0.62); c.lineTo(W - 100, y - rowH * 0.62); c.stroke();
    c.fillStyle = '#2D3142'; c.font = `400 ${rowFont}px ${serif}`;
    c.fillText(gameLabel(id), 100, y);
    c.font = `600 ${Math.min(28, rowFont - 4)}px ${mono}`; c.textAlign = 'right';
    c.fillStyle = s.done ? '#2D3142' : '#5E6472';
    c.fillText(s.done ? `${s.score} / ${s.max}` : `– / ${s.max}`, W - 100, y);
    c.textAlign = 'left';
    y += rowH;
  }
  c.beginPath(); c.moveTo(100, y - rowH * 0.62); c.lineTo(W - 100, y - rowH * 0.62); c.stroke();
  c.fillStyle = '#5E6472'; c.font = `400 22px ${mono}`;
  c.fillText(d.date.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }), 100, H - 110);
  c.textAlign = 'right'; c.fillText('🦾', W - 100, H - 110); c.textAlign = 'left';
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  const go = (url: string, revoke: boolean) => {
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.append(a); a.click(); a.remove();
    if (revoke) setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  if (canvas.toBlob) canvas.toBlob((b) => { if (b) go(URL.createObjectURL(b), true); else go(canvas.toDataURL('image/png'), false); }, 'image/png');
  else go(canvas.toDataURL('image/png'), false);
}

/** Safe file name from the player's name: "chri-lab-wrapped-2026-ada-lovelace.png". */
export function cardFilename(name?: string): string {
  const slug = (name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `chri-lab-wrapped-2026-${slug || 'score-card'}.png`;
}
