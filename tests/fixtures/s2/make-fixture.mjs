// Generates a small FAKE Semantic Scholar dataset for offline tests:  node tests/fixtures/s2/make-fixture.mjs
// Record shapes mirror the Graph API. Nothing here is real data except handwritten titles reused for matching.
import fs from 'node:fs';
const dir = new URL('./', import.meta.url);
const A = (id, name) => ({ authorId: id, name });
const M = { wafa: A('1', 'Wafa Johal'), ramtin: A('2', 'Ramtin Tabatabaei'), bilal: A('3', 'Muhammad Bilal'), tharaka: A('4', 'Tharaka Ratnayake'), yan: A('5', 'Yan Zhang'), sarah: A('6', 'Sarah Schömbs'), nguyen: A('7', 'Nguyen Le'), andrew: A('8', 'Andrew Razjigaev'), jian: A('9', 'Jian Zhang') };
const X = { kostakos: A('x1', 'Vassilis Kostakos'), ada: A('x2', 'Ada Outside'), ben: A('x3', 'Ben New'), cleo: A('x4', 'Cleo Returner') };
const roster = { members: [
  ['wafa', 'Wafa Johal', ['1'], { lead: true, excludeFromChat: true }], ['ramtin', 'Ramtin Tabatabaei', ['2']], ['bilal', 'Muhammad Bilal', ['3']], ['tharaka', 'Tharaka Ratnayake', ['4']],
  ['yan', 'Yan Zhang', ['5']], ['sarah', 'Sarah Schömbs', ['6']], ['nguyen', 'Nguyen Le', ['7']], ['andrew', 'Andrew Razjigaev', ['8']], ['jian', 'Jian Zhang', ['9']], ['melanie', 'Melanie Baumgartner', ['10']],
].map(([id, name, s2Ids, extra]) => ({ id, name, s2Ids, role: '', joined: null, ...(extra ?? {}) })) };

const P = (paperId, year, title, venue, authors, abstract = null, extra = {}) => ({ paperId, title, year, venue, publicationVenue: null, externalIds: { DOI: `10.9999/${paperId}` }, abstract, authors, citationCount: 0, publicationDate: `${year}-06-01`, openAccessPdf: null, fieldsOfStudy: ['Computer Science'], ...extra });
const lab = [
  P('L26a', 2026, "Oops, I Did It Again (But I Know It): Robot Failure Consistency and Awareness in Human-Robot Collaboration", 'Proceedings of the 2026 CHI Conference on Human Factors in Computing Systems', [M.ramtin, X.kostakos, M.wafa],
    'Robot failure shapes trust. In an online study with 120 participants watching a TIAGo robot, consistent failure and failure awareness changed trust and collaboration.'),
  P('L26b', 2026, 'Investigating the Impact of Robot Degree of Redundancy on Learning from Demonstration', 'Proceedings of the 2026 ACM/IEEE International Conference on Human-Robot Interaction', [M.bilal, M.tharaka, M.wafa],
    'Kinesthetic teaching of a redundant Franka Emika Panda arm. A lab study (N = 24) compared redundancy levels for kinesthetic demonstration and trust in the learned skill.'),
  P('L26c', 2026, 'Augmented Reality Feedback for Kinesthetic Robot Teaching', 'Designing Interactive Systems Conference', [M.bilal, M.tharaka, X.ada, M.wafa],
    'Augmented reality feedback during kinesthetic teaching of a Franka arm. 18 participants taught demonstration trajectories with haptic and visual feedback.'),
  P('L26d', 2026, "Flattening Fitts' Law: Difficulty-Indexed Haptic Assistance for Reaching Tasks", 'Australasian Conference on Robotics and Automation', [M.nguyen, M.andrew, M.wafa],
    "Haptic assistance indexed by Fitts difficulty flattens reaching time on a Franka arm. Study 1 (N = 12) and Study 2 (N = 16) used kinesthetic guidance; 28 participants in total."),
  P('L26e', 2026, 'Grounding and Communication Effort in Human-Robot Collaboration', 'ACM Transactions on Human-Robot Interaction', [M.yan, M.sarah, M.wafa],
    'Grounding effort predicts trust in collaboration. We report a study with 250 people recruited online, and haptic cues for grounding.'),
  P('L26f', 2026, "Communicating an AI's Relational Risk", 'International Journal of Human-Computer Studies', [M.sarah, X.ben, M.wafa],
    'Relational risk and trust in conversational agents. Interviews with twenty-four participants explored grounding of trust.'),
  P('L26g', 2026, 'Exertion-Aware Cobots', '2026 35th IEEE International Conference on Robot and Human Interactive Communication (RO-MAN)', [M.jian, M.andrew, X.ada, X.cleo],
    'Fatigue and exertion during physical collaboration with a Booster humanoid and a cobot.'),
  P('L26h', 2026, 'Responding to Inter-Robot Requests', 'arXiv.org', [M.yan, M.ramtin], 'Inter-robot requests influence trust and team dynamics in multi-robot collaboration.', { externalIds: { ArXiv: '2601.00001' } }),
  // history
  P('O14', 2014, 'An Early Child-Robot Learning Study', 'HRI', [X.ada, M.wafa]),
  P('O15', 2015, 'The Long-Runner Paper', 'International Journal of Social Robotics', [M.wafa, X.ada]),
  P('O16', 2016, 'A Steady Paper', 'RO-MAN', [M.wafa]),
  P('O18', 2018, 'Handwriting Robots', 'HRI', [M.wafa, X.cleo]),
  ...[2019, 2021, 2022, 2023, 2024, 2025].map((y) => P(`K${y}`, y, `Kostakos Collab ${y}`, 'CHI', [M.wafa, X.kostakos])),
  P('O22', 2022, 'The Breakout Paper', 'CSCW', [M.wafa, X.ada]),
  P('O23', 2023, 'A Rising Paper', 'HRI', [M.wafa, X.cleo, M.bilal]),
  P('O24', 2024, 'Earlier Pairs', 'HRI', [M.wafa, M.ramtin, M.bilal, M.tharaka, M.sarah]),
  P('O25', 2025, 'Grounding Precursor', 'HRI', [M.yan, M.sarah, M.wafa]),
];
// each member's list (duplicates across members on purpose: dedupe is tested)
const authorPapers = {};
for (const m of roster.members) for (const id of m.s2Ids) authorPapers[id] = lab.filter((p) => p.authors.some((a) => a.authorId === id));

