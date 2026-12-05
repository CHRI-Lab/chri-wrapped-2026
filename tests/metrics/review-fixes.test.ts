// Regressions found in the first real review report.
import { describe, it, expect } from 'vitest';
import { largestN } from '../../scripts/lib/metrics/participants';
import { normaliseVenue } from '../../scripts/lib/metrics/venues';
import { makeRoster, dedupeLabPapers, decodeEntities } from '../../scripts/lib/metrics/papers';
import { outsideCollaborators } from '../../scripts/lib/metrics/network';
import { member, paper } from './helpers';

describe('participant extraction ignores counts of things', () => {
  it('skips publications and devices', () => {
    expect(largestN('Across multiple databases, N = 353 publications were identified that met the criteria.')).toBeNull();
    expect(largestN('We present a scoping review of tangible devices (n=65) for mindfulness in HCI.')).toBeNull();
  });
  it("skips a group's make-up but keeps the study N", () => {
    expect(largestN('We ran four triads (each with one remote and two co-located participants).')).toBeNull();
    expect(largestN('A user study (N=24) where triads (each with two co-located participants) met.')?.n).toBe(24);
  });
  it('still finds real samples', () => {
    expect(largestN('In a collaborative physical task with 54 participants, we manipulated failure.')?.n).toBe(54);
    expect(largestN('We study (N=80) visuo-haptic perception of size.')?.n).toBe(80);
  });
});

describe('venue and title clean-up', () => {
  it('maps AHs to Augmented Humans, not the hardware conference', () => {
    expect(normaliseVenue('AHS', 2026)).toEqual({ short: "AHs '26", full: 'Augmented Humans International Conference' });
    expect(normaliseVenue('NASA/ESA Conference on Adaptive Hardware and Systems', 2026, ['AHS'])?.short).toBe("AHs '26");
  });
  it('decodes HTML entities', () => {
    expect(decodeEntities('Higher Education Research &amp; Development')).toBe('Higher Education Research & Development');
  });
});

describe('which papers count as lab papers', () => {
  const roster = makeRoster([member('wafa', '1', { lead: true }), member('ana', '2'), member('old', '3', { alumni: true })]);
  const lists = { x: [paper('alumniOnly', 2026, ['3', 'x9']), paper('withLead', 2026, ['3', '1']), paper('student', 2026, ['2']), paper('wrongPerson', 2026, ['2', 'x1'])] };
  it('drops papers whose only lab authors are alumni', () => {
    const ids = dedupeLabPapers(lists, roster).map((p) => p.paperId);
    expect(ids).toContain('withLead');
    expect(ids).not.toContain('alumniOnly');
  });
  it('drops ids on the exclude list', () => {
    const ids = dedupeLabPapers(lists, roster, new Set(['wrongPerson'])).map((p) => p.paperId);
    expect(ids).toEqual(expect.arrayContaining(['withLead', 'student']));
    expect(ids).not.toContain('wrongPerson');
  });
});

describe('outside collaborators', () => {
  it('merges one person with two profiles by name (accents ignored)', () => {
    const roster = makeRoster([member('wafa', '1', { lead: true })]);
    const P = (id: string, y: number, other: string, name: string) => ({ ...paper(id, y, ['1', other]), authors: [{ authorId: '1', name: 'W' }, { authorId: other, name }] });
    const c = outsideCollaborators([P('a', 2024, 'g1', 'Jorge Gonçalves'), P('b', 2025, 'g2', 'Jorge Goncalves'), P('c', 2026, 'g1', 'Jorge Gonçalves')], roster, 2026);
    expect(c).toHaveLength(1);
    expect(c[0].years).toEqual([2024, 2025, 2026]);
  });
});
