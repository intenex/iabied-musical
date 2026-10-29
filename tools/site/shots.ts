// Screenshot the site for a design review: every page at desktop and phone size, one JPEG per screenful down the
// page, plus each page's console errors, page errors and failed requests (report.txt).
//   npx tsx tools/site/shots.ts [--base https://iabied-musical.vercel.app] [--out out/site-shots] [--pages /,/songs]
//   [--views desktop,phone] [--screens 14]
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
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
} as const;
const views = arg('--views', 'desktop,phone').split(',') as (keyof typeof VIEWS)[];
const pages = arg('--pages', ['/', '/show', '/songs', '/argument', '/map', '/now', '/explore/', ...SONGS.map((s) => `/song/${s.id}`)].join(',')).split(',');
const slug = (p: string) => p.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home';

const browser = await launch();
const report: string[] = [];
for (const v of views) {
  mkdirSync(`${out}/${v}`, { recursive: true });
  const ctx = await browser.newContext({ ...VIEWS[v], reducedMotion: 'no-preference' });
  for (const p of pages) {
    const page = await ctx.newPage();
    const problems: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text().slice(0, 200)}`); });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url().slice(0, 160)}`); });
    page.on('requestfailed', (r) => { if (!/aborted|ERR_ABORTED/i.test(r.failure()?.errorText ?? '')) problems.push(`failed ${r.url().slice(0, 160)} ${r.failure()?.errorText}`); });
    const t0 = Date.now();
    await page.goto(base + p, { waitUntil: 'networkidle', timeout: 60_000 }).catch((e) => problems.push(`goto: ${(e as Error).message.split('\n')[0]}`));
    await page.waitForTimeout(2500);
    const loaded = ((Date.now() - t0) / 1000).toFixed(1);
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
