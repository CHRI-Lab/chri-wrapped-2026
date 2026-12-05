// Page 13 — Lab life: robot diaries + Emoji of the year (front) · The lab's newsroom (back).
import './lab-life.css';
import { h, s, initials } from '../lib/dom';
import { flipSheet, gameBar, markRevealed, takeaway, type PageModule } from '../lib/page';
import { registerGame, setScore, getScore } from '../lib/score';
import { emojiGame, emojiKey, emojiPoints, EMOJI_POINTS, type EmojiItem } from '../lib/games/emoji';
import { momentRows } from '../lib/games/moments';
import { newsroomCandidates, oneLiner, NEWSROOM_POINTS } from '../lib/games/newsroom';

const SOFT = ['#7A9DB8', '#85AD96', '#5A7D96', '#8B5CF6', '#4A8A63', '#6C7280'];

function robotAvatar(name: string, i: number): SVGSVGElement {
  const c = SOFT[i % SOFT.length];
  return s('svg', { class: 'bot', viewBox: '0 0 48 48', 'aria-hidden': 'true', width: 48, height: 48 },
    s('line', { x1: 24, y1: 4, x2: 24, y2: 11, stroke: c, 'stroke-width': 2.5, 'stroke-linecap': 'round' }),
    s('circle', { cx: 24, cy: 4, r: 3, fill: c }),
    s('rect', { x: 7, y: 11, width: 34, height: 28, rx: 9, fill: c }),
    s('rect', { x: 12, y: 17, width: 24, height: 13, rx: 6, fill: '#1A1E26' }),
    s('circle', { cx: 19, cy: 23.5, r: 2.6, fill: '#F7F9FB' }),
    s('circle', { cx: 29, cy: 23.5, r: 2.6, fill: '#F7F9FB' }),
    s('rect', { x: 18, y: 41, width: 12, height: 4, rx: 2, fill: c }),
    s('title', {}, name));
}

function emojiFace(e: EmojiItem, big = true): HTMLElement {
  return e.char
    ? h('span', { class: big ? 'emo' : 'emo sm', role: 'img', 'aria-label': e.name.replace(/_/g, ' ') }, e.char)
    : h('span', { class: 'emo-pill mono' }, `:${e.name}:`);
}

function podium<T>(items: T[], render: (x: T, place: number) => HTMLElement, label: string): HTMLElement {
  // visual order 2 · 1 · 3, reading order 1 · 2 · 3
  const el = h('ol', { class: 'podium', 'aria-label': label });
  items.slice(0, 3).forEach((x, i) => {
    el.append(h('li', { class: `step p${i + 1}` }, h('span', { class: 'place mono' }, ['1st', '2nd', '3rd'][i]), render(x, i)));
  });
  return el;
}

