// Newsroom game logic: "after Wafa, who shared the most?"
import { shuffle } from '../dom';

export const NEWSROOM_POINTS = 4;

export function newsroomCandidates(sharers: { memberId: string; topic?: string }[], seed = 14): { candidates: string[]; answer: string | null } {
  if (sharers.length < 4) return { candidates: [], answer: null };
  return { candidates: shuffle(sharers.slice(0, 4).map((s) => s.memberId), seed), answer: sharers[0].memberId };
}

export function oneLiner(topic: string, templates: string[], i: number): string {
  const t = templates[i % Math.max(1, templates.length)] ?? 'The lab\'s {topic} correspondent';
  return t.replace(/\{topic\}/g, topic);
}
