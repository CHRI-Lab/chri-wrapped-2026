// Emoji-of-the-year game logic.
import { shuffle } from '../dom';
import type { Handwritten, Research } from '../../types';

export interface EmojiItem { name: string; char: string | null }
export const EMOJI_POINTS = 4;

const key = (e: EmojiItem) => e.char ?? `:${e.name}:`;

/** Podium (top 3) and 6 unique options: top 3 + the signature + distractors. */
export function emojiGame(chat: Research['chat'], cfg: Handwritten['emoji'], seed = 13): { podium: EmojiItem[]; options: EmojiItem[]; answer: EmojiItem; fromData: boolean } {
  const asItem = (c: string): EmojiItem => ({ name: c, char: c });
  const fromData = !!chat && chat.emoji.length >= 3;
  let podium: EmojiItem[];
  let pool: EmojiItem[];
  if (fromData) {
    const sorted = chat!.emoji.slice().sort((a, b) => b.count - a.count);
    podium = sorted.slice(0, 3).map((e) => ({ name: e.name, char: e.char }));
    pool = [...podium, asItem(cfg.signature), ...cfg.distractors.map(asItem)];
  } else {
    podium = cfg.fallbackPodium.map(asItem);
    pool = [...podium, ...cfg.fallbackOptions.map(asItem), asItem(cfg.signature), ...cfg.distractors.map(asItem)];
  }
  const seen = new Set<string>();
  const options: EmojiItem[] = [];
  for (const e of pool) { const k = key(e); if (!seen.has(k)) { seen.add(k); options.push(e); } if (options.length === 6) break; }
  return { podium, options: shuffle(options, seed), answer: podium[0], fromData };
}

export const emojiKey = key;
export const emojiPoints = (picked: EmojiItem, answer: EmojiItem): number => (key(picked) === key(answer) ? EMOJI_POINTS : 0);
