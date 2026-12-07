// Confetti bursts and fireworks for the New Year's Eve edition.
// One full-screen canvas (pointer-events: none). No-ops under prefers-reduced-motion.
import { reducedMotion } from './dom';

const COLORS = ['#FDE68A', '#FBBF24', '#F472B6', '#C084FC', '#8FB8DA', '#FFFFFF'];

interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; spin: number; rot: number; kind: 'paper' | 'spark' }

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let parts: P[] = [];
let running = false;

function ensure(): CanvasRenderingContext2D | null {
  if (ctx) return ctx;
  canvas = document.createElement('canvas');
  canvas.className = 'party-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas!.width = innerWidth * dpr; canvas!.height = innerHeight * dpr;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  ctx = canvas.getContext('2d');
  if (!ctx) return null;
  resize();
  addEventListener('resize', resize);
  return ctx;
}

function loop(): void {
  if (!ctx || !canvas) return;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life < p.max);
  for (const p of parts) {
    p.life++;
    p.vy += p.kind === 'paper' ? 0.12 : 0.05;
    p.vx *= p.kind === 'paper' ? 0.985 : 0.97;
    p.vy *= p.kind === 'paper' ? 0.985 : 0.97;
    p.x += p.vx; p.y += p.vy; p.rot += p.spin;
    const a = Math.max(0, 1 - p.life / p.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'paper') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * Math.abs(Math.cos(p.rot * 2)) + 1);
      ctx.restore();
    } else {
      ctx.shadowColor = p.color; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  ctx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(loop);
  else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
}

function start(): void { if (!running) { running = true; requestAnimationFrame(loop); } }

/** Paper confetti from a point (defaults to the top centre). */
export function confetti(x = innerWidth / 2, y = innerHeight * 0.35, n = 90): void {
  if (reducedMotion() || !ensure()) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const s = 5 + Math.random() * 8;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 110 + Math.random() * 60, size: 6 + Math.random() * 6, color: COLORS[i % COLORS.length], spin: (Math.random() - 0.5) * 0.3, rot: Math.random() * 6, kind: 'paper' });
  }
  start();
}

/** One firework: a glowing ring of sparks. */
export function firework(x: number, y: number, n = 70): void {
  if (reducedMotion() || !ensure()) return;
  const color = COLORS[Math.floor(Math.random() * (COLORS.length - 1))];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = 2.5 + Math.random() * 3.5;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 70 + Math.random() * 40, size: 1.6 + Math.random() * 1.6, color: Math.random() < 0.25 ? '#FFFFFF' : color, spin: 0, rot: 0, kind: 'spark' });
  }
  start();
}

/** A short volley of fireworks across the top of the screen. */
export function fireworksShow(count = 5, every = 380): void {
  if (reducedMotion()) return;
  for (let i = 0; i < count; i++) {
    setTimeout(() => firework(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.3)), i * every);
  }
}
