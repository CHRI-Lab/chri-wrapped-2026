import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { emojiGame, emojiKey, emojiPoints } from '../../src/lib/games/emoji';
import { newsroomCandidates, oneLiner } from '../../src/lib/games/newsroom';
import type { Handwritten, Research } from '../../src/types';

const H: Handwritten = JSON.parse(fs.readFileSync('content/2026.json', 'utf8'));
const chat: NonNullable<Research['chat']> = {
  window: ['2026-01-01', '2026-12-01'], nodes: [], edges: [], sharers: [],
  emoji: [{ name: 'fire', char: '🔥', count: 5 }, { name: 'tada', char: '🎉', count: 50 }, { name: 'partyparrot', char: null, count: 30 }, { name: 'smile', char: '😄', count: 20 }],
};

describe('emoji of the year', () => {
  it('builds 6 unique options with the top 3 and the signature', () => {
    const g = emojiGame(chat, H.emoji);
    expect(g.options).toHaveLength(6);
    expect(new Set(g.options.map(emojiKey)).size).toBe(6);
    expect(g.options.map(emojiKey)).toContain('🦾');
    for (const p of g.podium) expect(g.options.map(emojiKey)).toContain(emojiKey(p));
    expect(g.podium.map(emojiKey)).toEqual(['🎉', ':partyparrot:', '😄']);
    expect(emojiPoints(g.answer, g.podium[0])).toBe(4);
  });
  it('still gives 6 unique options when the signature is in the top 3', () => {
    const g = emojiGame({ ...chat, emoji: [{ name: 'mechanical_arm', char: '🦾', count: 99 }, ...chat.emoji] }, H.emoji);
    expect(new Set(g.options.map(emojiKey)).size).toBe(6);
  });
  it('falls back to the handwritten podium without chat data', () => {
    const g = emojiGame(null, H.emoji);
    expect(g.fromData).toBe(false);
    expect(g.podium.map(emojiKey)).toEqual(H.emoji.fallbackPodium);
    expect(new Set(g.options.map(emojiKey))).toEqual(new Set(H.emoji.fallbackOptions));
  });
});

describe('newsroom', () => {
  it('needs 4 sharers and always includes the top one', () => {
    expect(newsroomCandidates([{ memberId: 'a', topic: 'x' }]).answer).toBeNull();
    const s = ['a', 'b', 'c', 'd', 'e'].map((m) => ({ memberId: m, topic: 't' }));
    const r = newsroomCandidates(s);
    expect(r.answer).toBe('a');
    expect(new Set(r.candidates)).toEqual(new Set(['a', 'b', 'c', 'd']));
  });
  it('fills the template', () => {
    expect(oneLiner('EEG', H.newsroom.templates, 0)).toBe("The lab's EEG correspondent");
  });
});