const page: PageModule = (ctx) => {
  const { H, R } = ctx;

  // ---------------------------------------------------------------- diaries
  const robotsOrder = [...new Set(H.diaries.map((d) => d.robot))];
  const diaries = h('div', { class: 'diaries' }, H.diaries.map((d) =>
    h('article', { class: 'diary card' },
      h('div', { class: 'diary-head' }, robotAvatar(d.robot, robotsOrder.indexOf(d.robot)),
        h('div', {}, h('p', { class: 'diary-who' }, d.robot), h('p', { class: 'diary-when mono' }, `Diary · ${d.when}`))),
      h('blockquote', { class: 'diary-text' }, d.text))));

  // ---------------------------------------------------------------- emoji game
  const EG = 'emoji';
  registerGame(EG, EMOJI_POINTS);
  const eg = emojiGame(R.chat, H.emoji);
  const eBar = gameBar({ label: 'Mini-game · Emoji of the year', max: EMOJI_POINTS, onSkip: () => eFinish(null, true) });
  const eFeedback = h('p', { class: 'll-feedback', 'aria-live': 'polite' });
  const eBtns = eg.options.map((o) => {
    const b = h('button', { class: 'emo-btn', type: 'button', 'data-key': emojiKey(o), 'aria-label': o.char ? `${o.char} ${o.name.replace(/_/g, ' ')}` : `:${o.name}:` }, emojiFace(o));
    b.addEventListener('click', () => eFinish(o, false));
    return b;
  });
  const eReveal = h('div', {});
  const eSection = h('section', { class: 'emoji-game', 'aria-label': 'Emoji of the year' },
    h('hr', { class: 'rule' }),
    eBar.el,
    h('h3', { class: 'subhead' }, H.emoji.question),
    h('div', { class: 'emo-grid', role: 'group', 'aria-label': 'Emoji options' }, eBtns),
    eFeedback, eReveal);

  function eFinish(picked: EmojiItem | null, skipped: boolean, restore?: number): void {
    const pts = restore ?? (picked && !skipped ? emojiPoints(picked, eg.answer) : 0);
    if (restore === undefined) setScore(EG, pts, true);
    eBtns.forEach((b) => {
      b.disabled = true;
      if (b.dataset.key === emojiKey(eg.answer)) b.classList.add('is-answer');
      else if (picked && b.dataset.key === emojiKey(picked)) b.classList.add('is-wrong');
    });
    eBar.skip.hidden = true;
    eBar.status.textContent = `Done · ${pts} / ${EMOJI_POINTS} pts`;
    if (restore === undefined && !skipped) eFeedback.textContent = pts ? `Correct. +${pts}` : 'Not quite. Here is the podium.';
    const sig = { name: 'signature', char: H.emoji.signature };
    eReveal.replaceChildren(h('div', { class: 'reveal-enter' },
      podium(eg.podium, (e) => h('div', { class: 'pod-face' }, emojiFace(e)), 'Most-used emoji, first to third'),
      takeaway(`The lab's favourite emoji this year: ${eg.podium.map((e) => e.char ?? `:${e.name}:`).join(', ')}.`),
      h('div', { class: 'card mention' }, h('span', { class: 'tag award' }, 'Special mention'), emojiFace(sig), h('p', {}, H.emoji.signatureNote))));
    markRevealed(eSection);
  }

  const front = h('div', { class: 'lablife' },
    h('span', { class: 'eyebrow' }, 'Lab life'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'Robot ', h('em', {}, 'diaries')),
    h('p', { class: 'dek' }, 'Entries from the lab floor, in their own words.'),
    diaries, eSection);

  const ePrev = getScore(EG);
  if (ePrev?.done) eFinish(null, false, ePrev.score);

  // ---------------------------------------------------------------- newsroom (back)
  let back: HTMLElement | null = null;
  const sharers: { memberId: string; topic?: string; line?: string }[] = R.chat?.sharers?.length ? R.chat.sharers : (H.newsroom.sharers ?? []);
  const nc = newsroomCandidates(sharers);
  if (nc.answer) {
    const NG = 'newsroom';
    registerGame(NG, NEWSROOM_POINTS);
    const nBar = gameBar({ label: 'Game · The newsroom', max: NEWSROOM_POINTS, onSkip: () => nFinish(null, true) });
    const nFeedback = h('p', { class: 'll-feedback', 'aria-live': 'polite' });
    const nBtns = nc.candidates.map((id) => {
      const b = h('button', { class: 'news-btn', type: 'button', 'data-id': id },
        h('span', { class: 'av', 'aria-hidden': 'true' }, initials(ctx.memberName(id))), h('span', {}, ctx.memberName(id)));
      b.addEventListener('click', () => nFinish(id, false));
      return b;
    });
    const nReveal = h('div', {});
    back = h('div', { class: 'newsroom' },
      h('span', { class: 'eyebrow' }, 'The lab\'s newsroom'),
      h('h2', { class: 'headline', tabindex: '-1' }, 'Hold the ', h('em', {}, 'front page')),
      h('p', { class: 'dek' }, 'Links, files and long announcements posted for the whole lab.'),
      nBar.el,
      h('h3', { class: 'subhead' }, H.newsroom.question),
      h('div', { class: 'news-grid', role: 'group', 'aria-label': 'Lab members' }, nBtns),
      nFeedback, nReveal);
    const nFinish = (picked: string | null, skipped: boolean, restore?: number): void => {
      const pts = restore ?? (picked && !skipped && picked === nc.answer ? NEWSROOM_POINTS : 0);
      if (restore === undefined) setScore(NG, pts, true);
      nBtns.forEach((b) => {
        b.disabled = true;
        if (b.dataset.id === nc.answer) b.classList.add('is-answer');
        else if (picked && b.dataset.id === picked) b.classList.add('is-wrong');
      });
      nBar.skip.hidden = true;
      nBar.status.textContent = `Done · ${pts} / ${NEWSROOM_POINTS} pts`;
      if (restore === undefined && !skipped) nFeedback.textContent = pts ? `Correct. +${pts}` : `It was ${ctx.memberName(nc.answer!)}.`;
      nReveal.replaceChildren(h('div', { class: 'reveal-enter' },
        podium(sharers.slice(0, 3), (x, i) => h('div', { class: 'pod-person' },
          h('span', { class: 'av big', 'aria-hidden': 'true' }, initials(ctx.memberName(x.memberId))),
          h('p', { class: 'pod-name' }, ctx.memberName(x.memberId)),
          h('p', { class: 'pod-line' }, x.line ?? oneLiner(x.topic ?? '', H.newsroom.templates, i))), 'Top sharers, first to third'),
        takeaway(`Thank you to ${sharers.slice(0, 3).map((x) => ctx.shortName(x.memberId)).join(', ')} for keeping everyone in the loop.`)));
    };
    const nPrev = getScore(NG);
    if (nPrev?.done) nFinish(null, false, nPrev.score);
  }

  // ---------------------------------------------------------------- most-loved moments (back)
  const rows = momentRows(H, R);
  const emojiCell = (e: { char: string | null; name: string }) => e.char
    ? h('span', { class: 'mm-emoji', title: `:${e.name}:` }, e.char)
    : h('span', { class: 'mm-pill' }, `:${e.name}:`);
  const moments = rows.length ? h('section', { class: 'moments', 'aria-labelledby': 'mm-title' },
    h('span', { class: 'eyebrow' }, 'Leaderboard'),
    h('h3', { class: 'subhead', id: 'mm-title' }, H.moments.title),
    h('p', { class: 'dek' }, H.moments.dek),
    h('ol', { class: 'mm-list' }, rows.map((m) => h('li', { class: 'mm-row' + (m.rank === 1 ? ' top' : '') },
      h('span', { class: 'mm-rank mono', 'aria-label': `Rank ${m.rank}${m.tie ? ', tied' : ''}` }, `${m.rank}${m.tie ? '=' : ''}`),
      h('span', { class: 'mm-head' }, h('span', { class: 'mm-title' }, m.headline), h('span', { class: 'mm-month mono' }, m.month)),
      h('span', { class: 'mm-emojis', 'aria-label': `Top reactions: ${m.emoji.map((e) => e.name).join(', ')}` }, m.emoji.slice(0, 2).map(emojiCell)),
      h('span', { class: 'mm-total mono' }, String(m.total), h('span', { class: 'sr-only' }, ' reactions'))))),
    takeaway(`${rows[0].headline}: the most-loved moment of the year.`)) : null;

  const backEl = back || moments ? h('div', {}, back, moments) : null;
  return { el: flipSheet(front, backEl, { detailsLabel: back ? 'The lab\'s newsroom ↻' : 'Most-loved moments ↻' }) };
};
export default page;
