import { describe, it, expect } from 'vitest';
import { extractNs, largestN, participantStudies, detectSetting, methodSection } from '../../scripts/lib/metrics/participants';

describe('participant extraction', () => {
  it.each([
    ['We ran a study (N = 24) in the lab.', 24],
    ['A between-subjects experiment (n=36).', 36],
    ['We recruited 24 participants.', 24],
    ['a study with 120 people online', 120],
    ['Interviews with twenty-four participants.', 24],
    ['1,250 crowd workers rated videos', 1250],
  ])('%s → %d', (text, n) => {
    expect(largestN(text)?.n).toBe(n);
  });
  it('takes the largest per-study N, not the sum of overlapping reports', () => {
    const t = 'We recruited 24 participants (N = 24). Study 2 (N = 30) replicated it with 30 participants.';
    expect(largestN(t)?.n).toBe(30);
  });
  it('ignores explicit aggregates across studies', () => {
    expect(largestN('Study 1 (N = 12) and Study 2 (N = 16); 28 participants in total.')?.n).toBe(16);
    expect(largestN('In total, 54 participants took part: Study 1 (N = 24), Study 2 (N = 30).')?.n).toBe(30);
  });
  it('ignores years and percentages', () => {
    expect(extractNs('In 2026 participants were asked; 45% of participants agreed.').length).toBe(0);
  });
  it('returns null when no N is stated', () => {
    expect(largestN('We propose a novel controller.')).toBeNull();
  });
  it('detects the study setting', () => {
    expect(detectSetting('an online study on Prolific')).toBe('online');
    expect(detectSetting('a two-week field deployment in a school')).toBe('field');
    expect(detectSetting('a controlled lab study')).toBe('lab');
    expect(detectSetting('we propose')).toBeUndefined();
  });
  it('reads full text only from the method section', () => {
    const full = 'Introduction\nA prior study with 300 participants [4].\nMethod\nWe recruited 36 participants.\nResults\nAll 36 participants finished.';
    expect(largestN(methodSection(full))?.n).toBe(36);
  });
});

describe('participant studies', () => {
  const papers = [
    { id: 'a', title: 'Alpha: a long title', abstract: 'A lab study (N = 24).' },
    { id: 'b', title: 'Beta', abstract: 'An online study with 120 participants.' },
    { id: 'c', title: 'Gamma', abstract: 'No study here.', fullText: 'Method\nWe recruited 18 participants.\nResults\n' },
    { id: 'd', title: 'Delta', abstract: 'No numbers.' },
    { id: 'e', title: 'Epsilon', abstract: '(n = 9)' },
  ];
  it('marks auto values, applies overrides and exclusions, and totals', () => {
    const r = participantStudies(papers, { d: { n: 40, setting: 'field' } }, ['e']);
    expect(r.studies.map((s) => [s.paperId, s.n, s.mode, s.source])).toEqual([
      ['b', 120, 'auto', 'abstract'], ['d', 40, 'override', 'override'], ['a', 24, 'auto', 'abstract'], ['c', 18, 'auto', 'fulltext'],
    ]);
    expect(r.total).toBe(202);
    expect(r.gameEnabled).toBe(true);
  });
  it('drops the game when fewer than 3 papers give an N', () => {
    expect(participantStudies(papers.slice(0, 2)).gameEnabled).toBe(false);
  });
});
