import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
const H = JSON.parse(fs.readFileSync(new URL('../content/2026.json', import.meta.url), 'utf8')) as { pages: { id: string }[] };

const OUT = 'screenshots';

/** Problems with layout inside the active face: horizontal overflow or clipped text. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const probs: string[] = [];
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > vw + 1) probs.push(`document scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
    const active = document.querySelector('.page:not([inert]) .face:not([inert])') as HTMLElement | null;
    if (!active) return ['no active face'];
    if (active.scrollWidth > active.clientWidth + 1) probs.push(`active face overflows horizontally (${active.scrollWidth} > ${active.clientWidth})`);
    const all = Array.from(active.querySelectorAll<HTMLElement>('*')).filter((el) => !(el instanceof SVGElement) || el.tagName.toLowerCase() === 'svg');
    const scrollers = all.filter((el) => { const ox = getComputedStyle(el).overflowX; return ox === 'auto' || ox === 'scroll'; });
    const inScroller = (el: Element) => scrollers.some((sc) => sc !== el && sc.contains(el));
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el.closest('.sr-only')) continue;
      if (inScroller(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.position === 'fixed') continue;
      if (r.right > vw + 2 || r.left < -2) probs.push(`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} sticks out (${Math.round(r.left)}–${Math.round(r.right)} of ${vw})`);
      const clipX = ['hidden', 'clip'].includes(cs.overflowX) && cs.textOverflow !== 'ellipsis';
      if (clipX && el.scrollWidth > el.clientWidth + 2 && el.childElementCount === 0 && (el.textContent ?? '').trim()) probs.push(`text clipped in ${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}: "${(el.textContent ?? '').trim().slice(0, 40)}"`);
    }
    return Array.from(new Set(probs)).slice(0, 12);
  });
}

async function shot(page: Page, name: string, project: string) {
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${project}/${name}.png` });
  const probs = await layoutProblems(page);
  expect.soft(probs, `${project} ${name}`).toEqual([]);
}

async function clickIfVisible(page: Page, selector: string): Promise<boolean> {
  const scoped = selector.split(',').map((x) => `.page:not([inert]) .face:not([inert]) ${x.trim()}`).join(', ');
  const loc = page.locator(scoped).first();
  if (!(await loc.count()) || !(await loc.isVisible())) return false;
  await loc.click({ timeout: 5000 });
  await page.waitForTimeout(250);
  return true;
}

H.pages.forEach((p: { id: string }, i: number) => {
  test(`page ${i + 1} ${p.id}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    const project = info.project.name;
    const tag = `${String(i + 1).padStart(2, '0')}-${p.id}`;

    await page.goto(`./#/${i + 1}`);
    await page.waitForSelector(`#page-${i + 1}`);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.counter')).toHaveText(`${i + 1} / ${H.pages.length}`);
    await shot(page, `${tag}-1-front`, project);

    // Reveal: data-page reveal button, or skip every game step on the page.
    let revealed = await clickIfVisible(page, '[data-action="reveal"]');
    for (let k = 0; k < 8; k++) { if (await clickIfVisible(page, '[data-action="skip"]')) revealed = true; else break; }
    if (revealed) await shot(page, `${tag}-2-reveal`, project);

    if (await clickIfVisible(page, '[data-flip="details"]')) {
      await page.waitForTimeout(500);
      for (let k = 0; k < 4; k++) { if (!(await clickIfVisible(page, '[data-action="reveal"], [data-action="skip"]'))) break; }
      await shot(page, `${tag}-3-back`, project);
    }
    expect(errors, 'console errors').toEqual([]);
  });
});

test('keyboard navigation and counter', async ({ page }) => {
  await page.goto('./#/1');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.counter')).toHaveText(`2 / ${H.pages.length}`);
  await page.keyboard.press('End');
  await expect(page.locator('.counter')).toHaveText(`${H.pages.length} / ${H.pages.length}`);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.counter')).toHaveText(`${H.pages.length - 1} / ${H.pages.length}`);
});

test('site never names a content source', async ({ page }) => {
  await page.goto('./#/1');
  const html = await page.content();
  const text = await page.evaluate(() => document.body.innerText + ' ' + Array.from(document.querySelectorAll('a')).map((a) => a.href).join(' '));
  for (const re of [/slack/i, /semantic\s*scholar/i, /data\s*source/i, /news\s*page/i, /chri-lab\.github\.io/i]) {
    expect(text).not.toMatch(re);
  }
  expect(html).toContain('name="robots" content="noindex"');
});

test('shipped scripts carry no source names or internal notes', async ({ page, request }) => {
  await page.goto('./#/1');
  const srcs = await page.evaluate(() => Array.from(document.querySelectorAll('script[src]')).map((s) => (s as HTMLScriptElement).src));
  for (const src of srcs) {
    const js = await (await request.get(src)).text();
    for (const re of [/slack/i, /semantic\s*scholar/i, /_comment/, /s2Ids/, /previous lab/i, /not lab work/i, /please check/i]) expect(js, `${src} ${re}`).not.toMatch(re);
  }
});
