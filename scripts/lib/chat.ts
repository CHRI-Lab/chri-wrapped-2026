// Pure chat-layer metrics. Inputs are raw Slack messages; outputs are aggregates only (never message text).
import { tokensWithSurface } from './text';

export interface SlackReaction { name: string; users?: string[]; count?: number }
export interface SlackMsg {
  ts: string; user?: string; text?: string; thread_ts?: string; subtype?: string;
  reactions?: SlackReaction[]; files?: unknown[]; reply_count?: number; bot_id?: string;
}
export interface ChannelData { id: string; name: string; messages: SlackMsg[]; replies: Record<string, SlackMsg[]> }

export interface ChatScope {
  slackToMember: Map<string, string>;   // Slack user id -> member id (lab members only)
  excluded: Set<string>;                // member ids left out of the conversation layer (e.g. Wafa)
  fromTs: number; toTs: number;         // unix seconds window
}

const pk = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const inWindow = (m: SlackMsg, s: ChatScope) => { const t = Number(m.ts); return t >= s.fromTs && t <= s.toTs; };
const isTopLevel = (m: SlackMsg) => !m.thread_ts || m.thread_ts === m.ts;
const MENTION = /<@([UW][A-Z0-9]+)(?:\|[^>]*)?>/g;

/** Undirected interaction counts between lab members: replies, reactions and mentions. */
export function chatEdges(channels: ChannelData[], s: ChatScope): { a: string; b: string; count: number }[] {
  const counts = new Map<string, number>();
  const edge = (u1?: string, u2?: string) => {
    if (!u1 || !u2) return;
    const a = s.slackToMember.get(u1), b = s.slackToMember.get(u2);
    if (!a || !b || a === b || s.excluded.has(a) || s.excluded.has(b)) return;
    const k = pk(a, b); counts.set(k, (counts.get(k) ?? 0) + 1);
  };
  const reactionsAndMentions = (m: SlackMsg) => {
    for (const r of m.reactions ?? []) for (const u of r.users ?? []) edge(m.user, u);
    for (const mm of (m.text ?? '').matchAll(MENTION)) edge(m.user, mm[1]);
  };
  for (const ch of channels) {
    for (const m of ch.messages) {
      if (!isTopLevel(m) || !inWindow(m, s)) continue;      // thread replies are handled from `replies`
      reactionsAndMentions(m);
      for (const r of ch.replies[m.ts] ?? []) {
        if (r.ts === m.ts || !inWindow(r, s)) continue;        // replies list starts with the parent
        edge(m.user, r.user);                                   // B replies in a thread started by A
        reactionsAndMentions(r);
      }
    }
  }
  return [...counts].map(([k, count]) => { const [a, b] = k.split('|'); return { a, b, count }; })
    .sort((x, y) => y.count - x.count || pk(x.a, x.b).localeCompare(pk(y.a, y.b)));
}

