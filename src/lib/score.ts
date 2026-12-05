// Running score across all games. Persisted in localStorage (best effort).
export interface GameScore { score: number; max: number; done: boolean }
const KEY = 'chri-wrapped-2026:scores';
const listeners = new Set<() => void>();
let state: Record<string, GameScore> = load();

function load(): Record<string, GameScore> {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode etc. */ }
}

/** Register a game's max points (idempotent). */
export function registerGame(id: string, max: number): void {
  const prev = state[id];
  if (!prev || prev.max !== max) state[id] = { score: prev?.score ?? 0, max, done: prev?.done ?? false };
}
export function setScore(id: string, score: number, done = true): void {
  const max = state[id]?.max ?? score;
  state[id] = { score: Math.max(0, Math.min(score, max)), max, done };
  save(); listeners.forEach((f) => f());
}
export function getScore(id: string): GameScore | undefined { return state[id]; }
export function totals(s: Record<string, GameScore> = state): { score: number; max: number; played: number; games: number } {
  const vals = Object.values(s);
  return { score: vals.reduce((a, g) => a + g.score, 0), max: vals.reduce((a, g) => a + g.max, 0), played: vals.filter((g) => g.done).length, games: vals.length };
}
export function onScore(f: () => void): () => void { listeners.add(f); return () => listeners.delete(f); }
export function resetScores(): void { for (const k of Object.keys(state)) state[k] = { ...state[k], score: 0, done: false }; save(); listeners.forEach((f) => f()); }
export function allScores(): Record<string, GameScore> { return state; }
