import { describe, it, expect } from 'vitest';
import { citeMatch } from '../../scripts/lib/metrics/citeMatch';
import { makeRoster } from '../../scripts/lib/metrics/papers';
import { member, paper } from './helpers';

const roster = makeRoster([member('wafa', '1', { lead: true }), member('ana', '2'), member('ben', '3'), member('old', '4', { alumni: true })]);
const ref = (id: string, cites: number, authorIds: string[] = ['o1']) => ({ ...paper(id, 2010, authorIds), title: `Ref ${id}`, citationCount: cites });

describe('who cited it (match game)', () => {
  const papers = [
    paper('a1', 2026, ['2', '1']), paper('a2', 2026, ['2', '1']),   // ana first-authored two papers
    paper('b1', 2026, ['3', '1']),                                    // ben one
    paper('o1', 2026, ['4', '1']),                                    // alumni: skipped
    paper('w1', 2026, ['1', '2']),                                    // wafa (lead) counts as a member
    paper('ws', 2026, ['3']),                                         // workshop: excluded
  ];
  const refs = {
    a1: [ref('shared', 9000), ref('anaTwice', 5, ['o1', 'o2']), ref('own', 99999, ['2'])],
    a2: [ref('anaTwice', 5, ['o1', 'o2']), ref('classic', 50000)],
    b1: [ref('shared', 9000), ref('fitts', 20000)],
    o1: [ref('x', 1)],
    w1: [ref('shared', 9000), ref('wref', 10)],
    ws: [ref('wsref', 1e6)],
  };
  const out = citeMatch(papers, refs as never, roster, { exclude: new Set(['ws']) });
  const by = Object.fromEntries(out.map((c) => [c.memberId, c]));
  it('picks the reference cited in the most of a member\'s first-authored papers', () => {
    expect(by.ana.ref.title).toBe('Ref anaTwice');
    expect(by.ana.timesCited).toBe(2);
    expect(by.ana.citedIn).toHaveLength(2);
  });
  it('breaks ties with a distinctive reference, then the most-cited one', () => {
    expect(by.ben.ref.title).toBe('Ref fitts');      // "shared" is also cited by others
    expect(by.wafa.ref.title).toBe('Ref wref');
  });
  it('skips references written by lab members, alumni first authors and excluded papers', () => {
    expect(out.map((c) => c.ref.title)).not.toContain('Ref own');
    expect(by.old).toBeUndefined();
    expect(out.map((c) => c.ref.title)).not.toContain('Ref wsref');
  });
  it('gives each reference to one member only', () => {
    expect(new Set(out.map((c) => c.ref.title)).size).toBe(out.length);
  });
  it('shows "Surname et al." and never includes a link', () => {
    expect(by.ana.ref.by).toMatch(/et al\.$/);
    expect(JSON.stringify(out)).not.toMatch(/https?:/);
  });
});
