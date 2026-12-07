// Page 9 — In the lab: participants game (front) and robot leaderboard (back).
import './lab-floor.css';
import { h, s, fmt } from '../lib/dom';
import { flipSheet, takeaway, gameBar, markRevealed, countUp, type PageModule, type PageCtx } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { scoreParticipantGuess, applyParticipantOverrides, participantTotal, biggestStudy, PARTICIPANTS_MAX_POINTS, PARTICIPANTS_CLOSE_POINTS } from '../lib/games/participants';
import type { ParticipantStudy } from '../types';

const GAME = 'participants';
const SETTING_LABEL: Record<string, string> = { lab: 'In the lab', online: 'Online', field: 'In the field' };

const page: PageModule = (ctx) => {
  const studies = applyParticipantOverrides(ctx.R.participants.studies, ctx.H.participants).sort((a, b) => b.n - a.n);
  const total = participantTotal(studies);
  const gameOn = ctx.R.participants.gameEnabled && studies.length >= 3;
  const front = gameOn ? participantsGame(ctx, studies, total) : participantsCards(ctx, studies, total);
  return { el: flipSheet(front, robotsBack(ctx), { gateDetails: gameOn, detailsLabel: 'See the robot leaderboard ↻' }) };
};

function studyCards(studies: ParticipantStudy[]): HTMLElement {
  return h('div', { class: 'study-strip', role: 'list', 'data-noswipe': true }, studies.map((st) =>
    h('div', { class: 'study card', role: 'listitem' },
      h('div', { class: 'study-n' }, fmt(st.n)),
      h('div', { class: 'study-l mono' }, 'people'),
      h('div', { class: 'study-t' }, st.short),
      st.setting ? h('span', { class: 'tag' }, SETTING_LABEL[st.setting] ?? st.setting) : null)));
}

function revealBlock(studies: ParticipantStudy[], total: number, extra?: HTMLElement): (HTMLElement | string)[] {
  const big = biggestStudy(studies);
  return [
    h('p', { class: 'mono muted', style: 'margin:0' }, 'At least'),
    h('div', { class: 'big-number', 'data-countup': total }, fmt(total)),
    h('p', { class: 'dek' }, `people took part in the studies behind our ${studies.length} papers that reported a sample.`),
    extra ?? '',
    studyCards(studies),
    takeaway(big ? `Biggest single study: ${fmt(big.n)} people.` : 'Every study counts.'),
  ];
}

