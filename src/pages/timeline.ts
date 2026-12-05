import './timeline.css';
import { h, initials } from '../lib/dom';
import { flipSheet, type PageModule } from '../lib/page';

const SOFT = ['#46667E', '#3D7353', '#3E5D74', '#6D4AC9', '#2F6B4A', '#5E6472']; // soft cycle, darkened for white initials (>= 4.5:1)

const FULL: Record<string, string> = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };

/** Presentation-only accent from an event's wording: awards, new doctors, arrivals. */
function kindOf(text: string): string {
  if (/🎓|\bDr\b/.test(text)) return ' is-doctor';
  if (/honourable mention|best paper|award|wins?\b|win at|selected for/i.test(text)) return ' is-award';
  if (/arrives|join|new (students|postdocs|master)|starts (a |his |her )?phd|starts his|welcome/i.test(text)) return ' is-arrival';
  return '';
}

const page: PageModule = (ctx) => {
  const { H } = ctx;
  const strip = h('ol', { class: 'tl-strip', 'data-noswipe': true, tabindex: '0', 'aria-label': 'Month by month highlights (scrolls sideways)' },
    H.timeline.map((m, mi) => h('li', { class: 'tl-month' },
      h('div', { class: 'tl-head' },
        h('span', { class: 'tl-num mono', 'aria-hidden': 'true' }, String(mi + 1).padStart(2, '0')),
        h('h3', { class: 'tl-m' }, FULL[m.month] ?? m.month),
        h('span', { class: 'tl-count mono' }, `${m.items.length} ${m.items.length === 1 ? 'highlight' : 'highlights'}`)),
      h('ul', { class: 'tl-events' }, m.items.map((it) => h('li', { class: `tl-event${kindOf(it)}` }, it))))));
  strip.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); strip.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * 300, behavior: 'smooth' }); }
  });
  const faces = h('ul', { class: 'faces' }, H.newFaces.map((p, i) =>
    h('li', { class: 'face-card card' },
      h('span', { class: 'avatar', 'aria-hidden': 'true', style: `background:${SOFT[i % SOFT.length]}` }, initials(p.name)),
      h('div', {},
        h('strong', { class: 'fc-name' }, p.name),
        h('div', { class: 'fc-role mono' }, [p.role, p.origin].filter(Boolean).join(' · ')),
        p.month ? h('div', { class: 'fc-month mono muted' }, `Joined ${p.month}`) : null))));
  const front = h('div', {},
    h('span', { class: 'eyebrow' }, 'Timeline'),
    h('h2', { class: 'headline', tabindex: '-1' }, 'Twelve months, ', h('em', {}, 'one lab')),
    h('p', { class: 'dek' }, 'Scroll the strip sideways for the year, month by month.'),
    strip,
    h('h3', { class: 'subhead', style: 'margin-top:28px' }, `New faces · ${H.newFaces.length}`),
    faces);
  return { el: flipSheet(front) };
};
export default page;
