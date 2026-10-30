// Screenshot the site for a design review: every page at desktop, tablet and phone sizes, one JPEG per screenful
// down the page, plus each page's console errors, page errors, failed requests, sideways overflow (anything wider
// than the screen) and clipped text (a box whose words are cut off) in report.txt.
//   npx tsx tools/site/shots.ts [--base https://iabied-musical.vercel.app] [--out out/site-shots] [--pages /,/songs]
//   [--views desktop,tablet,phone,phone-375] [--screens 14] [--no-media]
// --no-media skips the films' streams and MP4s (posters still load): a quick layout pass that doesn't wait on video.
// Views: desktop 1440x900, tablet 768x1024 (touch), phone 390x844 and phone-375 375x812 (DPR 2, touch).
// Uses Chrome for Testing (render/browser.ts), never the user's Chrome.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from '../../render/browser.ts';
import { SONGS } from '../../src/content/catalog.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const out = arg('--out', 'out/site-shots');
const screens = Number(arg('--screens', '14'));
const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  tablet: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'phone-375': { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
} as const;
const noMedia = process.argv.includes('--no-media');
const views = arg('--views', 'desktop,tablet,phone-375').split(',') as (keyof typeof VIEWS)[];
const pages = arg('--pages', ['/', '/show', '/songs', '/argument', '/map', '/now', '/credits', '/explore/', ...SONGS.map((s) => `/song/${s.id}`)].join(',')).split(',');
const slug = (p: string) => p.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home';

/**
 * What doesn't fit: the page wider than the screen (and the elements that stick out past its right edge), and
 * text cut off inside a box that clips it (wider or taller than the box, with overflow hidden or clip, and no
 * ellipsis on purpose). Checked down the whole page, at the size the page has after loading.
 */
async function layoutProblems(page: import('playwright-core').Page): Promise<string[]> {
  // plain JS in a string: tsx wraps named functions in a helper (__name) the page doesn't have
  return page.evaluate(`(() => {
    const out = [];
    const W = document.documentElement.clientWidth;
    const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
      (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
    const shown = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0; };
    if (document.documentElement.scrollWidth > W + 1) {
      const wide = [...document.querySelectorAll('body *')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > W + 1 && shown(el) && !el.closest('[aria-hidden=true], .k-sky');
      });
      const top = wide.filter((el) => !wide.some((o) => o !== el && o.contains(el))).slice(0, 5);
      out.push('overflow: page is ' + document.documentElement.scrollWidth + 'px wide on a ' + W + 'px screen: ' +
        top.map((el) => desc(el) + ' (right ' + Math.round(el.getBoundingClientRect().right) + ')').join(', '));
    }
    for (const el of document.querySelectorAll('body *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(el);
      // (a 1px box is the screen-reader-only pattern, hidden on purpose)
      if (!shown(el) || cs.textOverflow === 'ellipsis' || el.clientWidth <= 1 || el.closest('[aria-hidden=true], .k-sr, .sr-only')) continue;
      const clipsX = /hidden|clip/.test(cs.overflowX), clipsY = /hidden|clip/.test(cs.overflowY);
      if ((clipsX && el.scrollWidth > el.clientWidth + 2) || (clipsY && el.scrollHeight > el.clientHeight + 2 && cs.webkitLineClamp === 'none')) {
        out.push('clipped: ' + desc(el) + ' "' + el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 50) + '" (' + el.scrollWidth + 'x' + el.scrollHeight + ' in ' + el.clientWidth + 'x' + el.clientHeight + ')');
      }
    }
    return out.slice(0, 12);
  })()`);
}

const browser = await launch();
const report: string[] = [];
for (const v of views) {
  mkdirSync(`${out}/${v}`, { recursive: true });
  const ctx = await browser.newContext({ ...VIEWS[v], reducedMotion: 'no-preference' });
  if (noMedia) await ctx.route(/\.(m3u8|m4s|mp4)(\?|$)/, (r) => r.abort());
  for (const p of pages) {
    const page = await ctx.newPage();
    const problems: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !(noMedia && /ERR_FAILED/.test(m.text()))) problems.push(`console: ${m.text().slice(0, 200)}`); });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url().slice(0, 160)}`); });
    page.on('requestfailed', (r) => { if (!/aborted|ERR_ABORTED|ERR_FAILED/i.test(r.failure()?.errorText ?? '')) problems.push(`failed ${r.url().slice(0, 160)} ${r.failure()?.errorText}`); });
    const t0 = Date.now();
    await page.goto(base + p, { waitUntil: 'networkidle', timeout: 60_000 }).catch((e) => problems.push(`goto: ${(e as Error).message.split('\n')[0]}`));
    await page.waitForTimeout(2500);
    const loaded = ((Date.now() - t0) / 1000).toFixed(1);
    problems.push(...(await layoutProblems(page)));
    const vh = VIEWS[v].viewport.height;
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    let n = 0;
    for (let y = 0; y < height && n < screens; y += Math.round(vh * 0.9), n++) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${v}/${slug(p)}-${String(n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 72 });
    }
    report.push(`${v} ${p}: ${loaded}s, ${height}px, ${n} screens${problems.length ? '\n  ' + [...new Set(problems)].join('\n  ') : ''}`);
    console.log(report.at(-1));
    await page.close();
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/report.txt`, report.join('\n') + '\n');