let cn = 0;
const C = (year, authors, title, fields = ['Computer Science']) => ({ paperId: `C${++cn}`, title: title ?? `Citing paper ${cn}`, year, authors, fieldsOfStudy: fields, externalIds: {} });
const out = (id, name) => A(id, name);
const citations = {};
const add = (pid, ...cs) => { (citations[pid] ??= []).push(...cs); };
for (let y = 2016; y <= 2026; y++) add('O15', C(y, [out(`o${y}`, `Outsider ${y}`)]));
add('O15', C(2026, [M.wafa], 'A self-citation (must be ignored)'));
add('O14', C(2020, [out('o1', 'Old Fan')]), C(2026, [out('o2', 'Deep Fan')]));
for (const y of [2024, 2025, 2026]) add('O16', C(y, [out(`s${y}`, 'Steady Fan')]));
add('O22', ...Array.from({ length: 2 }, () => C(2025, [out('b1', 'Breakout Fan')])), ...Array.from({ length: 12 }, (_, i) => C(2026, [out(`b${i}`, `Breakout Fan ${i}`)])));
add('O23', ...Array.from({ length: 5 }, () => C(2025, [out('r1', 'Rising Fan')])), ...Array.from({ length: 11 }, (_, i) => C(2026, [out(`r${i}`, `Rising Fan ${i}`)])));
add('O18', C(2026, [out('h1', 'Handwriting Fan')]));
// twin-lab groups (last author is the group)
const G = { g1: A('g1', 'Prof Twin'), g2: A('g2', 'Prof Second'), g3: A('g3', 'Prof Third'), g4: A('g4', 'Prof Fourth') };
add('L26a', C(2026, [out('t1', 'Student T1'), G.g1], 'Twin cites failure'), C(2026, [G.g4], 'Fourth cites us A'));
add('L26b', C(2026, [out('t2', 'Student T2'), G.g1], 'Twin cites redundancy'), C(2026, [out('t5', 'Student T5'), G.g2], 'Second cites us A'), C(2026, [G.g4], 'Fourth cites us B'));
add('L26e', C(2026, [out('t3', 'Student T3'), G.g1], 'Twin cites grounding'), C(2026, [G.g2], 'Second cites us B'), C(2026, [out('t9', 'Student T9'), G.g3], 'Third cites us A'), C(2026, [G.g4], 'Fourth cites us C'), C(2026, [G.g4], 'Fourth cites us D'));
add('L26d', C(2026, [G.g3], 'Third cites us B'), C(2026, [out('x1', 'Vassilis Kostakos')], 'Recent co-author cites us (ignored for twin)'));
// sightings / surprising fields
add('L26b', C(2026, [out('ind1', 'Industry Researcher')], 'Industrial cobot programming in practice'));
add('L26a', C(2026, [out('hos1', 'Clinician Researcher')], 'Robots on the ward', ['Medicine']));
add('O15', C(2026, [out('psy1', 'Psych Researcher')], 'Children learning with robots', ['Psychology']));

