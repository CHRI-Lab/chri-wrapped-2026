// The whole issue is worth exactly 100 points with the real content.
import { describe, it, expect } from 'vitest';
import H from '../../content/2026.json';
import R from '../../content/research.json';
import { HALL_POINTS_PER_ROUND } from '../../src/lib/games/hall';
import { TWIN_POINTS } from '../../src/lib/games/twin';
import { EMOJI_POINTS } from '../../src/lib/games/emoji';
import { NEWSROOM_POINTS } from '../../src/lib/games/newsroom';
import { PARTICIPANTS_MAX_POINTS, PARTICIPANTS_CLOSE_POINTS, scoreParticipantGuess } from '../../src/lib/games/participants';
import { MATCH_POINTS_PER_PAIR, matchPoints } from '../../src/lib/games/match';
import { CROSSWORD_MAX, crosswordPoints } from '../../src/lib/games/crossword';

describe('points', () => {
  it('add up to 100 across all games', () => {
    const pairs = (R.citeMatch?.length ?? 0) >= 3 ? R.citeMatch!.length : H.matchPaper.pairs.length;
    const maxima = {
      'guess-month': H.guessMonth.length * 2,
      wordle: (H.wordle.puzzles.length + 1) * 6,
      'match-paper': pairs * MATCH_POINTS_PER_PAIR,
      participants: R.participants.gameEnabled ? PARTICIPANTS_MAX_POINTS : 0,
      hall: R.hall.length * HALL_POINTS_PER_ROUND,
      twin: R.twin ? TWIN_POINTS : 0,
      emoji: EMOJI_POINTS,
      newsroom: ((R as { chat?: { sharers?: unknown[] } | null }).chat?.sharers?.length ?? H.newsroom.sharers?.length ?? 0) >= 4 ? NEWSROOM_POINTS : 0,
      crossword: CROSSWORD_MAX,
    };
    expect(maxima).toEqual({ 'guess-month': 20, wordle: 24, 'match-paper': 12, participants: 6, hall: 9, twin: 6, emoji: 4, newsroom: 4, crossword: 15 });
    expect(Object.values(maxima).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('scores the reworked games', () => {
    expect(matchPoints(['a', 'x', 'c'], ['a', 'b', 'c'])).toBe(4);
    expect(scoreParticipantGuess(105, 100)).toBe(PARTICIPANTS_MAX_POINTS);
    expect(scoreParticipantGuess(120, 100)).toBe(PARTICIPANTS_CLOSE_POINTS);
    expect(scoreParticipantGuess(200, 100)).toBe(0);
    expect(crosswordPoints(true, 0, false)).toBe(15);
    expect(crosswordPoints(true, 2, false)).toBe(9);
    expect(crosswordPoints(true, 10, false)).toBe(3);
    expect(crosswordPoints(false, 0, true)).toBe(0);
  });
});
