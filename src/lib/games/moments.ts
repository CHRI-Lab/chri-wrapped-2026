// "Most-loved moments": the year's most-reacted lab posts, with our own headlines (never message text).
import type { Handwritten, Research } from '../../types';

export interface MomentRow { rank: number; tie: boolean; headline: string; month: string; total: number; emoji: { char: string | null; name: string }[] }

/** Standard competition ranking: 60, 59, 59, 57 → 1, 2=, 2=, 4. Input must be sorted descending. */
export function rankWithTies(totals: number[]): { rank: number; tie: boolean }[] {
  return totals.map((t, i) => {
    const rank = totals.indexOf(t) + 1;
    const tie = totals.filter((x) => x === t).length > 1;
    return { rank, tie };
  });
}

/** Rows from chat data when it has headlines written for it, otherwise the hand-written fallback. */
export function momentRows(H: Handwritten, R: Research): MomentRow[] {
  const fromChat = (R.chat?.moments ?? [])
    .filter((m) => H.moments.headlines[m.ts])
    .map((m) => ({ headline: H.moments.headlines[m.ts], month: m.month, total: m.total, emoji: m.top }));
  const base = fromChat.length >= 3
    ? fromChat
    : H.moments.fallback.map((m) => ({ headline: m.headline, month: m.month, total: m.total, emoji: m.emoji.map((e) => (e.startsWith(':') ? { char: null, name: e.slice(1, -1) } : { char: e, name: e })) }));
  // custom emoji with a known look-alike (e.g. :clapclap: → 👏) render as that character
  for (const m of base) m.emoji = m.emoji.map((e) => (e.char ? e : { name: e.name, char: H.emoji.custom?.[e.name] ?? null }));
  const sorted = base.slice().sort((a, b) => b.total - a.total).slice(0, 10);
  const ranks = rankWithTies(sorted.map((m) => m.total));
  return sorted.map((m, i) => ({ ...m, ...ranks[i] }));
}
