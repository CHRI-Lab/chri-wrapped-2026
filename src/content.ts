// The only place content is loaded. `@research` resolves to content/research.json,
// or to content/research.sample.json when RESEARCH=sample (development / screenshots).
import H from '../content/2026.json';
import authors from '../content/authors.json';
import R from '@research';
import type { Handwritten, Research, Member } from './types';

export const handwritten = H as unknown as Handwritten;
export const research = applyOverrides(R as unknown as Research, H as unknown as Handwritten);

/** Hand-written fills for blanks the data leaves (never overrides a value the data has). */
export function applyOverrides(r: Research, h: Handwritten): Research {
  const inst = h.twinInstitutions ?? {};
  if (!r.twin) return r;
  return { ...r, twin: { ...r.twin, groups: r.twin.groups.map((g) => {
    const o = inst[g.senior];
    if (!o || typeof o === 'string') return g;
    return { ...g, institution: g.institution ?? o.institution, country: g.country ?? o.country };
  }) } };
}
export const members = (authors as { members: Member[] }).members;
export const memberName = (id: string): string => members.find((m) => m.id === id)?.name ?? id;
export const firstName = (id: string): string => memberName(id).split(' ')[0];
export const shortName = (id: string): string => members.find((m) => m.id === id)?.short ?? firstName(id);
