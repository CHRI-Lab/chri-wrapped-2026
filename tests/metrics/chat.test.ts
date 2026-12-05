import { describe, it, expect } from 'vitest';
import { chatEdges, emojiCounts, mostLoved, sharers, isShared, topicWord, type ChannelData, type SlackMsg } from '../../scripts/lib/chat';

const T0 = Date.parse('2026-03-01T00:00:00Z') / 1000;
const ts = (i: number) => String(T0 + i);
// Slack ids: UW = Wafa (excluded), UA/UB/UC lab members, UX not a member
const scope = {
  slackToMember: new Map([['UW', 'wafa'], ['UA', 'ana'], ['UB', 'ben'], ['UC', 'cy']]),
  excluded: new Set(['wafa']),
  fromTs: Date.parse('2026-01-01T00:00:00Z') / 1000,
  toTs: Date.parse('2026-12-31T00:00:00Z') / 1000,
};
const msg = (i: number, user: string, extra: Partial<SlackMsg> = {}): SlackMsg => ({ ts: ts(i), user, text: '', ...extra });

const parent = msg(1, 'UA', { reply_count: 3, thread_ts: ts(1), reactions: [{ name: 'tada', users: ['UB', 'UA', 'UX', 'UW'] }] });
const channel: ChannelData = {
  id: 'C1', name: 'general',
  messages: [
    parent,
    msg(2, 'UB', { text: 'thanks <@UC> and <@UA|ana> and <@UW>' }),
    msg(3, 'UX', { text: 'hello', reactions: [{ name: '+1', users: ['UA'] }] }),
    msg(4, 'UC', { text: 'old', reactions: [{ name: 'fire', users: ['UB'] }], ts: String(Date.parse('2025-06-01T00:00:00Z') / 1000) }),
    msg(6, 'UB', { thread_ts: ts(1), subtype: 'thread_broadcast' }),     // broadcast reply also in history: counted once via replies
  ],
  replies: {
    [ts(1)]: [parent, msg(5, 'UB', { thread_ts: ts(1) }), msg(6, 'UB', { thread_ts: ts(1) }), msg(7, 'UA', { thread_ts: ts(1) }), msg(8, 'UW', { thread_ts: ts(1) }), msg(9, 'UC', { thread_ts: ts(1), reactions: [{ name: 'robot_face', users: ['UA'] }] })],
  },
};

describe('chat edges', () => {
  const edges = Object.fromEntries(chatEdges([channel], scope).map((e) => [`${e.a}-${e.b}`, e.count]));
  it('counts replies (A–B), reactions (A–B) and mentions (A–B) between lab members', () => {
    // ana–ben: reaction on parent (1) + two replies by ben in ana's thread (2) + mention (1)
    expect(edges['ana-ben']).toBe(4);
    // ana–cy: cy replies in ana's thread (1) + ana reacts to cy's reply (1)
    expect(edges['ana-cy']).toBe(2);
    // ben–cy: mention only (the 2025 reaction is outside the window)
    expect(edges['ben-cy']).toBe(1);
  });
  it('drops self-interactions, non-members and the excluded member', () => {
    expect(Object.keys(edges).some((k) => k.includes('wafa'))).toBe(false);
    expect(Object.keys(edges).sort()).toEqual(['ana-ben', 'ana-cy', 'ben-cy']);
  });
});

describe('emoji', () => {
  it('counts text emoji once per message, plus reactions, by lab members only; custom emoji as names', () => {
    const ch: ChannelData = { id: 'C', name: 'c', replies: {}, messages: [
      msg(1, 'UA', { text: 'yay :tada: :tada: 🎉 :partyparrot: 🦾', reactions: [{ name: 'tada', users: ['UB', 'UX'] }, { name: '+1::skin-tone-3', users: ['UC'] }] }),
      msg(2, 'UX', { text: ':fire: :fire: :fire:' }),
    ] };
    const e = emojiCounts([ch], scope);
    // :tada: :tada: 🎉 in one message counts once, plus one reaction from a member (UX is not one)
    expect(e[0]).toEqual({ name: 'tada', char: '🎉', count: 2 });
    expect(e.find((x) => x.name === 'partyparrot')).toEqual({ name: 'partyparrot', char: null, count: 1 });
    expect(e.find((x) => x.char === '👍')?.count).toBe(1);
    expect(e.find((x) => x.char === '🦾')?.count).toBe(1);
    expect(e.find((x) => x.name === 'fire')).toBeUndefined();
  });

  it("skips emoji in a recurring announcement header but counts the rest of the message", () => {
    const seminar = (i: number, title: string, body: string) => msg(i, 'UB', { text: `✨ HCI Seminar Series: ${title} ✨\n${body}` });
    const ch: ChannelData = { id: 'C', name: 'c', replies: {}, messages: [
      seminar(1, 'Talk one', 'Join us 🙂'), seminar(2, 'Talk two', 'Snacks provided'), seminar(3, 'Talk three', 'See you there'),
      msg(4, 'UA', { text: '✨ new robot day ✨' }),        // not a template: counts once
      msg(5, 'UC', { text: 'Wafa counts too 🎉' }),
      msg(6, 'UW', { text: 'congrats all 🎉' }),             // Wafa is a lab member here (only the conversation layer excludes her)
    ] };
    const e = emojiCounts([ch], scope);
    expect(e.find((x) => x.char === '✨')?.count).toBe(1);
    expect(e.find((x) => x.char === '🙂')?.count).toBe(1);
    expect(e.find((x) => x.char === '🎉')?.count).toBe(2);
  });
});

