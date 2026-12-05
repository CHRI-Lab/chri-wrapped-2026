// "Our 2026 vocabulary": terms the lab used far more than its peers.
// Frequencies are document frequencies (share of papers using the term), with add-one smoothing:
//   labRate  = (labDocs  + 1) / (labPapers  + 1)
//   peerRate = (peerDocs + 1) / (peerPapers + 1)
//   ratio    = labRate / peerRate
import type { VocabTerm } from '../../../src/types';
import { termSet } from '../text';

export interface Doc { id: string; text: string }

export function vocabulary(lab: Doc[], peers: Doc[], opts: { minLabPapers?: number; top?: number } = {}): VocabTerm[] {
  const minLab = opts.minLabPapers ?? 3;
  const labDocs = new Map<string, string[]>();
  for (const d of lab) for (const t of termSet(d.text)) { const a = labDocs.get(t) ?? []; a.push(d.id); labDocs.set(t, a); }
  const peerDocs = new Map<string, number>();
  for (const d of peers) for (const t of termSet(d.text)) peerDocs.set(t, (peerDocs.get(t) ?? 0) + 1);
  const nLab = lab.length, nPeer = peers.length;
  const out: VocabTerm[] = [];
  for (const [term, ids] of labDocs) {
    if (ids.length < minLab) continue;
    const labRate = (ids.length + 1) / (nLab + 1);
    const peerRate = ((peerDocs.get(term) ?? 0) + 1) / (nPeer + 1);
    out.push({ term, labPapers: ids.length, labRate: round(labRate), peerRate: round(peerRate), ratio: round(labRate / peerRate, 2), paperIds: ids });
  }
  out.sort((a, b) => b.ratio - a.ratio || b.labPapers - a.labPapers || a.term.localeCompare(b.term));
  return out.slice(0, opts.top ?? 25);
}

function round(x: number, d = 4): number { const k = 10 ** d; return Math.round(x * k) / k; }
