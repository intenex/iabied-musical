// The browser's autoplay rules: what a first-time visitor's Chrome does on a shared link. A shared
// /show/<item> asks for a tap, a tap starts it with sound, the next item then starts by itself; a song page and the trailer
// start on the first press; the homepage's silent loop plays; leaving a film stops its sound.
//   npx tsx tools/site/autoplay-check.mts [--base https://iabied-musical.vercel.app] [--out out/site-critic/autoplay]
// Uses Chrome for Testing, never the user's Chrome.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const out = arg('--out', 'out/site-critic/autoplay');
mkdirSync(out, { recursive: true });
let fails = 0;
const say = (ok: boolean, what: string) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required', NO_APP_COPY] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
// headless Chrome lets everything autoplay whatever it's told, so the rule is enforced here: sound needs real input
// (navigator.userActivation won't do: Playwright's evaluate counts as a gesture)
await ctx.addInitScript(`(() => { for (const ty of ['pointerup', 'keydown']) addEventListener(ty, () => { window.__gesture = true; }, true); const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!this.muted && !window.__gesture) return Promise.reject(new DOMException('needs a gesture', 'NotAllowedError')); return play.call(this); }; })()`);
const page = await ctx.newPage();
const errs: string[] = [];
page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 200)));
const ACTIVE = `document.querySelector('.show-slot.on video, .show-slot.on audio')`;
const st = () => page.evaluate(`(() => { const m = ${ACTIVE}; return { t: m ? m.currentTime : -1, d: m ? m.duration : 0, paused: m ? m.paused : true, muted: m ? m.muted : false, stream: m ? (m.dataset.stream || '').split('/').slice(-4, -2).join('/') : '', tap: !!document.querySelector('.ov.tap'), spin: !!document.querySelector('.film-buffering, .show-starting, [class*=starting]') }; })()`) as Promise<{ t: number; d: number; paused: boolean; muted: boolean; stream: string; tap: boolean; spin: boolean }>;
const moving = async (ms: number) => { const a = await st(); const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(); if (!s.paused && s.t > a.t + 0.2) return s; await page.waitForTimeout(120); } return null; };

// a shared link to a scene
await page.goto(`${base}/show/book-03`, { waitUntil: 'load' });
const t0 = Date.now();
await page.waitForSelector('.ov.tap', { timeout: 20_000 }).then(() => say(true, `a shared /show link asks for a tap after ${Date.now() - t0} ms`)).catch(() => say(false, 'a shared /show link asks for a tap'));
await page.screenshot({ path: `${out}/tap.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
await page.click('.ov.tap').catch(() => {});
const s1 = await moving(20_000);
say(!!s1 && !s1.muted, `the tap starts it, with sound (${s1?.stream})`);
// on through the seam by itself
await page.evaluate(`(() => { const m = ${ACTIVE}; m.currentTime = m.duration - 3; })()`);
const tA = Date.now();
let next = '';
while (Date.now() - tA < 30_000) {
  const s = await st();
  if (s.stream && s.stream !== s1?.stream && !s.paused && s.t > 0.1) { next = s.stream; break; }
  await page.waitForTimeout(150);
}
say(!!next, `the next item starts by itself (${next})`);
const shownTap = await page.locator('.ov.tap').count();
say(!shownTap, 'no second tap is asked for');

// leaving: nothing keeps playing on the page
await page.mouse.move(500, 300);
await page.waitForTimeout(500);
await page.click('.k-nav a[href="/songs"]');
await page.waitForTimeout(1200);
const stillPlaying = await page.evaluate(`[...document.querySelectorAll('video, audio')].filter((m) => !m.paused && !m.muted).length`);
say(stillPlaying === 0, 'leaving the Show stops its sound');

// a song page's first press
await page.goto(`${base}/song/first-try`, { waitUntil: 'load' });
await page.waitForSelector('.sp-play');
await page.waitForTimeout(600);
await page.click('.sp-play');
const v = `document.querySelector('.sp-screen video.video')`;
await page.waitForFunction(`${v} && !${v}.paused && ${v}.currentTime > 0.2`, undefined, { timeout: 25_000 }).then(() => say(true, 'a song page starts on the first press')).catch(() => say(false, 'a song page starts on the first press'));
say(!(await page.evaluate(`${v}.muted`)), 'with sound');
// scrolled away: the dock
await page.evaluate('window.scrollTo(0, innerHeight * 1.3)');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/dock.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
say(await page.locator('.sp-screen.is-docked').count() === 1, 'scrolled away, the film docks in the corner and plays on');
// the next song's link stops this one
await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
await page.waitForTimeout(800);
await page.goto(`${base}/song/prompt-critical`, { waitUntil: 'load' });

// the homepage: its silent loop, and the trailer on one press
await page.goto(`${base}/`, { waitUntil: 'load' });
await page.waitForTimeout(6000);
const hero = await page.evaluate(`(() => { const h = document.querySelector('.hm-hero video'); return h ? { paused: h.paused, t: h.currentTime, muted: h.muted, src: h.currentSrc.slice(0, 5) } : null; })()`) as { paused: boolean; t: number; muted: boolean } | null;
say(!!hero && !hero.paused && hero.t > 0 && hero.muted, `the homepage's loop plays, silent (${JSON.stringify(hero)})`);
await page.click('.hm-actions .k-btn-primary');
await page.waitForFunction(`(() => { const t = document.querySelector('.hm-player-video'); return t && !t.paused && t.currentTime > 0.2; })()`, undefined, { timeout: 25_000 }).then(() => say(true, 'the trailer starts on one press')).catch(() => say(false, 'the trailer starts on one press'));
say(!(await page.evaluate(`document.querySelector('.hm-player-video').muted`)), 'with sound');
const heroPaused = await page.evaluate(`document.querySelector('.hm-hero video')?.paused ?? true`);
say(!!heroPaused, 'the loop behind it rests');
say(!errs.length, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