describe('most-loved moments', () => {
  const ch: ChannelData = { id: 'C9', name: 'general', replies: {}, messages: [
    msg(1, 'UA', { reactions: [{ name: 'tada', count: 10 }, { name: 'heart', count: 5 }, { name: '+1::skin-tone-2', count: 3 }, { name: '+1::skin-tone-4', count: 4 }] }),
    msg(2, 'UX', { text: 'Congratulations <@UB> on the award!', reactions: [{ name: 'clapclap', count: 30 }] }),   // celebrates a member
    msg(3, 'UX', { text: 'Room booking reminder', reactions: [{ name: 'eyes', count: 50 }] }),                       // not a lab post
    msg(4, 'UB', { reactions: [] }),
    msg(5, 'UC', { thread_ts: ts(1), reactions: [{ name: 'tada', count: 99 }] }),                                    // a reply, not a post
  ] };
  const m = mostLoved([ch], scope);
  it('sums all reactions (skin tones merged) on lab posts and posts celebrating a member', () => {
    expect(m.map((x) => x.total)).toEqual([30, 22]);
    expect(m[1].top).toEqual([{ name: 'tada', char: '🎉' }, { name: '+1', char: '👍' }]);
    expect(m[0].top).toEqual([{ name: 'clapclap', char: null }]);
    expect(m[0].month).toBe('Mar');
  });
  it('stores no message text', () => {
    expect(JSON.stringify(m)).not.toMatch(/Congratulations|award/);
  });
});

describe('sharers', () => {
  const long = 'EEG '.repeat(60);
  const ch: ChannelData = { id: 'C', name: 'c', replies: {}, messages: [
    msg(1, 'UA', { text: 'Workshop on EEG: <https://example.org|link>' }),
    msg(2, 'UA', { text: 'EEG paper', files: [{}] }),
    msg(3, 'UA', { text: long }),
    msg(4, 'UB', { text: 'new robots paper <https://example.org/robots>' }),
    msg(5, 'UB', { text: 'ok' }),                                             // short, no link: not shared
    msg(6, 'UB', { text: '<https://x.org> reply', thread_ts: ts(1) }),         // reply: not shared
    msg(7, 'UC', { text: 'has joined the channel', subtype: 'channel_join' }), // join: not shared
    msg(8, 'UW', { text: 'https://wafa.example a lot of links' }),             // excluded member
    msg(9, 'UW', { text: 'https://wafa.example again' }),
  ] };
  it('only counts top-level posts with a link, a file, or ≥200 characters', () => {
    expect(isShared(msg(1, 'UA', { text: 'ok' }))).toBe(false);
    expect(isShared(msg(1, 'UA', { text: 'x'.repeat(200) }))).toBe(true);
    expect(isShared(msg(1, 'UA', { files: [{}] }))).toBe(true);
    expect(isShared(msg(2, 'UA', { text: 'https://a.b', thread_ts: ts(1) }))).toBe(false);
  });
  it('ranks sharers, excluding Wafa, with a topic word keeping acronyms', () => {
    expect(sharers([ch], scope)).toEqual([{ memberId: 'ana', topic: 'EEG', count: 3 }, { memberId: 'ben', topic: 'robot', count: 1 }]);
  });
  it('topic word ignores chat filler', () => {
    expect(topicWord(['Thanks everyone, see the haptics demo', 'haptics again!'])).toBe('haptics');
  });
});
