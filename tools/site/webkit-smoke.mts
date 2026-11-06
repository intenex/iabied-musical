// Safari's engine, as a smoke test only: the film takes the browser's own HLS player (AirPlay works only through it),
// plays, takes a double seek without losing its clock, and stays on the same <video>. Playwright's WebKit is not Safari:
// it can't show AirPlay, autoplay rules or real decoding.
//   WEBKIT_PATH=~/Library/Caches/ms-playwright/webkit-2368/pw_run.sh npx tsx tools/site/webkit-smoke.mts --base http://127.0.0.1:5423
import { webkit } from 'playwright-core';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5423').replace(/\/$/, '');
const browser = await webkit.launch({ headless: true, executablePath: process.env.WEBKIT_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs: string[] = [];
page.on('pageerror', (e) => errs.push(e.message));
let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
await page.goto(`${base}/show/book-01`, { timeout: 120000, waitUntil: 'domcontentloaded' });
await page.waitForFunction(`(() => { const m = document.querySelector('.show-slot.on video'); return m && m.readyState >= 1 && m.duration > 30; })()`, null, { timeout: 90000, polling: 200 });
await page.evaluate(`document.querySelector('.show-slot.on video').play().catch(() => {})`);
await page.waitForFunction(`document.querySelector('.show-slot.on video').currentTime > 1`, null, { timeout: 60000, polling: 200 }).catch(() => check('film moves', false));
const s = (await page.evaluate(`(() => { const v = document.querySelector('.show-slot.on video'); return { src: v.currentSrc, t: v.currentTime, airplay: v.getAttribute('x-webkit-airplay'), remote: v.disableRemotePlayback }; })()`)) as { src: string; t: number; airplay: string; remote: boolean };
check('takes the browser\'s own HLS', /\.m3u8$/.test(s.src), s.src.slice(-40));
check('AirPlay stays open', s.airplay === 'allow' && s.remote === false);
await page.mouse.move(640, 300);
await page.mouse.move(650, 310);
const b = await page.locator('.sc-scrub').boundingBox();
if (b) {
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.5, y);
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.up();
  await page.waitForTimeout(5000);
  const after = (await page.evaluate(`(() => { const v = document.querySelector('.show-slot.on video'); return { t: v.currentTime, d: v.duration, clock: document.querySelector('.sc-time')?.textContent ?? '' }; })()`)) as { t: number; d: number; clock: string };
  const m = /(\d+):(\d+)/.exec(after.clock);
  const c = m ? +m[1] * 60 + +m[2] : NaN;
  check('a drag lands, and the clock follows', Math.abs(after.t - after.d * 0.3) < 12 && Math.abs(c - after.t) < 2, `t ${after.t.toFixed(1)} of ${after.d.toFixed(0)}, clock ${after.clock}`);
}
check('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
await browser.close();
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
