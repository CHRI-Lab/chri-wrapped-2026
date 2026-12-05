import { describe, it, expect } from 'vitest';
import { vocabulary } from '../../scripts/lib/metrics/vocabulary';
import { tokenise, lemma } from '../../scripts/lib/text';

describe('tokeniser', () => {
  it('lowercases, drops stopwords and generic academic words, lemmatises plurals', () => {
    expect(tokenise('The Robots and their Studies show Trust in Haptics')).toEqual(['robot', 'trust', 'haptics']);
  });
  it('keeps protected words intact', () => {
    expect(lemma('fitts')).toBe('fitts');
    expect(lemma('analysis')).toBe('analysis');
    expect(lemma('demonstrations')).toBe('demonstration');
    expect(lemma('studies')).toBe('study');
  });
});

describe('vocabulary rate', () => {
  const lab = [
    { id: 'a', text: 'kinesthetic teaching robot' },
    { id: 'b', text: 'kinesthetic demonstration robot' },
    { id: 'c', text: 'kinesthetic trust robot' },
    { id: 'd', text: 'trust robot' },
  ];
  const peers = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, text: i < 8 ? 'robot social' : 'kinesthetic robot' }));
  const terms = vocabulary(lab, peers);
  it('uses add-one smoothed document frequencies', () => {
    const k = terms.find((t) => t.term === 'kinesthetic')!;
    // lab (3+1)/(4+1) = 0.8 ; peer (1+1)/(9+1) = 0.2 ; ratio 4
    expect(k.labRate).toBeCloseTo(0.8);
    expect(k.peerRate).toBeCloseTo(0.2);
    expect(k.ratio).toBeCloseTo(4);
    expect(k.paperIds).toEqual(['a', 'b', 'c']);
  });
  it('keeps only terms in at least 3 lab papers, sorted by ratio', () => {
    expect(terms.map((t) => t.term)).toEqual(['kinesthetic', 'robot']);
    expect(terms.find((t) => t.term === 'trust')).toBeUndefined();
  });
  it('never divides by zero for terms peers never use', () => {
    const t = vocabulary(lab, [{ id: 'x', text: 'social' }]);
    expect(Number.isFinite(t[0].ratio)).toBe(true);
  });
});
