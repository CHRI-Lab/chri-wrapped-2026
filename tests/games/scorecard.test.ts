import { describe, it, expect } from 'vitest';
import { cardFilename } from '../../src/lib/scorecard';

describe('score card file name', () => {
  it('uses a safe slug of the player name', () => {
    expect(cardFilename('Sarah Schömbs')).toBe('chri-lab-wrapped-2026-sarah-schombs.png');
    expect(cardFilename('  ')).toBe('chri-lab-wrapped-2026-score-card.png');
    expect(cardFilename('../../etc/passwd')).toBe('chri-lab-wrapped-2026-etc-passwd.png');
  });
});