// ------------------------------------------------------------------ emoji
export const EMOJI: Record<string, string> = {
  slightly_smiling_face: '🙂', smile: '😄', smiley: '😃', grinning: '😀', grin: '😁', joy: '😂', laughing: '😆', satisfied: '😆', blush: '😊', wink: '😉',
  heart: '❤️', heart_eyes: '😍', tada: '🎉', clap: '👏', '+1': '👍', thumbsup: '👍', '-1': '👎', thumbsdown: '👎', fire: '🔥', raised_hands: '🙌',
  pray: '🙏', eyes: '👀', muscle: '💪', mechanical_arm: '🦾', robot_face: '🤖', robot: '🤖', rocket: '🚀', '100': '💯', white_check_mark: '✅',
  heavy_check_mark: '✔️', star_struck: '🤩', partying_face: '🥳', sob: '😭', thinking_face: '🤔', wave: '👋', sparkles: '✨', star: '⭐',
  trophy: '🏆', mortar_board: '🎓', champagne: '🍾', coffee: '☕', cake: '🍰', birthday: '🎂', sunglasses: '😎', sweat_smile: '😅',
  rolling_on_the_floor_laughing: '🤣', ok_hand: '👌', handshake: '🤝', bulb: '💡', brain: '🧠', books: '📚', memo: '📝', point_up: '☝️',
  point_right: '👉', confetti_ball: '🎊', balloon: '🎈', smiling_face_with_3_hearts: '🥰', hugging_face: '🤗', hugs: '🤗', slightly_frowning_face: '🙁',
  upside_down_face: '🙃', saluting_face: '🫡', melting_face: '🫠', exploding_head: '🤯', see_no_evil: '🙈', heart_hands: '🫶', purple_heart: '💜',
  blue_heart: '💙', green_heart: '💚', yellow_heart: '💛', orange_heart: '🧡', white_heart: '🤍', black_heart: '🖤', gift: '🎁', sports_medal: '🏅',
  first_place_medal: '🥇', pizza: '🍕', relaxed: '☺️', innocent: '😇', star2: '🌟', boom: '💥', zap: '⚡', muscle_tone: '💪', bow: '🙇',
  raised_hand: '✋', v: '✌️', crossed_fingers: '🤞', face_with_rolling_eyes: '🙄', grimacing: '😬', scream: '😱', cry: '😢', open_mouth: '😮',
  hushed: '😯', astonished: '😲', flushed: '😳', nerd_face: '🤓', cowboy_hat_face: '🤠', clown_face: '🤡', ghost: '👻', skull: '💀', alien: '👽',
  dart: '🎯', bell: '🔔', calendar: '📆', pushpin: '📌', link: '🔗', computer: '💻', microscope: '🔬', chart_with_upwards_trend: '📈', mega: '📣',
  loudspeaker: '📢', sun_with_face: '🌞', sunny: '☀️', rainbow: '🌈', seedling: '🌱', palm_tree: '🌴', beers: '🍻', beer: '🍺', wine_glass: '🍷',
  doughnut: '🍩', cookie: '🍪', ice_cream: '🍨', airplane: '✈️', earth_asia: '🌏', smiling_imp: '😈', thumbs_up: '👍',
};
const CHAR_TO_NAME: Record<string, string> = Object.fromEntries(Object.entries(EMOJI).reverse().map(([n, c]) => [c, n]));
const PICTO = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*)/gu;
const COLON = /:([a-z0-9_+\-']+)(?:::skin-tone-\d)?:/g;

/** Key for a message's announcement template: its author plus the first three words of its first line. */
export function templateKey(m: SlackMsg): string | null {
  const first = (m.text ?? '').split('\n')[0].replace(/<[^>]*>/g, ' ').replace(COLON, ' ').toLowerCase();
  const words = first.match(/[a-z]{2,}/g) ?? [];
  return m.user && words.length >= 2 ? `${m.user}|${words.slice(0, 3).join(' ')}` : null;
}
export const TEMPLATE_MIN_REPEATS = 3;

/**
 * Emoji used by lab members (Wafa included) in their message text and reactions.
 * - Text: each emoji counts at most once per message.
 * - Templates: emoji on the first line of a recurring announcement (same author, same first three words,
 *   ≥ TEMPLATE_MIN_REPEATS times, e.g. the ✨ in seminar headers) are not counted.
 * Custom emoji keep their name, with char null.
 */
export function emojiCounts(channels: ChannelData[], s: Pick<ChatScope, 'slackToMember' | 'fromTs' | 'toTs'>): { name: string; char: string | null; count: number }[] {
  const counts = new Map<string, { name: string; char: string | null; count: number }>();
  const bump = (name: string, char: string | null) => {
    const key = char ? char.replace(/️/g, '') : `:${name}`;
    const r = counts.get(key) ?? { name, char, count: 0 }; r.count++; counts.set(key, r);
  };
  const member = (u?: string) => !!u && s.slackToMember.has(u);
  const all: SlackMsg[] = [];
  const seen = new Set<string>();
  for (const ch of channels) {
    for (const m of [...ch.messages, ...Object.values(ch.replies).flat()]) {
      const k = `${ch.id}:${m.ts}`; if (!seen.has(k)) { seen.add(k); all.push(m); }
    }
  }
  const tplCount = new Map<string, number>();
  for (const m of all) { const k = templateKey(m); if (k) tplCount.set(k, (tplCount.get(k) ?? 0) + 1); }
  const textEmoji = (text: string): { name: string; char: string | null }[] => {
    const out: { name: string; char: string | null }[] = [];
    for (const mm of text.matchAll(COLON)) { const n = mm[1].replace(/^thumbsup$/, '+1'); out.push({ name: n, char: EMOJI[n] ?? null }); }
    for (const mm of text.replace(COLON, ' ').matchAll(PICTO)) { const c = mm[1]; out.push({ name: CHAR_TO_NAME[c] ?? CHAR_TO_NAME[c.replace(/️/g, '')] ?? c, char: c }); }
    return out;
  };
  const keyOf = (e: { name: string; char: string | null }) => (e.char ? e.char.replace(/️/g, '') : `:${e.name}`);
  for (const m of all) {
    if (Number(m.ts) < s.fromTs || Number(m.ts) > s.toTs) continue;
    if (member(m.user)) {
      const raw = (m.text ?? '').replace(/<[^>]*>/g, ' ');
      const tk = templateKey(m);
      const isTemplate = !!tk && (tplCount.get(tk) ?? 0) >= TEMPLATE_MIN_REPEATS;
      const [firstLine, ...rest] = raw.split('\n');
      const header = new Set(isTemplate ? textEmoji(firstLine).map(keyOf) : []);
      const once = new Map<string, { name: string; char: string | null }>();
      for (const e of textEmoji(isTemplate ? rest.join('\n') : raw)) once.set(keyOf(e), e);
      for (const e of textEmoji(firstLine)) if (isTemplate && !header.has(keyOf(e))) once.set(keyOf(e), e);
      for (const e of once.values()) bump(e.name, e.char);
    }
    for (const r of m.reactions ?? []) {
      const n = r.name.replace(/::skin-tone-\d$/, '');
      for (const u of r.users ?? []) if (member(u)) bump(n, EMOJI[n] ?? null);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------ most-loved moments
const CELEBRATE = /congrat|welcome|well done|bravo|huge news|good news|proud|:tada:|🎉|🥳|:partying_face:/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The year's most-reacted lab posts: top-level posts by a lab member, or posts that @-mention a member
 * together with a congratulation or welcome. Total = every reaction (all emoji and skin tones summed).
 * Returns only ts, channel, month, total and the top 2 emoji — never message text.
 */
export function mostLoved(channels: ChannelData[], s: Pick<ChatScope, 'slackToMember' | 'fromTs' | 'toTs'>, top = 10): { ts: string; channel: string; month: string; total: number; top: { name: string; char: string | null }[] }[] {
  const out: { ts: string; channel: string; month: string; total: number; top: { name: string; char: string | null }[] }[] = [];
  for (const ch of channels) {
    for (const m of ch.messages) {
      if (!isTopLevel(m) || m.subtype || Number(m.ts) < s.fromTs || Number(m.ts) > s.toTs) continue;
      const byMember = !!m.user && s.slackToMember.has(m.user);
      const mentionsMember = [...(m.text ?? '').matchAll(MENTION)].some((mm) => s.slackToMember.has(mm[1]));
      if (!byMember && !(mentionsMember && CELEBRATE.test(m.text ?? ''))) continue;
      const per = new Map<string, number>();
      for (const r of m.reactions ?? []) {
        const n = r.name.replace(/::skin-tone-\d$/, '');
        per.set(n, (per.get(n) ?? 0) + (r.count ?? r.users?.length ?? 0));
      }
      const total = [...per.values()].reduce((a, b) => a + b, 0);
      if (!total) continue;
      const top2 = [...per].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map(([name]) => ({ name, char: EMOJI[name] ?? null }));
      out.push({ ts: m.ts, channel: ch.id, month: MONTHS[new Date(Number(m.ts) * 1000).getUTCMonth()], total, top: top2 });
    }
  }
  return out.sort((a, b) => b.total - a.total || Number(a.ts) - Number(b.ts)).slice(0, top);
}

// ------------------------------------------------------------------ sharers
const CHAT_GENERIC = new Set(['thank', 'thanks', 'everyone', 'please', 'today', 'tomorrow', 'week', 'meeting', 'link', 'join', 'welcome', 'team', 'lab', 'hello', 'hey',
  'here', 'great', 'good', 'time', 'like', 'just', 'know', 'want', 'feel', 'free', 'let', 'get', 'got', 'see', 'look', 'check', 'share', 'sharing', 'shared', 'interested',
  'anyone', 'someone', 'happy', 'nice', 'cool', 'awesome', 'reminder', 'room', 'next', 'last', 'day', 'pm', 'am', 'channel', 'message', 'post', 'slack', 'zoom', 'email',
  'http', 'https', 'www', 'com', 'org', 'edu', 'unimelb', 'pdf', 'doc', 'file', 'attached', 'attachment', 'info', 'detail', 'event', 'session', 'talk', 'note']);

/** A "shared" post: top-level, by a person (no join/leave/bot subtypes), carrying a link, a file, or ≥ 200 characters. */
export function isShared(m: SlackMsg): boolean {
  if (!isTopLevel(m) || m.bot_id) return false;
  if (m.subtype && m.subtype !== 'file_share') return false;
  const text = m.text ?? '';
  return /<https?:\/\/|https?:\/\//.test(text) || (m.files?.length ?? 0) > 0 || text.length >= 200;
}

export function stripSlack(text: string): string {
  return text.replace(/<(https?:[^|>]+)(\|([^>]*))?>/g, ' $3 ').replace(/<[@#!][^>]*>/g, ' ').replace(/:[a-z0-9_+\-']+:/g, ' ');
}

/** Most frequent topical word (by number of posts using it), keeping its most common capitalisation. */
export function topicWord(texts: string[]): string | null {
  const df = new Map<string, number>(), surf = new Map<string, Map<string, number>>();
  for (const t of texts) {
    const seen = new Set<string>();
    for (const { term, surface } of tokensWithSurface(stripSlack(t))) {
      if (CHAT_GENERIC.has(term)) continue;
      const sm = surf.get(term) ?? new Map(); sm.set(surface, (sm.get(surface) ?? 0) + 1); surf.set(term, sm);
      if (!seen.has(term)) { seen.add(term); df.set(term, (df.get(term) ?? 0) + 1); }
    }
  }
  const best = [...df].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (!best) return null;
  const forms = [...surf.get(best[0])!].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const form = forms[0][0];
  // keep acronyms (EEG), otherwise lowercase
  return /^[A-Z0-9]{2,}$/.test(form) ? form : best[0];
}

export function sharers(channels: ChannelData[], s: ChatScope, top = 5): { memberId: string; topic: string; count: number }[] {
  const by = new Map<string, string[]>();
  for (const ch of channels) for (const m of ch.messages) {
    if (Number(m.ts) < s.fromTs || Number(m.ts) > s.toTs || !isShared(m)) continue;
    const id = m.user ? s.slackToMember.get(m.user) : undefined;
    if (!id || s.excluded.has(id)) continue;
    const list = by.get(id) ?? []; list.push(m.text ?? ''); by.set(id, list);
  }
  return [...by].map(([memberId, texts]) => ({ memberId, topic: topicWord(texts) ?? 'news', count: texts.length }))
    .sort((a, b) => b.count - a.count || a.memberId.localeCompare(b.memberId)).slice(0, top);
}
