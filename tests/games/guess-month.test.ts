import { describe, it, expect } from 'vitest';
import { monthPoints } from '../../src/lib/games/guess-month';
import { matchPoints } from '../../src/lib/games/match';

describe('guess the month', () => {
  it('scores 2 for exact, 1 for one off, 0 otherwise', () => {
    expect(monthPoints('Mar', 'Mar')).toBe(2);
    expect(monthPoints('Feb', 'Mar')).toBe(1);
    expect(monthPoints('Apr', 'Mar')).toBe(1);
    expect(monthPoints('May', 'Mar')).toBe(0);
  });
  it('does not wrap December to January', () => {
    expect(monthPoints('Jan', 'Dec')).toBe(0);
    expect(monthPoints('Dec', 'Jan')).toBe(0);
    expect(monthPoints('Nov', 'Dec')).toBe(1);
  });
});

describe('match the paper', () => {
  it('scores one per correct pair', () => {
    expect(matchPoints(['A', 'B', 'C'], ['A', 'B', 'C'])).toBe(3);
    expect(matchPoints(['B', 'A', null], ['A', 'B', 'C'])).toBe(0);
    expect(matchPoints(['A', 'C', 'B'], ['A', 'B', 'C'])).toBe(1);
  });
});