function participantsGame(ctx: PageCtx, studies: ParticipantStudy[], total: number): HTMLElement {
  registerGame(GAME, PARTICIPANTS_MAX_POINTS);
  const { max, step, question } = ctx.H.participants;
  const wrap = h('div', {});
  const body = h('div', {});
  let done = false;

  const finish = (guess: number | null) => {
    if (done) return; done = true;
    const pts = guess === null ? 0 : scoreParticipantGuess(guess, total);
    setScore(GAME, pts, true);
    bar.status.textContent = `${pts} / ${PARTICIPANTS_MAX_POINTS} pts`;
    bar.skip.hidden = true;
    const verdict = guess === null ? null
      : h('p', { class: 'game-done' }, `You guessed ${fmt(guess)}. ${pts === PARTICIPANTS_MAX_POINTS ? `Within 10%: ${pts} points!` : pts === PARTICIPANTS_CLOSE_POINTS ? `Within 25%: ${pts} points.` : 'Not quite: 0 points.'}`);
    const r = h('div', { class: 'reveal-enter', tabindex: '-1' }, ...revealBlock(studies, total, verdict ?? undefined));
    body.replaceChildren(r);
    r.focus({ preventScroll: true });
    r.querySelectorAll<HTMLElement>('[data-countup]').forEach(countUp);
    markRevealed(r);
  };
  const bar = gameBar({ label: 'Game · Guess how many people we met', max: PARTICIPANTS_MAX_POINTS, onSkip: () => finish(null) });

  const slider = h('input', { type: 'range', min: 0, max, step, value: Math.round(max / 4 / step) * step, id: 'pp-slider', 'aria-describedby': 'pp-q' }) as HTMLInputElement;
  const out = h('output', { for: 'pp-slider', class: 'pp-out' }, fmt(Number(slider.value)));
  const sync = () => { out.textContent = fmt(Number(slider.value)); slider.setAttribute('aria-valuetext', `${slider.value} people`); };
  slider.addEventListener('input', sync); sync();
  const nudge = (d: number) => { slider.value = String(Math.max(0, Math.min(max, Number(slider.value) + d))); sync(); };
  const lock = h('button', { class: 'btn accent', type: 'button', 'data-action': 'lock' }, 'Lock in my guess →');
  lock.addEventListener('click', () => finish(Number(slider.value)));

  body.append(
    h('div', { class: 'pp-game', 'data-noswipe': true },
      h('label', { for: 'pp-slider', class: 'sr-only' }, 'Your guess'),
      out,
      h('div', { class: 'pp-row' },
        h('button', { class: 'btn ghost small', type: 'button', 'aria-label': `Minus ${step * 5}`, onclick: () => nudge(-step * 5) }, `−${step * 5}`),
        slider,
        h('button', { class: 'btn ghost small', type: 'button', 'aria-label': `Plus ${step * 5}`, onclick: () => nudge(step * 5) }, `+${step * 5}`)),
      h('div', { class: 'pp-scale mono', 'aria-hidden': 'true' }, h('span', {}, '0'), h('span', {}, fmt(max))),
      h('p', { class: 'muted pp-hint' }, `Within 10% scores ${PARTICIPANTS_MAX_POINTS} points; within 25% scores ${PARTICIPANTS_CLOSE_POINTS}.`),
      h('div', { class: 'btn-row' }, lock)));

  wrap.append(
    h('span', { class: 'eyebrow' }, ctx.page.title),
    h('h2', { class: 'headline', id: 'pp-q' }, question),
    h('p', { class: 'dek' }, 'Count everyone who took part in a study reported in one of our 2026 papers.'),
    bar.el, body);

  if (getScore(GAME)?.done) {
    // already played: show the answer straight away
    done = true;
    const sc = getScore(GAME)!;
    bar.status.textContent = `${sc.score} / ${PARTICIPANTS_MAX_POINTS} pts`; bar.skip.hidden = true;
    body.replaceChildren(h('div', {}, ...revealBlock(studies, total)));
    queueMicrotask(() => markRevealed(body));
  }
  return wrap;
}

function participantsCards(ctx: PageCtx, studies: ParticipantStudy[], total: number): HTMLElement {
  const parts: (HTMLElement | string)[] = [
    h('span', { class: 'eyebrow' }, ctx.page.title),
    h('h2', { class: 'headline' }, 'The people ', h('em', {}, 'in our studies')),
  ];
  if (studies.length) parts.push(...revealBlock(studies, total));
  else parts.push(h('p', { class: 'dek' }, 'Behind every 2026 paper: volunteers who gave their time to work alongside our robots. Thank you.'));
  return h('div', {}, ...parts);
}

// ------------------------------------------------------------------ back: robot leaderboard
interface RobotRow { name: string; papers: number; paperIds: string[]; appearances: { label: string; month: string }[]; footnotes: { label: string; month: string }[]; character?: string; badge?: string; score: number; order: number }

