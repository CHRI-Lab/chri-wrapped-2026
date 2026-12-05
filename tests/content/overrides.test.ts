import { describe, it, expect } from 'vitest';
import H from '../../content/2026.json';
import sample from '../../content/research.sample.json';
import { applyOverrides } from '../../src/content';
import type { Handwritten, Research } from '../../src/types';

describe('twin-lab institution overrides', () => {
  const R = structuredClone(sample) as unknown as Research;
  R.twin!.groups = [
    { senior: 'K. Dautenhahn', institution: null, country: null, theyCitedUs: 4, weCitedThem: 8, score: 4, papers: 17, links: [] },
    { senior: 'Someone Else', institution: 'Data University', country: 'Peru', theyCitedUs: 2, weCitedThem: 2, score: 2, papers: 4, links: [] },
  ];
  const out = applyOverrides(R, H as unknown as Handwritten);
  it('fills blanks from 2026.json', () => {
    expect(out.twin!.groups[0]).toMatchObject({ institution: 'University of Waterloo', country: 'Canada' });
  });
  it('never replaces a value the data already has', () => {
    const Hx = structuredClone(H) as any;
    Hx.twinInstitutions['Someone Else'] = { institution: 'Wrong', country: 'Wrong' };
    expect(applyOverrides(R, Hx).twin!.groups[1]).toMatchObject({ institution: 'Data University', country: 'Peru' });
  });
});
