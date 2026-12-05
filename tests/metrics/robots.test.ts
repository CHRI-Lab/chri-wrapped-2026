import { describe, it, expect } from 'vitest';
import { robotMentions, aliasRegex } from '../../scripts/lib/metrics/robots';

const robots = [
  { name: 'Tiago', aliases: ['TIAGo', 'TIAGo++'] },
  { name: 'Franka', aliases: ['Franka Emika', 'Panda', 'FR3'] },
  { name: 'Furhat', aliases: ['Furhat'] },
  { name: 'Pepper', aliases: ['Pepper'] },
];

describe('robot alias matching', () => {
  it('matches whole words case-insensitively, including symbol aliases', () => {
    expect(aliasRegex(['TIAGo++']).test('a tiago++ robot')).toBe(true);
    expect(aliasRegex(['FR3']).test('the FR3 arm')).toBe(true);
    expect(aliasRegex(['Panda']).test('pandas dataframe')).toBe(false);
    expect(aliasRegex(['FR3']).test('FR30')).toBe(false);
  });
  it('counts papers per robot from titles and abstracts, keeps the lab robots, drops unmentioned others', () => {
    const r = robotMentions([
      { id: 'a', title: 'Teaching a Panda', abstract: 'We used a Franka Emika arm.' },
      { id: 'b', title: 'Mobile manipulation', abstract: 'A TIAGo robot and an FR3.' },
      { id: 'c', title: 'Nothing', abstract: null },
    ], robots, ['Tiago', 'Franka', 'Furhat', 'Booster']);
    expect(r).toEqual([
      { name: 'Franka', paperIds: ['a', 'b'] },
      { name: 'Tiago', paperIds: ['b'] },
      { name: 'Booster', paperIds: [] },
      { name: 'Furhat', paperIds: [] },
    ]);
  });
});
