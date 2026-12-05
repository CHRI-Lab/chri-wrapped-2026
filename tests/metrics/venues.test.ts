import { describe, it, expect } from 'vitest';
import { normaliseVenue, stampKey, venueStamps, mergedStampCount } from '../../scripts/lib/metrics/venues';
import type { StampH } from '../../src/types';
import { paper } from './helpers';

describe('venue normalisation', () => {
  it.each([
    ['Proceedings of the 2026 ACM/IEEE International Conference on Human-Robot Interaction', 2026, "HRI '26"],
    ['HRI', 2026, "HRI '26"],
    ['Proceedings of the 2026 CHI Conference on Human Factors in Computing Systems', 2026, "CHI '26"],
    ['Designing Interactive Systems Conference', 2026, "DIS '26"],
    ['Australasian Conference on Robotics and Automation', 2026, 'ACRA 2026'],
    ['ACM Transactions on Human-Robot Interaction', 2026, 'THRI'],
    ['International Journal of Human-Computer Studies', 2026, 'IJHCS'],
    ['International Journal of Social Robotics', 2026, 'IJSR'],
    ['2026 35th IEEE International Conference on Robot and Human Interactive Communication (RO-MAN)', 2026, "RO-MAN '26"],
    ['2026 IEEE International Conference on Robotics and Automation (ICRA)', 2026, "ICRA '26"],
    ['2026 IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS)', 2026, "IROS '26"],
    ['Proceedings of the ACM on Human-Computer Interaction (Computer-Supported Cooperative Work)', 2026, "CSCW '26"],
  ])('%s → %s', (raw, year, short) => {
    expect(normaliseVenue(raw, year)?.short).toBe(short);
  });
  it('does not confuse THRI or RO-MAN with HRI', () => {
    expect(normaliseVenue('ACM Transactions on Human-Robot Interaction', 2026)?.short).toBe('THRI');
    expect(normaliseVenue('IEEE RO-MAN', 2026)?.short).toBe("RO-MAN '26");
  });
  it('excludes preprint servers and empty venues', () => {
    expect(normaliseVenue('arXiv.org', 2026)).toBeNull();
    expect(normaliseVenue('', 2026)).toBeNull();
  });
  it('cleans unknown venues', () => {
    expect(normaliseVenue('Proceedings of the 2026 Workshop on Cool Robots', 2026)?.short).toBe('Workshop on Cool Robots');
  });
  it('treats "HRI 2027" and "HRI \'27" as the same stamp', () => {
    expect(stampKey('HRI 2027')).toBe(stampKey("HRI '27"));
    expect(stampKey('THRI')).toBe('thri');
  });
  it('aligns data stamps to handwritten spellings and counts merged stamps once', () => {
    const H: StampH[] = [{ short: 'HRI 2026', year: 2026, kind: 'published' }, { short: 'NUS', year: 2026, kind: 'visited' }];
    const r = venueStamps([
      paper('a', 2026, ['1'], { venue: 'Proceedings of the 2026 ACM/IEEE International Conference on Human-Robot Interaction' }),
      paper('b', 2026, ['1'], { venue: 'HRI' }),
      paper('c', 2026, ['1'], { venue: 'IEEE RO-MAN' }),
      paper('d', 2026, ['1'], { venue: 'arXiv.org' }),
    ], H);
    expect(r.map((s) => [s.short, s.paperIds.length])).toEqual([['HRI 2026', 2], ["RO-MAN '26", 1]]);
    expect(mergedStampCount(H, r)).toBe(3);
  });
});
