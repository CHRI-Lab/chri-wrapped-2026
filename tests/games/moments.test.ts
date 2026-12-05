import { describe, it, expect } from 'vitest';
import H from '../../content/2026.json';
import sample from '../../content/research.sample.json';
import { rankWithTies, momentRows } from '../../src/lib/games/moments';
import type { Handwritten, Research } from '../../src/types';

describe('most-loved moments', () => {
  it('ranks ties with "=" and skips the next ranks', () => {
    expect(rankWithTies([60, 59, 59, 57, 45, 45, 45, 41, 34, 33]).map((r) => `${r.rank}${r.tie ? '=' : ''}`))
      .toEqual(['1', '2=', '2=', '4', '5=', '5=', '5=', '8', '9', '10']);
  });

  it('uses the hand-written list when there is no chat data, with custom emoji mapped', () => {
    const R = { ...structuredClone(sample), chat: null } as unknown as Research;
    const rows = momentRows(H as unknown as Handwritten, R);
    expect(rows).toHaveLength(10);
    expect(rows[0].headline).toBe('Sarah becomes Dr Schömbs');
    const chi = rows.find((r) => r.headline.includes('CHI'))!;
    expect(chi.rank).toBe(2); expect(chi.tie).toBe(true);
    expect(chi.emoji[0]).toEqual({ name: 'clapclap', char: '👏' });
  });

  it('prefers chat moments that have headlines, and never shows one without', () => {
    const Hx = structuredClone(H) as unknown as Handwritten;
    Hx.moments.headlines = { '1.1': 'A', '2.2': 'B', '3.3': 'C' };
    const R = structuredClone(sample) as unknown as Research;
    R.chat!.moments = [
      { ts: '1.1', channel: 'C1', month: 'Jan', total: 9, top: [{ name: 'tada', char: '🎉' }] },
      { ts: '2.2', channel: 'C1', month: 'Feb', total: 12, top: [] },
      { ts: '3.3', channel: 'C1', month: 'Mar', total: 5, top: [] },
      { ts: '4.4', channel: 'C1', month: 'Apr', total: 99, top: [] },   // no headline written: hidden
    ];
    expect(momentRows(Hx, R).map((r) => r.headline)).toEqual(['B', 'A', 'C']);
  });
});
