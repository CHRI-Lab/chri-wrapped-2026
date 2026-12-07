// Twin-lab game logic: pick the true twin + the next 3 in the ranking, shuffled deterministically.
import { shuffle } from '../dom';
import type { TwinGroup } from '../../types';

export const TWIN_POINTS = 6;

/** Rank groups: score desc, then total citations both ways desc, then name. */
export function rankGroups(groups: TwinGroup[]): TwinGroup[] {
  return groups.slice().sort((a, b) => b.score - a.score || (b.theyCitedUs + b.weCitedThem) - (a.theyCitedUs + a.weCitedThem) || a.senior.localeCompare(b.senior));
}

export function twinCandidates(groups: TwinGroup[], seed = 12): { candidates: TwinGroup[]; answer: TwinGroup | null } {
  const ranked = rankGroups(groups);
  if (!ranked.length) return { candidates: [], answer: null };
  const answer = ranked[0];
  return { candidates: shuffle(ranked.slice(0, 4), seed), answer };
}

export const twinPoints = (picked: TwinGroup | null, answer: TwinGroup | null): number =>
  picked && answer && picked.senior === answer.senior && picked.institution === answer.institution ? TWIN_POINTS : 0;
