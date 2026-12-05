import type { PageModule } from '../lib/page';
import type { PageType } from '../types';
import cover from './cover';
import timeline from './timeline';
import guessMonth from './guess-month';
import vocabulary from './vocabulary';
import wordle from './wordle';
import passport from './passport';
import matchPaper from './match-paper';
import network from './network';
import labFloor from './lab-floor';
import hallOfFame from './hall-of-fame';
import archive from './archive';
import twinLab from './twin-lab';
import labLife from './lab-life';
import crossword from './crossword';
import closing from './closing';

export const registry: Record<PageType, PageModule> = {
  cover, timeline, 'guess-month': guessMonth, vocabulary, wordle, passport, 'match-paper': matchPaper,
  network, 'lab-floor': labFloor, 'hall-of-fame': hallOfFame, archive, 'twin-lab': twinLab,
  'lab-life': labLife, crossword, closing,
};
