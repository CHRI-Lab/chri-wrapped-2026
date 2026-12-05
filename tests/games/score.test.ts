import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('running score', () => {
  beforeEach(() => {
    vi.resetModules();
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } });
  });
  it('totals registered games and clamps to max', async () => {
    const s = await import('../../src/lib/score');
    s.registerGame('a', 20); s.registerGame('b', 5); s.registerGame('c', 3);
    s.setScore('a', 14); s.setScore('b', 9); // clamps to 5
    expect(s.totals()).toEqual({ score: 19, max: 28, played: 2, games: 3 });
  });
  it('persists across reloads', async () => {
    let s = await import('../../src/lib/score');
    s.registerGame('a', 10); s.setScore('a', 7);
    vi.resetModules();
    s = await import('../../src/lib/score');
    expect(s.getScore('a')).toEqual({ score: 7, max: 10, done: true });
  });
  it('survives a throwing localStorage', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    const s = await import('../../src/lib/score');
    s.registerGame('x', 2); s.setScore('x', 2);
    expect(s.totals().score).toBe(2);
  });
  it('totals() works on a plain record', async () => {
    const s = await import('../../src/lib/score');
    expect(s.totals({ g: { score: 1, max: 2, done: false } })).toEqual({ score: 1, max: 2, played: 0, games: 1 });
  });
});
