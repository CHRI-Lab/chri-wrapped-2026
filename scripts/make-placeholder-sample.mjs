// Writes a hand-made development fixture (content/research.sample.json) so the UI can be built
// before real data exists. Everything here is FAKE and marked sample:true. Never ship it.
import fs from 'node:fs';
const P = (id, title, venueShort, authors) => ({ id, title: `[Sample] ${title}`, year: 2026, venueShort, url: 'https://doi.org/10.0000/sample', authors: authors.map((a) => (a.includes(' ') ? { name: a } : { name: a, memberId: a })) });
const papers = [
  P('p1', 'Robot failure consistency and awareness', "CHI '26", ['ramtin', 'Vassilis Kostakos', 'wafa']),
  P('p2', 'Robot redundancy in learning from demonstration', "HRI '26", ['bilal', 'tharaka', 'wafa']),
  P('p3', 'AR feedback for kinesthetic teaching', "DIS '26", ['bilal', 'tharaka', 'Ada Outside', 'wafa']),
  P('p4', 'Difficulty-indexed haptic assistance', 'ACRA 2026', ['nguyen', 'andrew', 'wafa']),
  P('p5', 'Grounding and communication effort', 'THRI', ['yan', 'sarah', 'wafa']),
  P('p6', 'Relational risk and trust in AI', 'IJHCS', ['sarah', 'Ben Faraway', 'wafa']),
  P('p7', 'Inter-robot requests and trust', 'HRI 2027', ['yan', 'ramtin', 'wafa']),
  P('p8', 'Exertion-aware cobots', 'RO-MAN 2026', ['jian', 'andrew', 'Ada Outside']),
];
const vocabWords = [['kinesthetic', 3, 11.2], ['trust', 4, 6.4], ['failure', 3, 5.1], ['haptic', 3, 4.8], ['redundancy', 3, 4.2], ['grounding', 3, 3.9], ['demonstration', 3, 3.1], ['teaming', 3, 2.9], ['manipulator', 3, 2.6], ['awareness', 3, 2.4], ['fitts', 3, 2.2], ['effort', 3, 2.1], ['cobot', 3, 2.0], ['request', 3, 1.9], ['assistance', 3, 1.8]];
const R = {
  generatedAt: new Date().toISOString(), reviewed: false, sample: true, year: 2026,
  totals: { papers: papers.length, citations: 1234, stamps: 12, participants: 412 },
  papers,
  vocabulary: { peerPapers: 1800, terms: vocabWords.map(([term, n, ratio], i) => ({ term, labPapers: n, labRate: n / 8, peerRate: n / 8 / ratio, ratio, paperIds: papers.slice(i % 5, (i % 5) + n).map((p) => p.id) })) },
  venues: [{ short: 'RO-MAN 2026', full: 'IEEE International Conference on Robot and Human Interactive Communication', year: 2026, paperIds: ['p8'] }, { short: "HRI '26", full: 'Proceedings of the 2026 ACM/IEEE International Conference on Human-Robot Interaction', year: 2026, paperIds: ['p2'] }],
  network: {
    window: [2026, 2026], widened: false, firstTimePairs: 3, mostConnected: 'wafa', highlight: 'Andrew and Nguyen: a first-time pair, straight to a Best Paper.',
    nodes: [
      ['wafa', 0, 0, 7, false], ['ramtin', -0.5, -0.3, 2, false], ['bilal', 0.45, -0.4, 2, false], ['tharaka', 0.65, 0.05, 2, false], ['nguyen', -0.3, 0.55, 1, false], ['andrew', 0.1, 0.65, 2, false], ['yan', -0.6, 0.15, 2, false], ['sarah', -0.35, -0.65, 2, false], ['jian', 0.5, 0.5, 1, false],
      ['melanie', 0.95, -0.3, 0, true], ['tejas', 0.7, 0.75, 0, true], ['hugo', -0.1, 1, 0, true], ['cyrus', -0.85, 0.55, 0, true], ['grace', -1, -0.1, 0, true], ['hao', -0.7, -0.75, 0, true], ['farshad', 0.2, -1, 0, true],
    ].map(([id, x, y, p, ring]) => ({ id, name: id, papers: p, x, y, ring })),
    edges: [
      ['wafa', 'ramtin', ['p1', 'p7'], false], ['wafa', 'bilal', ['p2', 'p3'], false], ['bilal', 'tharaka', ['p2', 'p3'], false], ['wafa', 'tharaka', ['p2', 'p3'], false],
      ['nguyen', 'andrew', ['p4'], true], ['wafa', 'nguyen', ['p4'], true], ['wafa', 'andrew', ['p4'], true], ['yan', 'sarah', ['p5'], false], ['wafa', 'yan', ['p5', 'p7'], false], ['wafa', 'sarah', ['p5', 'p6'], false], ['yan', 'ramtin', ['p7'], false], ['jian', 'andrew', ['p8'], false],
    ].map(([a, b, papers, firstTime]) => ({ a, b, papers, firstTime })),
  },
  collaborators: [
    { id: 'c1', name: 'Vassilis Kostakos', years: [2019, 2021, 2022, 2023, 2024, 2025, 2026], badge: 'streak', streak: 5, papers2026: ['p1'] },
    { id: 'c2', name: 'Ada Outside', years: [2014, 2015, 2022, 2026], badge: 'reunion', gap: 4, papers2026: ['p3', 'p8'] },
    { id: 'c3', name: 'Ben Faraway', years: [2026], badge: 'new', papers2026: ['p6'] },
    { id: 'c4', name: 'Cleo Returner', years: [2018, 2023, 2026], badge: 'comeback', gap: 2, papers2026: ['p6'] },
  ],
  participants: { total: 412, gameEnabled: true, studies: [
    { paperId: 'p1', short: 'Robot failure consistency', n: 120, source: 'abstract', snippet: '…an online study with 120 participants…', setting: 'online', mode: 'auto' },
    { paperId: 'p2', short: 'Redundancy in LfD', n: 24, source: 'abstract', snippet: '(N = 24)', setting: 'lab', mode: 'auto' },
    { paperId: 'p3', short: 'AR kinesthetic teaching', n: 18, source: 'fulltext', snippet: '18 participants', setting: 'lab', mode: 'auto' },
    { paperId: 'p5', short: 'Grounding effort', n: 250, source: 'abstract', snippet: 'a study with 250 people', setting: 'online', mode: 'auto' },
  ] },
  robots: [{ name: 'Franka', paperIds: ['p2', 'p3', 'p4'] }, { name: 'Tiago', paperIds: ['p7'] }, { name: 'Furhat', paperIds: [] }, { name: 'Booster', paperIds: [] }],
  hall: ['evergreen', 'deepcut', 'breakout'].map((kind, k) => {
    const mk = (i, val, title, y) => ({ id: `h${k}${i}`, title: `[Sample] ${title}`, url: 'https://doi.org/10.0000/sample', venue: 'HRI', year: y, coauthors: ['Wafa Johal'], citationsByYear: Object.fromEntries(Array.from({ length: 2026 - y + 1 }, (_, j) => [String(y + j), 3 + ((j * 7 + i * 3) % 11)])), total: 80 - i * 20, c2026: 14 - i * 3, value: val });
    return { kind, question: { evergreen: 'Which paper has been cited every single year for the longest run?', deepcut: 'Which is our oldest paper still cited in 2026?', breakout: 'Which paper broke out in 2026?' }[kind], valueLabel: { evergreen: 'years in a row', deepcut: 'published', breakout: '× vs 2025' }[kind], answer: mk(0, 9, 'The long-runner', 2015), distractors: [mk(1, 5, 'A steady paper', 2016), mk(2, 3, 'Another paper', 2017)] };
  }),
  archive: {
    byYear: Array.from({ length: 13 }, (_, i) => ({ year: 2014 + i, citations: [12, 30, 44, 28, 51, 60, 38, 70, 95, 80, 110, 64, 9][i] })),
    medianAge: 5, mostCitedYear: 2024, yearsCited: 13,
    countries: [['AU', 'Australia', 40], ['US', 'United States', 33], ['DE', 'Germany', 21], ['GB', 'United Kingdom', 18], ['FR', 'France', 12], ['CN', 'China', 25], ['JP', 'Japan', 9], ['CH', 'Switzerland', 8], ['CA', 'Canada', 7], ['BR', 'Brazil', 3]].map(([iso2, name, count]) => ({ iso2, name, count })),
    sightings: [
      { org: 'Sample Robotics Pty Ltd', sector: 'Industry', citingTitle: '[Sample] A citing industry paper', city: 'Sydney', country: 'Australia', labPaperId: 'p2', labPaperTitle: '[Sample] Robot redundancy in LfD' },
      { org: 'Sample Hospital', sector: 'Health', citingTitle: '[Sample] Rehab robots in the ward', city: '', country: 'Germany', labPaperId: 'p4', labPaperTitle: '[Sample] Haptic assistance' },
    ],
    surprising: [],
  },
  twin: { mode: 'mutual', widened: false, window: [2026, 2026], groups: [
    { senior: 'Sample Senior A', institution: 'Sample University', country: 'Sweden', theyCitedUs: 9, weCitedThem: 7, score: 7, papers: 11, links: [{ ours: 'Robot failure consistency', theirs: 'Their paper 1', weight: 3 }, { ours: 'Inter-robot requests', theirs: 'Their paper 2', weight: 2 }, { ours: 'Grounding effort', theirs: 'Their paper 1', weight: 2 }] },
    { senior: 'Sample Senior B', institution: 'Sample Tech', country: 'Japan', theyCitedUs: 6, weCitedThem: 4, score: 4, papers: 6, links: [] },
    { senior: 'Sample Senior C', institution: 'Sample Institute', country: 'USA', theyCitedUs: 3, weCitedThem: 5, score: 3, papers: 5, links: [] },
    { senior: 'Sample Senior D', institution: null, country: null, theyCitedUs: 2, weCitedThem: 2, score: 2, papers: 3, links: [] },
  ] },
  shoulders: { refs: 486, medianAge: 6, foundationalCutoff: 2016, byYear: Array.from({ length: 40 }, (_, i) => ({ year: 1987 + i, count: Math.round(Math.max(0, (i - 15) * 1.6 + ((i * 13) % 7))) })), oldest: { title: '[Sample] A foundational paper', year: 1954 }, rarest: { title: '[Sample] A rare find', year: 2003, citations: 1 } },
  chat: {
    window: ['2026-01-01', '2026-12-05'], nodes: ['ramtin', 'bilal', 'tharaka', 'nguyen', 'andrew', 'yan', 'sarah', 'jian', 'melanie', 'tejas', 'hugo', 'cyrus', 'grace', 'hao', 'farshad'],
    edges: [['yan', 'sarah', 40], ['bilal', 'tharaka', 31], ['andrew', 'nguyen', 22], ['melanie', 'jian', 15], ['ramtin', 'yan', 12], ['sarah', 'melanie', 9], ['tejas', 'cyrus', 6], ['hugo', 'andrew', 5], ['grace', 'hao', 4], ['farshad', 'sarah', 8]].map(([a, b, count]) => ({ a, b, count })),
    emoji: [['slightly_smiling_face', '🙂', 90], ['tada', '🎉', 70], ['blush', '😊', 50], ['mechanical_arm', '🦾', 40], ['clap', '👏', 30], ['fire', '🔥', 20], ['partyparrot', null, 15]].map(([name, char, count]) => ({ name, char, count })),
    sharers: [{ memberId: 'melanie', topic: 'EEG' }, { memberId: 'yan', topic: 'trust' }, { memberId: 'andrew', topic: 'haptics' }, { memberId: 'sarah', topic: 'workshop' }, { memberId: 'jian', topic: 'fatigue' }],
  },
  crossword: null,
  fallbacks: ['(sample fixture)'],
};
fs.writeFileSync(new URL('../content/research.sample.json', import.meta.url), JSON.stringify(R, null, 2) + '\n');
console.log('wrote content/research.sample.json');
