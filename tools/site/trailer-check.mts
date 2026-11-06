// The homepage's trailer as a viewer uses it: opens and plays through hls.js, Space and K pause and play, the arrows step,
// Esc closes, the language switch keeps the moment, a phone turned round keeps it.
//   npx tsx tools/site/trailer-check.mts [--base https://iabied-musical.vercel.app]
// Uses Chrome for Testing, never the user's Chrome.
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
let fails = 0;
const say = (ok: boolean, what: string) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const browser = await launch();
for (const view of ['desktop', 'phone'] as const) {
  const ctx = await browser.newContext(view === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 200)));
  await page.goto(base + '/', { waitUntil: 'load', timeout: 90_000 });
  await page.waitForSelector('.hm-actions .k-btn-primary');
  await page.waitForTimeout(1500);
  const st = () => page.evaluate(`(() => { const v = document.querySelector('.hm-player-video'); return v ? { t: v.currentTime, paused: v.paused, src: v.currentSrc.slice(0, 5), w: v.videoWidth, h: v.videoHeight, d: v.duration, open: true } : { open: false, t: 0, paused: true, src: '', w: 0, h: 0, d: 0 }; })()`) as Promise<{ t: number; paused: boolean; src: string; w: number; h: number; d: number; open: boolean }>;
  const moving = async (from: number, ms = 25_000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(); if (!s.paused && s.t > from + 0.2) return s; await page.waitForTimeout(120); } return null; };
  await page.click('.hm-actions .k-btn-primary');
  const s0 = await moving(0);
  say(!!s0, `${view}: the trailer plays (${s0?.w}x${s0?.h} ${s0?.src})`);
  say(!!s0?.src.startsWith('blob:'), `${view}: through hls.js`);
  if (view === 'desktop') {
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    const s1 = await st();
    say(s1.open && s1.paused, `${view}: Space pauses, and leaves it open`);
    await page.keyboard.press('Space');
    say(!!(await moving(s1.t, 8000)), `${view}: Space plays`);
    await page.keyboard.press('k');
    await page.waitForTimeout(300);
    say((await st()).paused, `${view}: K pauses`);
    const b = (await st()).t;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    say((await st()).t > b + 3, `${view}: the arrow steps`);
    await page.keyboard.press('k');
  }
  // the language switch
  const t1 = (await st()).t;
  await page.locator('.hm-player-langs button[lang="ja"]').click();
  const s2 = await moving(t1 - 1, 25_000);
  say(!!s2 && Math.abs(s2.t - t1) < 8, `${view}: the language switch keeps the moment (${t1.toFixed(1)} -> ${s2?.t.toFixed(1)})`);
  await page.locator('.hm-player-langs button[lang="en"]').click();
  await moving(t1 - 1, 25_000);
  if (view === 'phone') {
    const t2 = (await st()).t;
    say((await st()).h > (await st()).w, `${view}: the tall cut upright`);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(600);
    const s3 = await moving(t2 - 1, 25_000);
    say(!!s3 && s3.w > s3.h && Math.abs(s3.t - t2) < 8, `${view}: on its side: the wide cut, the same moment (${t2.toFixed(1)} -> ${s3?.t.toFixed(1)}, ${s3?.w}x${s3?.h})`);
    await page.setViewportSize({ width: 390, height: 844 });
    await moving(0, 25_000);
  }
  // the end card
  await page.evaluate(`(() => { const v = document.querySelector('.hm-player-video'); v.currentTime = v.duration - 1.5; })()`);
  await page.waitForSelector('.hm-player-end', { timeout: 25_000 }).then(() => say(true, `${view}: the end card comes up`)).catch(async () => say(false, `${view}: the end card comes up (${JSON.stringify(await page.evaluate(`(() => { const v = document.querySelector('.hm-player-video'); return { t: v.currentTime, d: v.duration, ended: v.ended, paused: v.paused, rs: v.readyState, buf: v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0 }; })()`))})`));
  await page.screenshot({ path: `out/site-critic/trailer-end-${view}.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  say(!(await st()).open, `${view}: Esc closes it`);
  say(!errs.length, `${view}: no console errors${errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