export function robotRows(ctx: Pick<PageCtx, 'H' | 'R'>): RobotRow[] {
  const rows = new Map<string, RobotRow>();
  ctx.H.robots.forEach((r, i) => rows.set(r.name.toLowerCase(), {
    name: r.name, papers: 0, paperIds: [], character: r.character, badge: r.badge, order: i, score: 0,
    appearances: r.appearances.filter((a) => !a.footnote), footnotes: r.appearances.filter((a) => a.footnote),
  }));
  ctx.R.robots.forEach((r, i) => {
    const key = r.name.toLowerCase();
    const row = rows.get(key) ?? { name: r.name, papers: 0, paperIds: [], appearances: [], footnotes: [], order: 100 + i, score: 0 };
    row.paperIds = [...new Set([...row.paperIds, ...r.paperIds])];
    row.papers = row.paperIds.length;
    rows.set(key, row);
  });
  const out = [...rows.values()].filter((r) => r.order < 100 || r.papers > 0);
  out.forEach((r) => { r.score = r.papers + r.appearances.length; });
  return out.sort((a, b) => b.score - a.score || a.order - b.order);
}

function robotIcon(): SVGSVGElement {
  const svg = s('svg', { class: 'robot-ico', viewBox: '0 0 40 40', 'aria-hidden': 'true' });
  svg.append(
    s('line', { x1: 20, y1: 3, x2: 20, y2: 9 }), s('circle', { cx: 20, cy: 3, r: 2.2 }),
    s('rect', { x: 7, y: 9, width: 26, height: 19, rx: 6 }),
    s('circle', { class: 'eye', cx: 15, cy: 18, r: 2.6 }), s('circle', { class: 'eye', cx: 25, cy: 18, r: 2.6 }),
    s('rect', { x: 11, y: 30, width: 18, height: 7, rx: 3 }));
  return svg;
}

function robotsBack(ctx: PageCtx): HTMLElement {
  const rows = robotRows(ctx);
  const card = (r: RobotRow, rank: number) => h('div', { class: `robot card rank-${rank}` },
    h('div', { class: 'robot-head' }, robotIcon(), h('div', {}, h('div', { class: 'robot-rank mono' }, `#${rank}`), h('div', { class: 'robot-name' }, r.name))),
    r.badge ? h('span', { class: 'tag award' }, r.badge) : null,
    h('div', { class: 'robot-score' }, h('span', { class: 'robot-total' }, String(r.score)), h('span', { class: 'mono muted' }, r.score === 1 ? ' pt' : ' pts')),
    h('div', { class: 'robot-parts mono' },
      h('span', {}, `${r.papers} paper${r.papers === 1 ? '' : 's'}`), ' + ',
      h('span', {}, `${r.appearances.length} appearance${r.appearances.length === 1 ? '' : 's'}`)),
    r.character ? h('p', { class: 'robot-char' }, r.character) : null,
    r.appearances.length ? h('p', { class: 'muted robot-apps' }, r.appearances.map((a) => `${a.label} (${a.month})`).join(' · ')) : null,
    r.footnotes.length ? h('p', { class: 'muted robot-foot' }, '* Also: ', r.footnotes.map((a) => `${a.label} (${a.month})`).join(' · '), ', before this year.') : null);

  const top = rows.slice(0, 3);
  const podiumOrder = top.length === 3 ? [top[1], top[0], top[2]] : top;
  const leader = rows[0];
  return h('div', {},
    h('span', { class: 'eyebrow' }, 'Robot leaderboard'),
    h('h2', { class: 'headline' }, 'Who had the ', h('em', {}, 'busiest year'), '?'),
    h('p', { class: 'dek' }, 'One point for every 2026 paper that mentions the robot, plus one for every public appearance.'),
    h('div', { class: 'podium', role: 'list' }, podiumOrder.map((r) => {
      const rank = rows.indexOf(r) + 1;
      return h('div', { class: `podium-step p${rank}`, role: 'listitem' },
        h('div', { class: 'podium-name' }, r.name), h('div', { class: 'podium-block' }, h('span', { class: 'mono' }, `${rank}`)));
    })),
    h('div', { class: 'robot-list' }, rows.map((r, i) => card(r, i + 1))),
    leader ? takeaway(`${leader.name} leads with ${leader.score} points: ${leader.papers} paper${leader.papers === 1 ? '' : 's'} and ${leader.appearances.length} appearance${leader.appearances.length === 1 ? '' : 's'}.`) : '');
}

export default page;
