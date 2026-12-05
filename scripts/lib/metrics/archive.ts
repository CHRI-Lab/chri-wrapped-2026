// "Where the lab was read": citations by cited-paper year, citing countries, non-university sightings.
import type { Sighting } from '../../../src/types';
import type { S2Paper } from '../s2types';
import { median } from './papers';

// ------------------------------------------------------------ countries
const COUNTRIES: [string, string, RegExp][] = [
  ['AU', 'Australia', /\baustralia\b|\bmelbourne\b|\bsydney\b|\bbrisbane\b|\bmonash\b|\bcanberra\b|\badelaide\b|\bperth\b|\bdeakin\b|\bcsiro\b|\bqut\b|\bunsw\b|\brmit\b/i],
  ['NZ', 'New Zealand', /new zealand|\bauckland\b|\bwellington\b|\bcanterbury, christchurch|\botago\b/i],
  ['US', 'United States', /\busa\b|\bu\.s\.a?\b|united states|\bmit\b|massachusetts|stanford|carnegie mellon|berkeley|california|new york|washington|texas|michigan|georgia tech|illinois|pennsylvania|cornell|harvard|princeton|yale|columbia university|purdue|wisconsin|minnesota|colorado|oregon|arizona|florida|virginia|maryland|ohio|indiana|utah|tufts|brown university|northwestern|duke|vanderbilt|johns hopkins|boston|seattle|pittsburgh|chicago|atlanta|los angeles|\bucla\b|\bucsd\b|\busc\b|\bnasa\b|\bnist\b/i],
  ['CA', 'Canada', /\bcanada\b|toronto|montr[eé]al|waterloo|british columbia|\bmcgill\b|ottawa|calgary|alberta|vancouver|quebec|\bsimon fraser\b/i],
  ['GB', 'United Kingdom', /united kingdom|\bu\.k\.\b|\buk\b|england|scotland|wales|london|oxford|edinburgh|glasgow|manchester|bristol|cambridge, uk|imperial college|\bucl\b|heriot-watt|sheffield|leeds|nottingham|birmingham|southampton|lancaster|plymouth|newcastle|hertfordshire|york\b/i],
  ['IE', 'Ireland', /\bireland\b|dublin|\bgalway\b|\bcork\b/i],
  ['FR', 'France', /\bfrance\b|paris|sorbonne|grenoble|\blyon\b|toulouse|bordeaux|\binria\b|\bcnrs\b|polytechnique|saclay|\blaas\b|\bsorbonne\b/i],
  ['DE', 'Germany', /germany|deutschland|munich|m[uü]nchen|berlin|hamburg|bielefeld|stuttgart|karlsruhe|darmstadt|aachen|bremen|dresden|freiburg|heidelberg|t[uü]bingen|saarland|dagstuhl|max planck|fraunhofer|\bdlr\b|bonn|cologne|k[oö]ln|frankfurt|w[uü]rzburg|bochum|chemnitz|ulm\b/i],
  ['CH', 'Switzerland', /switzerland|\beth\b|\bepfl\b|z[uü]rich|lausanne|geneva|gen[eè]ve|\bbern\b|basel|lugano|idiap|martigny/i],
  ['AT', 'Austria', /austria|vienna|wien|\bgraz\b|salzburg|innsbruck|linz/i],
  ['NL', 'Netherlands', /netherlands|delft|eindhoven|amsterdam|utrecht|twente|leiden|groningen|tilburg|nijmegen|rotterdam/i],
  ['BE', 'Belgium', /belgium|leuven|brussels|bruxelles|ghent|gent|antwerp/i],
  ['DK', 'Denmark', /denmark|copenhagen|k[oø]benhavn|aarhus|aalborg|odense/i],
  ['SE', 'Sweden', /sweden|\bkth\b|stockholm|uppsala|gothenburg|g[oö]teborg|chalmers|lund|link[oö]ping|[oö]rebro|ume[aå]/i],
  ['NO', 'Norway', /norway|oslo|trondheim|\bntnu\b|bergen/i],
  ['FI', 'Finland', /finland|helsinki|aalto|tampere|oulu|turku/i],
  ['IT', 'Italy', /\bitaly\b|italia|milan|milano|\brome\b|roma|turin|torino|genoa|genova|\biit\b|pisa|bologna|naples|napoli|padova|padua|trento|florence|firenze/i],
  ['ES', 'Spain', /\bspain\b|espa[ñn]a|madrid|barcelona|valencia|seville|sevilla|catalunya|bilbao/i],
  ['PT', 'Portugal', /portugal|lisbon|lisboa|porto|coimbra/i],
  ['PL', 'Poland', /poland|warsaw|krak[oó]w|pozna[nń]|wroc[lł]aw/i],
  ['CZ', 'Czechia', /czech|prague|praha|brno/i],
  ['GR', 'Greece', /greece|athens|thessaloniki|crete/i],
  ['IL', 'Israel', /israel|technion|tel aviv|jerusalem|weizmann|haifa|ben-gurion/i],
  ['TR', 'Türkiye', /turkey|t[uü]rkiye|istanbul|ankara|ko[cç] university|bilkent/i],
  ['JP', 'Japan', /japan|tokyo|osaka|kyoto|nagoya|tohoku|keio|waseda|tsukuba|\batr\b|\briken\b|\baist\b|hokkaido|kyushu|sendai/i],
  ['KR', 'South Korea', /korea|seoul|\bkaist\b|yonsei|postech|daejeon|sungkyunkwan|hanyang|\bkist\b/i],
  ['CN', 'China', /\bchina\b|beijing|shanghai|tsinghua|peking|zhejiang|shenzhen|wuhan|nanjing|guangzhou|harbin|tianjin|chengdu|xi'?an|hangzhou|fudan|chinese academy|\bustc\b|sun yat-sen/i],
  ['HK', 'Hong Kong', /hong kong|\bhkust\b|\bcuhk\b/i],
  ['TW', 'Taiwan', /taiwan|taipei|hsinchu|tainan/i],
  ['SG', 'Singapore', /singapore|\bnus\b|\bntu singapore\b|nanyang/i],
  ['IN', 'India', /\bindia\b|\biit [a-z]|\biisc\b|bangalore|bengaluru|mumbai|delhi|chennai|hyderabad|kanpur|kharagpur/i],
  ['MY', 'Malaysia', /malaysia|kuala lumpur/i],
  ['ID', 'Indonesia', /indonesia|jakarta|bandung/i],
  ['TH', 'Thailand', /thailand|bangkok/i],
  ['VN', 'Vietnam', /vietnam|viet nam|hanoi|ho chi minh/i],
  ['PH', 'Philippines', /philippines|manila/i],
  ['PK', 'Pakistan', /pakistan|lahore|islamabad|karachi/i],
  ['BD', 'Bangladesh', /bangladesh|dhaka/i],
  ['SA', 'Saudi Arabia', /saudi|riyadh|\bkaust\b|jeddah/i],
  ['AE', 'United Arab Emirates', /emirates|\buae\b|abu dhabi|dubai|khalifa university/i],
  ['QA', 'Qatar', /qatar|doha/i],
  ['IR', 'Iran', /\biran\b|tehran|sharif/i],
  ['EG', 'Egypt', /egypt|cairo/i],
  ['ZA', 'South Africa', /south africa|cape town|johannesburg|pretoria|stellenbosch/i],
  ['NG', 'Nigeria', /nigeria|lagos/i],
  ['KE', 'Kenya', /kenya|nairobi/i],
  ['BR', 'Brazil', /brazil|brasil|s[aã]o paulo|rio de janeiro|campinas|porto alegre/i],
  ['MX', 'Mexico', /mexico|m[eé]xico|monterrey|guadalajara/i],
  ['CL', 'Chile', /\bchile\b|santiago/i],
  ['AR', 'Argentina', /argentina|buenos aires/i],
  ['CO', 'Colombia', /colombia|bogot[aá]|medell[ií]n/i],
];

export function countryOf(affiliation: string): { iso2: string; name: string } | null {
  for (const [iso2, name, re] of COUNTRIES) if (re.test(affiliation)) return { iso2, name };
  return null;
}

// ------------------------------------------------------------ sectors
export interface SectorRules { exclude: string[]; rules: { sector: string; patterns: string[] }[] }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function patternRe(p: string): RegExp {
  const t = p.trim();
  // short patterns need whole-word matches ("inc" must not match "Princeton"); longer ones match as word prefixes
  return t.length >= 5 ? new RegExp(`(?<![a-z])${esc(t)}`, 'i') : new RegExp(`(?<![a-z])${esc(t)}(?![a-z])`, 'i');
}

/** Sector of a non-university affiliation, or null (university / unknown). */
export function sectorOf(affiliation: string, rules: SectorRules): string | null {
  const a = affiliation.toLowerCase();
  if (rules.exclude.some((p) => (p.endsWith(' ') ? patternRe(p).test(a) : a.includes(p.trim().toLowerCase())))) return null;
  for (const r of rules.rules) if (r.patterns.some((p) => patternRe(p).test(a))) return r.sector;
  return null;
}

// ------------------------------------------------------------ assembly
export interface Citation2026 { citing: S2Paper; labPaperId: string; labPaperTitle: string; labPaperYear: number }

export function archive(cites: Citation2026[], affiliations: Record<string, string[]>, rules: SectorRules, year: number, fallbacks: string[]) {
  const counts = new Map<number, number>();
  const ages: number[] = [];
  for (const c of cites) {
    counts.set(c.labPaperYear, (counts.get(c.labPaperYear) ?? 0) + 1);
    ages.push(year - c.labPaperYear);
  }
  const years = [...counts.keys()];
  const byYear = years.length ? Array.from({ length: year - Math.min(...years) + 1 }, (_, i) => ({ year: Math.min(...years) + i, citations: counts.get(Math.min(...years) + i) ?? 0 })) : [];
  let mostCitedYear: number | null = null;
  for (const r of byYear) if (mostCitedYear === null || r.citations > (counts.get(mostCitedYear) ?? 0)) mostCitedYear = r.year;

  // countries: one count per citing paper per country
  const seenPaper = new Set<string>();
  const ctry = new Map<string, { iso2: string; name: string; count: number }>();
  const sightings: Sighting[] = [];
  const seenSighting = new Set<string>();
  let authorsTotal = 0, authorsWithAff = 0;
  for (const c of cites) {
    const affs = (c.citing.authors ?? []).map((a) => {
      const list = (a.affiliations?.length ? a.affiliations : a.authorId ? affiliations[a.authorId] : undefined) ?? [];
      return list;
    });
    if (!seenPaper.has(c.citing.paperId)) {
      seenPaper.add(c.citing.paperId);
      authorsTotal += affs.length; authorsWithAff += affs.filter((l) => l.length).length;
      const set = new Map<string, string>();
      for (const l of affs) for (const a of l) { const k = countryOf(a); if (k) set.set(k.iso2, k.name); }
      for (const [iso2, name] of set) { const r = ctry.get(iso2) ?? { iso2, name, count: 0 }; r.count++; ctry.set(iso2, r); }
    }
    for (const l of affs) for (const a of l) {
      const sector = sectorOf(a, rules);
      if (!sector) continue;
      const key = `${a}|${c.citing.paperId}|${c.labPaperId}`;
      if (seenSighting.has(key)) continue;
      seenSighting.add(key);
      const country = countryOf(a)?.name;
      sightings.push({ org: a.trim(), sector, citingTitle: c.citing.title, ...(country ? { country } : {}), labPaperId: c.labPaperId, labPaperTitle: c.labPaperTitle });
    }
  }
  const OUT = /^(computer science|engineering)$/i;
  let surprising: { title: string; field: string; labPaperTitle: string }[] = [];
  if (sightings.length < 2) {
    fallbacks.push(`Archive: only ${sightings.length} non-university sighting(s); showing "Surprising fields" instead.`);
    const seen = new Set<string>(), fields = new Set<string>();
    const cands = cites.filter((c) => (c.citing.fieldsOfStudy ?? []).length && !(c.citing.fieldsOfStudy ?? []).some((f) => OUT.test(f)));
    // distinct fields first
    for (const pass of [true, false]) for (const c of cands) {
      if (surprising.length >= 3) break;
      const field = c.citing.fieldsOfStudy![0];
      if (seen.has(c.citing.title) || (pass && fields.has(field))) continue;
      seen.add(c.citing.title); fields.add(field);
      surprising.push({ title: c.citing.title, field, labPaperTitle: c.labPaperTitle });
    }
    if (!surprising.length) fallbacks.push('Archive: no citing papers from fields outside HRI/HCI/robotics either.');
  }
  sightings.sort((a, b) => a.sector.localeCompare(b.sector) || a.org.localeCompare(b.org));
  return {
    byYear,
    medianAge: median(ages),
    mostCitedYear,
    yearsCited: byYear.filter((r) => r.citations > 0).length,
    countries: [...ctry.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    sightings,
    surprising,
    affiliationCoverage: authorsTotal ? authorsWithAff / authorsTotal : 0,
  };
}
