// Shared tokeniser used by the vocabulary page and the chat "topic word".
// Lowercase, ASCII-folded, stopwords and generic academic words removed, light lemmatising.

export const STOPWORDS = new Set(`a about above after again against all also am an and any are aren't as at be because been before being below
between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each either few for from further
had hadn't has hasn't have haven't having he her here hers herself him himself his how i if in into is isn't it it's its itself just
let me more most much must my myself no nor not now of off on once only or other ought our ours ourselves out over own per same she
should shouldn't so some such than that the their theirs them themselves then there these they this those through thus to too toward
towards under until up upon us very via was wasn't we were weren't what when where whether which while who whom whose why will with
within without would wouldn't yet you your yours yourself yourselves among across around along although though since because however
therefore hence whereas whilst etc ie eg vs one two three four five six seven eight nine ten first second third many several various
another every each overall both new non`.split(/\s+/));

/** Words that appear in almost every paper abstract and carry no topical signal. */
export const GENERIC = new Set(`starting investigating investigate investigates investigated due end report reports reported robotic start started poorly understood understanding resulting complementary configuration configurations joint jointly remains remain underexplored unknown little paper study studies result results approach approaches method methods methodology propose proposed proposes present
presents presented show shows showed shown find finds found finding findings research work works use uses used using usage based base
also however provide provides provided providing suggest suggests suggested demonstrate demonstrates demonstrated conduct conducted
investigate investigates investigated investigation explore explores explored exploring examine examines examined evaluate evaluates
evaluated evaluation analysis analyses analyse analyze analyzed data effect effects impact impacts different difference differences
significant significantly high higher low lower well may might can could would need needs important importance aim aims goal goals
paper's article contribution contributions implication implications insight insights understanding understand discuss discussed
discussion future potential across including include includes included context contexts role roles way ways number level levels
key current recent prior previous related existing novel further thus given toward towards make makes made allow allows enable
enables enabled support supports supported compare compared comparing comparison increase increased decrease decreased improve
improved improves improvement better best design designs designed designing participant participants condition conditions
experiment experiments experimental user users people task tasks within-subject between-subject et al lt gt amp http https www com
`.split(/\s+/).filter(Boolean));

/** Words left exactly as they are (no plural stripping). */
const KEEP = new Set(['fitts', 'its', 'this', 'was', 'has', 'is', 'us', 'bus', 'gas', 'lens', 'focus', 'status', 'analysis', 'basis', 'corpus',
  'physics', 'robotics', 'haptics', 'ethics', 'dynamics', 'mechanics', 'kinematics', 'aesthetics', 'statistics', 'ergonomics', 'semantics',
  'kinesthetics', 'metrics', 'tiago', 'nus', 'chi', 'hri', 'dis', 'thesis', 'hypothesis', 'series', 'species', 'news', 'always', 'perhaps',
  'whereas', 'across', 'various', 'previous', 'numerous', 'continuous', 'autonomous', 'ambiguous', 'conscious', 'anxious', 'nervous',
  'obvious', 'serious', 'famous', 'humorous', 'dangerous', 'heterogeneous', 'homogeneous', 'simultaneous', 'spontaneous', 'consensus',
  'campus', 'stimulus', 'apparatus', 'bias', 'canvas', 'atlas', 'chaos', 'ethos', 'pathos', 'logos', 'diagnosis', 'synthesis', 'emphasis',
  'axis', 'crisis', 'process', 'access', 'success', 'less', 'stress', 'awareness', 'business', 'fairness', 'politeness', 'helpfulness']);

/** Very light lemmatiser: plural → singular for regular nouns only. */
export function lemma(w: string): string {
  if (w.length <= 3 || KEEP.has(w)) return w;
  if (w.endsWith("'s")) w = w.slice(0, -2);
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(sses|xes|ches|shes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('ss') || w.endsWith('us') || w.endsWith('is') || w.endsWith('ous')) return w;
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function fold(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

/** Tokens with their original surface form (for display, e.g. "EEG"). */
export function tokensWithSurface(text: string): { term: string; surface: string }[] {
  const out: { term: string; surface: string }[] = [];
  for (const m of fold(text).matchAll(/[A-Za-z][A-Za-z']*[A-Za-z]|[A-Za-z]/g)) {
    const surface = m[0].replace(/'s$/i, '');
    const low = surface.toLowerCase();
    if (low.length < 3 || STOPWORDS.has(low) || GENERIC.has(low)) continue;
    const t = lemma(low);
    if (t.length < 3 || STOPWORDS.has(t) || GENERIC.has(t)) continue;
    out.push({ term: t, surface });
  }
  return out;
}

export function tokenise(text: string): string[] {
  return tokensWithSurface(text).map((t) => t.term);
}

/** Set of distinct terms in a document. */
export function termSet(text: string): Set<string> {
  return new Set(tokenise(text));
}
