// The player's guards, with the trouble simulated (a real TV or weak GPU can't be had headless). Each scenario patches the
// page so the film appears to misbehave, and reads what the player did from `?playerdebug`'s log (src/site/stream.ts):
//   - the clock frozen with data buffered: a nudge
//   - the clock at half speed with data buffered ("playing super slowly"): a nudge
//   - the picture stopped while the clock runs: a nudge
//   - the audio output changing with a slow clock: a nudge within seconds, not after the usual window
//   - the viewer's pause: never a nudge, and it stays paused
//   - a third of the frames dropped: hls.js steps down, the page's `playbackLoad` rises, the live lyrics lose their bloom
//   npx tsx tools/site/watchdog-check.mts --base http://127.0.0.1:5423 [--only clock]
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5423').replace(/\/$/, '');
const only = arg('--only', '');
const browser = await launch();
let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

// the patches: window.__sim says what to fake; the real clock stays underneath
const PATCH = `(() => {
  const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  const sim = (window.__sim = { clock: null, scale: 1, from: 0, wall: 0, noFrames: false, drop: 0 });
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    configurable: true,
    get() {
      const real = d.get.call(this);
      if (sim.clock === 'frozen') return sim.from;
      if (sim.clock === 'slow') return sim.from + ((performance.now() - sim.wall) / 1000) * sim.scale;
      return real;
    },
    set(v) {
      sim.nudged = (sim.nudged || 0) + 1;
      sim.clock = null;
      d.set.call(this, v);
    },
  });
  const rvfc = HTMLVideoElement.prototype.requestVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (cb) {
    return rvfc.call(this, (...a) => {
      if (sim.noFrames) setTimeout(() => cb(...a), 60000);
      else cb(...a);
    });
  };
  const gq = HTMLVideoElement.prototype.getVideoPlaybackQuality;
  HTMLVideoElement.prototype.getVideoPlaybackQuality = function () {
    const q = gq.call(this);
    return { totalVideoFrames: q.totalVideoFrames, droppedVideoFrames: Math.round(q.totalVideoFrames * sim.drop), corruptedVideoFrames: 0, creationTime: q.creationTime };
  };
})();`;

const FILM = `document.querySelector('.show-slot.on video, .sp-screen video')`;
async function open(path: string, song = false, w = 1920, h = 1080) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript(PATCH);
  await page.goto(`${base}${path}`, { timeout: 300000, waitUntil: 'domcontentloaded' });
  if (song) await page.locator('.sp-play').click({ timeout: 60000 });
  // playing, with data well ahead
  await page.waitForFunction(`(() => { const v = ${FILM}; if (!v || v.paused || v.currentTime < 1) return false; for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime && v.buffered.end(i) - v.currentTime > 8) return true; return false; })()`, null, { timeout: 180000, polling: 200 });
  return { ctx, page };
}
const log = async (page: import('playwright-core').Page) => JSON.stringify(((await page.evaluate(`window.__player?.log ?? []`)) as unknown[][]).filter((x) => /nudge|load|capped/.test(String(x[0]))).slice(-6));
const nudged = (page: import('playwright-core').Page, why: string, ms: number) =>
  page.waitForFunction(`(window.__player?.log ?? []).some((x) => x[0] === 'nudge' && String(x[2]).includes(${JSON.stringify(why)}))`, null, { timeout: ms, polling: 200 }).then(() => true).catch(() => false);

if (!only || only === 'clock') {
  const { ctx, page } = await open('/show/book-01?playerdebug');
  await page.evaluate(`(() => { const v = ${FILM}; window.__sim.from = v.currentTime; window.__sim.clock = 'frozen'; })()`);
  check('clock frozen with data: a nudge', await nudged(page, 'stuck with data', 12000), await log(page));
  await page.waitForTimeout(7000);
  await page.evaluate(`(() => { const v = ${FILM}; window.__sim.from = v.currentTime; window.__sim.wall = performance.now(); window.__sim.scale = 0.5; window.__sim.clock = 'slow'; })()`);
  check('clock at half speed with data: a nudge', await nudged(page, 'clock at', 25000), await log(page));
  await ctx.close();
}
if (!only || only === 'device') {
  const { ctx, page } = await open('/show/book-01?playerdebug');
  await page.waitForTimeout(8500);
  await page.evaluate(`(() => { const v = ${FILM}; window.__sim.from = v.currentTime; window.__sim.wall = performance.now(); window.__sim.scale = 0.5; window.__sim.clock = 'slow'; navigator.mediaDevices.dispatchEvent(new Event('devicechange')); })()`);
  const t0 = Date.now();
  check('audio output changed, clock slow: a nudge in about 3 s', (await nudged(page, 'clock at', 7000)) && Date.now() - t0 < 7000, `${Date.now() - t0} ms; ${await log(page)}`);
  await ctx.close();
}
if (!only || only === 'picture') {
  const { ctx, page } = await open('/show/book-01?playerdebug');
  await page.waitForTimeout(1000);
  await page.evaluate(`window.__sim.noFrames = true`);
  check('picture stopped while the clock runs: a nudge', await nudged(page, 'picture frozen', 15000), await log(page));
  await ctx.close();
}
if (!only || only === 'pause') {
  const { ctx, page } = await open('/show/book-01?playerdebug');
  await page.keyboard.press(' ');
  await page.waitForFunction(`${FILM}.paused`, null, { timeout: 5000 });
  await page.evaluate(`(() => { const v = ${FILM}; window.__sim.from = v.currentTime; window.__sim.clock = 'frozen'; window.__sim.noFrames = true; })()`);
  await page.waitForTimeout(9000);
  const s = (await page.evaluate(`({ paused: ${FILM}.paused, log: (window.__player?.log ?? []).filter((x) => x[0] === 'nudge').length })`)) as { paused: boolean; log: number };
  check('a pause is left alone', s.paused && s.log === 0, JSON.stringify(s));
  await ctx.close();
}
if (!only || only === 'weak') {
  const { ctx, page } = await open('/song/easy-call?lang=zh-Hans&playerdebug', true);
  const h0 = (await page.evaluate(`${FILM}.videoHeight`)) as number;
  await page.evaluate(`window.__sim.drop = 0.33`);
  const raised = await page.waitForFunction(`document.documentElement.dataset.playbackLoad === '1'`, null, { timeout: 25000, polling: 200 }).then(() => true).catch(() => false);
  check('frames dropping: the page\'s load rises', raised, await log(page));
  const lean = (await page.evaluate(`[...document.querySelectorAll('.sp-screen canvas')].map((c) => getComputedStyle(c).display + ' ' + c.width + 'x' + c.height + ' ' + getComputedStyle(c).mixBlendMode)`)) as string[];
  check('live lyrics: the bloom goes first', lean.filter((x) => x.startsWith('none')).length === 1, lean.join(' | '));
  const capped = await page.waitForFunction(`(window.__player?.log ?? []).some((x) => String(x[0]).includes('capped'))`, null, { timeout: 30000, polling: 300 }).then(() => true).catch(() => false);
  check('frames dropping: hls.js steps the picture down', capped, await log(page));
  const low = await page.waitForFunction(`${FILM}.videoHeight > 0 && ${FILM}.videoHeight < ${h0 || 1080}`, null, { timeout: 40000, polling: 300 }).then(() => true).catch(() => false);
  check('the lower rung reaches the screen', low || h0 <= 480, `from ${h0} to ${await page.evaluate(`${FILM}.videoHeight`)}`);
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
