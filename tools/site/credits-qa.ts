/**
 * Browser QA for /credits (Chrome for Testing via render/browser.ts, never the user's Chrome), with a dev server up:
 *   npx tsx tools/site/credits-qa.ts http://127.0.0.1:<port> <outDir>
 * Writes screenshots (<outDir>/*.png, small copies in <outDir>/small/) and <outDir>/report.json, and prints the report.
 * Desktop 1440x900 and phone 390x844 (DPR 2, touch): screenshots (viewport at several scrolls, and full page),
 * horizontal overflow, console errors, keyboard order, anchors, internal links, the footer and menu links.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch } from '../../render/browser.ts';

const [base, outDir] = process.argv.slice(2);
mkdirSync(`${outDir}/small`, { recursive: true });
const report: Record<string, unknown> = {};
const browser = await launch();

async function ctxFor(vp: 'd' | 'm', reduced = false) {
  return browser.newContext(
    vp === 'm'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' },
  );
}
const small = (f: string) => execFileSync('sips', ['-Z', '960', f, '--out', f.replace(outDir, `${outDir}/small`)], { stdio: 'ignore' });

for (const vp of ['d', 'm'] as const) {
  const ctx = await ctxFor(vp);
  const page = await ctx.newPage();
  const logs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) logs.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${base}/credits`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const W = innerWidth;
    const over = [...document.querySelectorAll<HTMLElement>('main *')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > W + 0.5 || r.left < -0.5);
    }).slice(0, 12).map((el) => `${el.tagName}.${el.className} right=${Math.round(el.getBoundingClientRect().right)}`);
    const ids = new Set([...document.querySelectorAll('[id]')].map((e) => e.id));
    const anchors = [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map((a) => a.getAttribute('href')!);
    const badAnchors = anchors.filter((h) => !ids.has(h.slice(1)));
    const links = [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')].map((a) => ({ href: a.href, text: a.textContent?.trim().slice(0, 40), blank: a.target === '_blank' }));
    return {
      title: document.title, h1: document.querySelector('h1')?.textContent, scrollW: document.documentElement.scrollWidth, innerW: W,
      height: document.documentElement.scrollHeight, over, badAnchors, anchorCount: anchors.length, links,
      h2: [...document.querySelectorAll('main h2')].map((h) => h.textContent), h3: [...document.querySelectorAll('main h3')].map((h) => h.textContent),
      rows: document.querySelectorAll('.cr-row').length,
    };
  });
  report[`${vp}-page`] = { ...info, links: info.links.length };
  report[`${vp}-links`] = info.links;
  // viewport shots down the page
  const H = info.height;
  const stops = vp === 'd' ? [0, 0.12, 0.28, 0.45, 0.62, 0.8, 1] : [0, 0.1, 0.2, 0.32, 0.45, 0.58, 0.72, 0.86, 1];
  for (const [i, f] of stops.entries()) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(f * (H - (vp === 'd' ? 900 : 844))));
    await page.waitForTimeout(450);
    const file = `${outDir}/${vp}-${String(i).padStart(2, '0')}.png`;
    await page.screenshot({ path: file });
    small(file);
  }
  // keyboard: from the top, Tab through the page and record what takes focus
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const order: string[] = [];
  let invisible = 0;
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(120);
    const f = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a === document.body) return null;
      const r = a.getBoundingClientRect();
      const cs = getComputedStyle(a);
      const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
      const onScreen = r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0;
      return { t: `${a.tagName.toLowerCase()} "${(a.textContent ?? '').trim().slice(0, 28)}" ${a.getAttribute('href') ?? ''}`, ring, onScreen };
    });
    if (!f) { order.push('(body)'); continue; }
    order.push(`${f.t}${f.ring ? '' : ' [no ring]'}${f.onScreen ? '' : ' [off screen]'}`);
    if (!f.ring || !f.onScreen) invisible++;
  }
  report[`${vp}-tab`] = { first: order.slice(0, 24), last: order.slice(-6), notVisible: invisible };
  // one keyboard focus shot: tab to the first credit link
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  for (let i = 0; i < (vp === 'd' ? 14 : 6); i++) await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/${vp}-focus.png` });
  small(`${outDir}/${vp}-focus.png`);
  // the notice opens with the keyboard (Enter on its summary)
  const opened = await page.evaluate(() => { const s = document.querySelector<HTMLElement>('.cr-notice summary'); s?.focus(); return !!s; });
  if (opened) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
  report[`${vp}-notice-open`] = await page.evaluate(() => (document.querySelector('.cr-notice') as HTMLDetailsElement | null)?.open ?? null);
  await page.evaluate(() => document.querySelector('.cr-notice')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${outDir}/${vp}-notice.png` });
  small(`${outDir}/${vp}-notice.png`);
  report[`${vp}-overflow-after-notice`] = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  // full page
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/${vp}-full.png`, fullPage: true });
  // a deep link lands on its section (a fresh load, not a same-page jump)
  await page.goto('about:blank');
  await page.goto(`${base}/credits#no-06`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  report[`${vp}-deeplink`] = await page.evaluate(() => { const el = document.getElementById('no-06'); return el ? Math.round(el.getBoundingClientRect().top) : null; });
  // the homepage's footer and the menu lead here
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const foot = page.locator('footer.hm-foot a[href="/credits"]');
  report[`${vp}-footer-link`] = await foot.count();
  if (await foot.count()) {
    await foot.scrollIntoViewIfNeeded();
    await foot.click();
    await page.waitForTimeout(900);
    report[`${vp}-footer-click`] = { url: page.url(), h1: await page.locator('h1').first().textContent(), scrollY: await page.evaluate(() => scrollY), title: await page.title() };
  }
  if (vp === 'm') {
    await page.locator('.k-menu-btn').click();
    await page.waitForTimeout(600);
    const ml = page.locator('.k-menu a[href="/credits"]');
    report['m-menu-link'] = await ml.count();
    await page.screenshot({ path: `${outDir}/m-menu.png` });
    small(`${outDir}/m-menu.png`);
    if (await ml.count()) { await ml.click(); await page.waitForTimeout(800); report['m-menu-click'] = page.url(); }
  }
  report[`${vp}-logs`] = logs;
  await ctx.close();
}
// reduced motion: the page is still (no animation to test beyond the scroll dawn), one shot
{
  const ctx = await ctxFor('m', true);
  const page = await ctx.newPage();
  await page.goto(`${base}/credits`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${outDir}/m-reduced.png` });
  small(`${outDir}/m-reduced.png`);
  await ctx.close();
}
await browser.close();
writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, (k, v) => (k.endsWith('-links') ? `(${(v as unknown[]).length} links)` : v), 1));
