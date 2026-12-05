import type { Member } from '../../src/types';
import type { S2Paper } from '../../scripts/lib/s2types';

export const member = (id: string, s2: string, extra: Partial<Member> = {}): Member => ({ id, name: id[0].toUpperCase() + id.slice(1) + ' Test', s2Ids: [s2], role: '', joined: null, ...extra });
export const paper = (paperId: string, year: number, authorIds: string[], extra: Partial<S2Paper> = {}): S2Paper => ({
  paperId, year, title: `Paper ${paperId}`, venue: 'HRI', abstract: null, authors: authorIds.map((id) => ({ authorId: id, name: `Author ${id}` })), ...extra,
});