const R = (id, year, title, authors, citationCount) => ({ paperId: id, title, year, authors, citationCount, externalIds: {} });
const references = {
  L26a: [R('F54', 1954, 'The information capacity of the human motor system', [A('f1', 'P. M. Fitts')], 9000), R('T1a', 2024, 'Twin paper one', [A('u1', 'Someone'), G.g1], 40), R('T2a', 2023, 'Second paper one', [G.g2], 12)],
  L26b: [R('T1b', 2025, 'Twin paper two', [G.g1], 9), R('T2b', 2022, 'Second paper two', [G.g2], 5), R('T3a', 2021, 'Third paper one', [G.g3], 7)],
  L26d: [R('F54', 1954, 'The information capacity of the human motor system', [A('f1', 'P. M. Fitts')], 9000), R('T1a', 2024, 'Twin paper one', [A('u1', 'Someone'), G.g1], 40), R('T3b', 2020, 'Third paper two', [G.g3], 3)],
  L26e: [R('RAR', 2003, 'An obscure workshop note', [A('ob', 'Obscure Author')], 1), R('Z0', 2010, 'Never cited', [A('z', 'Z')], 0), R('T4a', 2019, 'Fourth paper one', [G.g4], 20), R('T4b', 2018, 'Fourth paper two', [G.g4], 30), R('T2c', 2024, 'Second paper three', [G.g2], 2)],
};
const affiliations = {
  g1: ['KTH Royal Institute of Technology, Stockholm, Sweden'], g2: ['Toyota Research Institute'], g3: ['University of Tokyo, Japan'], g4: ['ETH Zürich'],
  t1: ['KTH Royal Institute of Technology'], ind1: ['Toyota Research Institute'], hos1: ['Royal Melbourne Hospital'], psy1: ['University of Edinburgh, UK'],
  b0: ['Carnegie Mellon University, Pittsburgh, USA'], b1: ['Technical University of Munich, Germany'], r0: ['Monash University, Melbourne'],
};
const words = ['robot', 'interaction', 'social', 'study', 'participants', 'navigation', 'speech', 'gesture', 'children', 'learning', 'emotion', 'design', 'virtual', 'agent', 'users', 'mobile', 'perception', 'trust'];
const peers = Array.from({ length: 60 }, (_, i) => ({ paperId: `peer${i}`, year: 2026, venue: 'HRI', title: `Peer paper ${i}`, abstract: `A ${words[i % words.length]} and ${words[(i * 7) % words.length]} paper about ${words[(i * 3) % words.length]} with a robot.` }));
const fullTexts = { L26h: 'Introduction\nPrior work ran a study with 300 participants [4].\nMethod\nWe recruited 36 participants from the university.\nResults\nAll 36 participants completed the task.' };

const w = (f, d) => fs.writeFileSync(new URL(f, dir), JSON.stringify(d, null, 1) + '\n');
w('authors.json', roster); w('authorPapers.json', authorPapers); w('citations.json', citations); w('references.json', references); w('affiliations.json', affiliations); w('peers.json', peers); w('fullTexts.json', fullTexts);
console.log('fixture written');
