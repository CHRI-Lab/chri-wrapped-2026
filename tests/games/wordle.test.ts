import { describe, it, expect } from 'vitest';
import { scoreGuess, isValidGuess, puzzlePoints, pickDataWord } from '../../src/lib/games/wordle';

const m = (g: string, a: string) => scoreGuess(g, a).map((x) => x[0]).join(''); // c/p/a

describe('wordle scoring', () => {
  it('marks exact matches and absent letters', () => {
    expect(m('ROBOT', 'ROBOT')).toBe('ccccc');
    expect(m('ZZZZZ', 'ROBOT')).toBe('aaaaa');
  });
  it('marks present letters', () => { expect(m('TIAGO', 'GOATI')).toBe('ppcpp'); });
  it('does not over-count duplicates in the guess', () => {
    // answer has one T at the end (FITTS has two Ts)
    expect(m('TTTTT', 'ROBOT')).toBe('aaaac');
    expect(m('OOOOO', 'ROBOT')).toBe('acaca');
    expect(m('TOOTH', 'ROBOT')).toBe('pcpaa');
  });
  it('credits the right number of duplicates', () => {
    expect(m('TATTS', 'FITTS')).toBe('aaccc');
    expect(m('STATS', 'FITTS')).toBe('apacc');
    expect(m('TTFIX', 'FITTS')).toBe('ppppa');
  });
  it('validates guesses', () => {
    expect(isValidGuess('trust')).toBe(true);
    expect(isValidGuess('tru5t')).toBe(false);
    expect(isValidGuess('four')).toBe(false);
  });
  it('awards 7 − guesses, 0 when failed', () => {
    expect(puzzlePoints(true, 1)).toBe(6);
    expect(puzzlePoints(true, 6)).toBe(1);
    expect(puzzlePoints(false, 6)).toBe(0);
  });
  it('picks the highest-ranked five-letter term', () => {
    expect(pickDataWord([{ term: 'kinesthetic' }, { term: 'trust' }, { term: 'haptic' }])).toBe('TRUST');
    expect(pickDataWord([{ term: 'robot-arm' }])).toBeNull();
    expect(pickDataWord(null)).toBeNull();
  });
});
