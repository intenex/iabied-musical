// The Show's subtitles, scrub bar and clock follow the film through pauses, seeks far past the buffer, drags and a
// network that comes and goes (the user's note: "if I pause the animation and go back to some earlier part of the
// video and then replay often the subtitles won't update"). The song page's clock too.
//   npx tsx tools/site/seek-subs-check.ts --base http://127.0.0.1:5423 [--item book-01] [--song easy-call] [--net] [--only show|song]
// One line per check (ok / FAIL), exit 1 on any failure. Chrome for Testing (render/browser.ts). Needs a vite dev
// server: the expected subtitle comes from the site's own cueAt (imported in the page).
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const has = (k: string) => process.argv.includes(k);
const base = arg('--base', 'http://127.0.0.1:5423').replace(/\/$/, '');
const item = arg('--item', 'book-01');
const songId = arg('--song', 'easy-call');
const only = arg('--only', '');
const withNet = has('--net');

const browser = await launch();
let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

const fmtToSec = (s: string) => {
  const m = /(\d+):(\d+)/.exec(s);
  return m ? +m[1] * 60 + +m[2] : NaN;
};

// ---------------------------------------------------------------- the Show
async function show() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  const cdp = await ctx.newCDPSession(page);
  await page.goto(`${base}/show/${item}`);
  await page.waitForFunction(`(() => { const m = document.querySelector('.show-slot.on video'); return m && !m.paused && m.currentTime > 1 && m.duration > 30; })()`, null, { timeout: 90000, polling: 200 });
  // the page's own idea of the subtitle at the film's time
  await page.evaluate(`(async () => {
    const d = await import('/src/site/ShowData.tsx');
    const timing = await (await fetch('/show/timing/${item}.json')).json();
    window.__expected = (t) => {
      const line = d.cueAt(timing, t).cur;
      return line ? d.wordsAt(line, t).map((w) => w.text).join(' ') : '';
    };
    window.__film = () => document.querySelector('.show-slot.on video');
    window.__sample = () => {
      const v = window.__film();
      const el = document.querySelector('.subs-line p');
      return {
        t: v.currentTime, paused: v.paused, seeking: v.seeking, rs: v.readyState, d: v.duration,
        sub: el ? el.textContent.replace(/\\s+/g, ' ').trim() : '',
        want: window.__expected(v.currentTime),
        wantLate: window.__expected(v.currentTime - 0.3),
        wantEarly: window.__expected(v.currentTime + 0.3),
        clock: document.querySelector('.sc-time')?.textContent || '',
        fill: new DOMMatrix(getComputedStyle(document.querySelector('.sc-scrub .fill')).transform).a,
        idle: document.body.classList.contains('show-idle'),
      };
    };
  })()`);
  type S = { t: number; paused: boolean; seeking: boolean; rs: number; d: number; sub: string; want: string; wantLate: string; wantEarly: string; clock: string; fill: number; idle: boolean };
  const sample = () => page.evaluate(`window.__sample()`) as Promise<S>;
  const d = (await sample()).d;
  console.log(`# ${item}: ${d.toFixed(1)} s`);

  /** play for `ms`, checking every sample: the film moves, the words on screen are the film's, the clock and bar agree */
  const follows = async (name: string, ms = 7000) => {
    const t0 = (await sample()).t;
    const end = Date.now() + ms;
    let n = 0, badSub = 0, badClock = 0, badBar = 0, lastBad = '';
    let moving = false;
    while (Date.now() < end) {
      await page.waitForTimeout(250);
      const s = await sample();
      if (s.paused || s.seeking || s.rs < 3) continue;
      n++;
      if (s.t > t0 + 0.5) moving = true;
      // the words on screen may be one tick behind the film: either side of it counts
      if (s.sub !== s.want && s.sub !== s.wantLate && s.sub !== s.wantEarly) {
        badSub++;
        lastBad = `t ${s.t.toFixed(2)}: shows "${s.sub.slice(0, 40)}", wants "${s.want.slice(0, 40)}"`;
      }
      // (with the chrome hidden the transport moves only once a second; nobody can see it then)
      if (Math.abs(fmtToSec(s.clock) - s.t) > (s.idle ? 2.6 : 1.6)) badClock++;
      if (Math.abs(s.fill - s.t / s.d) > 0.02) badBar++;
    }
    check(`${name}: film moves`, moving, `from ${t0.toFixed(1)} to ${(await sample()).t.toFixed(1)}, ${n} samples`);
    check(`${name}: subtitles follow`, badSub === 0, badSub ? `${badSub}/${n} wrong; ${lastBad}` : `${n} samples`);
    check(`${name}: clock follows`, badClock === 0, badClock ? `${badClock}/${n} wrong` : '');
    check(`${name}: bar follows`, badBar === 0, badBar ? `${badBar}/${n} wrong` : '');
  };
  const wake = async () => {
    await page.mouse.move(640, 300);
    await page.mouse.move(650, 310);
    await page.waitForTimeout(250);
  };
  const barBox = async () => (await page.locator('.sc-scrub').boundingBox())!;
  const xAt = (b: { x: number; width: number }, t: number) => b.x + (t / d) * b.width;
  const paused = async () => {
    await wake();
    if (!(await sample()).paused) await page.keyboard.press(' ');
    await page.waitForFunction(`window.__film().paused`, null, { timeout: 5000 });
  };
  const play = async () => {
    await page.keyboard.press(' ');
    await page.waitForFunction(`(() => { const v = window.__film(); return !v.paused && !v.seeking && v.readyState >= 3; })()`, null, { timeout: 60000, polling: 100 }).catch(() => check('plays after a seek', false, 'timed out at 60 s'));
  };
  /** press, move through the points, release (a real scrubber drag: every move is a seek) */
  const drag = async (b: { x: number; y: number; width: number; height: number }, ts: number[], gap = 40) => {
    const y = b.y + b.height / 2;
    await page.mouse.move(xAt(b, ts[0]), y);
    await page.mouse.down();
    for (const t of ts.slice(1)) {
      await page.waitForTimeout(gap);
      await page.mouse.move(xAt(b, t), y);
    }
    await page.mouse.up();
  };

  await follows('from the start', 5000);

  // 1. far ahead, then pause and go back far past what's kept behind: one click
  await wake();
  let b = await barBox();
  await page.mouse.click(xAt(b, d * 0.8), b.y + b.height / 2);
  await page.waitForFunction(`(() => { const v = window.__film(); return !v.seeking && v.readyState >= 3; })()`, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(1500);
  await paused();
  b = await barBox();
  await page.mouse.click(xAt(b, d * 0.12), b.y + b.height / 2);
  await page.waitForTimeout(300);
  await play();
  await follows('paused, one click far back, played');

  // 2. the same with a drag: a press and several moves while the first seek is still in flight
  await wake();
  b = await barBox();
  await page.mouse.click(xAt(b, d * 0.85), b.y + b.height / 2);
  await page.waitForFunction(`(() => { const v = window.__film(); return !v.seeking && v.readyState >= 3; })()`, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(1000);
  await paused();
  b = await barBox();
  await drag(b, [d * 0.5, d * 0.4, d * 0.33, d * 0.27, d * 0.22, d * 0.18]);
  await page.waitForTimeout(100);
  const landed = await sample();
  check('a drag lands where it was let go', Math.abs(landed.t - d * 0.18) < d * 0.03, `at ${landed.t.toFixed(1)}, wanted ${(d * 0.18).toFixed(1)}`);
  await play();
  await follows('paused, dragged far back, played');

  // 3. two quick clicks while paused, far back, nothing settled in between
  await wake();
  b = await barBox();
  await page.mouse.click(xAt(b, d * 0.9), b.y + b.height / 2);
  await page.waitForFunction(`(() => { const v = window.__film(); return !v.seeking && v.readyState >= 3; })()`, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(800);
  await paused();
  b = await barBox();
  await page.mouse.click(xAt(b, d * 0.35), b.y + b.height / 2);
  await page.mouse.click(xAt(b, d * 0.15), b.y + b.height / 2);
  await play();
  await follows('two quick clicks far back, played');

  // 4. keyboard: arrows held down while playing, then a pause and more
  await wake();
  for (let k = 0; k < 8; k++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(400);
  await paused();
  for (let k = 0; k < 8; k++) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(30);
  }
  await play();
  await follows('arrows forward, paused, arrows back, played');

  // 5. a drag while playing (never paused)
  await wake();
  b = await barBox();
  await drag(b, [d * 0.7, d * 0.6, d * 0.5, d * 0.42, d * 0.3], 25);
  await page.waitForFunction(`(() => { const v = window.__film(); return !v.seeking && v.readyState >= 3 && !v.paused; })()`, null, { timeout: 60000, polling: 100 }).catch(() => check('plays on after a drag', false));
  await follows('dragged while playing');

  if (withNet) {
    // 6. the network drops: the film runs out of what it has; a seek in the dark; the network comes back
    await cdp.send('Network.enable');
    await paused();
    await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    b = await barBox();
    await drag(b, [d * 0.92, d * 0.75, d * 0.65]);
    await page.waitForTimeout(600);
    await page.keyboard.press(' ');
    await page.waitForTimeout(12000);
    const dark = await sample();
    const errorShown = await page.evaluate(`!!document.querySelector('[data-film-failed]')`);
    check('no error shown while the network is out', !errorShown);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const recovered = await page
      .waitForFunction(`(() => { const v = window.__film(); return !v.paused && !v.seeking && v.readyState >= 3; })()`, null, { timeout: 90000, polling: 200 })
      .then(() => true)
      .catch(() => false);
    check('plays by itself when the network comes back', recovered, `in the dark at ${dark.t.toFixed(1)} rs ${dark.rs}`);
    if (recovered) await follows('after the network came back');
  }
  await ctx.close();
}

// ---------------------------------------------------------------- the song page: the same seeks, its clock and transport
async function song() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`${base}/song/${songId}`);
  await page.locator('.sp-play').click({ timeout: 30000 });
  await page.waitForFunction(`(() => { const m = document.querySelector('.sp-screen video'); return m && !m.paused && m.currentTime > 1 && m.duration > 30; })()`, null, { timeout: 90000, polling: 200 });
  await page.evaluate(`window.__s = () => { const v = document.querySelector('.sp-screen video'); const t = document.querySelector('.sp-time'); return { t: v.currentTime, d: v.duration, paused: v.paused, seeking: v.seeking, rs: v.readyState, clock: t ? t.textContent : '' }; }`);
  type S = { t: number; d: number; paused: boolean; seeking: boolean; rs: number; clock: string };
  const s = () => page.evaluate(`window.__s()`) as Promise<S>;
  const scrub = page.locator('.sp-scrub').first();
  const box = await scrub.boundingBox();
  if (!box) return check('song page: scrub bar found', false);
  const d = (await s()).d;
  const x = (t: number) => box.x + (t / d) * box.width;
  const y = box.y + box.height / 2;
  await page.mouse.click(x(d * 0.8), y);
  await page.waitForFunction(`(() => { const v = document.querySelector('.sp-screen video'); return !v.seeking && v.readyState >= 3; })()`, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(1200);
  await page.mouse.move(x(d * 0.5), y);
  await page.mouse.down();
  for (const f of [0.4, 0.33, 0.27, 0.2, 0.15]) {
    await page.waitForTimeout(40);
    await page.mouse.move(x(d * f), y);
  }
  await page.mouse.up();
  await page.waitForFunction(`(() => { const v = document.querySelector('.sp-screen video'); return !v.paused && !v.seeking && v.readyState >= 3; })()`, null, { timeout: 60000, polling: 100 });
  await page.waitForTimeout(1500);
  let bad = 0, n = 0, last = '';
  for (let k = 0; k < 16; k++) {
    await page.waitForTimeout(300);
    const v = await s();
    n++;
    const c = fmtToSec(v.clock);
    if (!Number.isNaN(c) && Math.abs(c - v.t) > 1.6) {
      bad++;
      last = `clock ${v.clock} at t ${v.t.toFixed(1)}`;
    }
  }
  check('song page: clock follows after a drag', bad === 0, bad ? `${bad}/${n} wrong; ${last}` : `${n} samples`);
  await ctx.close();
}

if (only !== 'song') await show();
if (only !== 'show') await song();
await browser.close();
console.log(failed ? `${failed} FAILED` : 'all ok');
process.exit(failed ? 1 : 0);
