// What sits over a playing film, and what's costly about it. Lists every element that overlaps the <video> and uses
// backdrop-filter, mix-blend-mode, filter, a running animation or a transparent canvas, with its size on the display.
// Nothing costly may stay composited over a playing film (docs/progress/site-player.md).
//   npx tsx tools/site/overlay-audit.mts --base http://127.0.0.1:5423 [--path /show/easy-call] [--song] [--wait 12] [--w 3840 --h 2160]
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5423').replace(/\/$/, '');
const path = arg('--path', '/show/easy-call');
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: +arg('--w', '3840'), height: +arg('--h', '2160') }, deviceScaleFactor: +arg('--dpr', '1') });
const page = await ctx.newPage();
await page.goto(`${base}${path}`, { timeout: 300000, waitUntil: 'domcontentloaded' });
if (process.argv.includes('--song')) await page.locator('.sp-play').click({ timeout: 60000 });
await page.waitForFunction(`(() => { const v = document.querySelector('.show-slot.on video, .sp-screen video'); return v && !v.paused && v.currentTime > 1; })()`, null, { timeout: 180000, polling: 200 });
await page.waitForTimeout(+arg('--wait', '12') * 1000);
const out = await page.evaluate(`(() => {
  const v = document.querySelector('.show-slot.on video, .sp-screen video');
  const vr = v.getBoundingClientRect();
  const hit = (r) => r.right > vr.left && r.left < vr.right && r.bottom > vr.top && r.top < vr.bottom && r.width > 0 && r.height > 0;
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).slice(0, 3).join('.') : '');
  const rows = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el === v) continue;
    const c = getComputedStyle(el);
    if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity === 0) continue;
    const r = el.getBoundingClientRect();
    if (!hit(r)) continue;
    const costs = [];
    if (c.backdropFilter && c.backdropFilter !== 'none') costs.push('backdrop-filter ' + c.backdropFilter);
    if (c.mixBlendMode !== 'normal') costs.push('blend ' + c.mixBlendMode);
    if (c.filter !== 'none') costs.push('filter ' + c.filter.slice(0, 50));
    if (el.tagName === 'CANVAS') costs.push('canvas ' + el.width + 'x' + el.height);
    if (el.tagName === 'VIDEO') costs.push('video');
    if (costs.length) rows.push(name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ': ' + costs.join('; '));
  }
  const anims = document.getAnimations().filter((a) => a.playState === 'running').map((a) => { const t = a.effect && a.effect.target; return (t ? name(t) : '?') + ' ' + (a.animationName || a.transitionProperty || ''); });
  return { videoSize: Math.round(vr.width) + 'x' + Math.round(vr.height), picture: v.videoWidth + 'x' + v.videoHeight, src: (v.currentSrc || '').slice(0, 30), rows, anims: [...new Set(anims)].slice(0, 30), bodyClass: document.body.className, videos: [...document.querySelectorAll('video')].map((x) => { const r = x.getBoundingClientRect(); return (x === v ? 'FILM ' : '') + (x.currentSrc || '').slice(-40) + (x.paused ? ' paused ' : ' PLAYING ') + Math.round(r.width) + 'x' + Math.round(r.height) + ' at ' + Math.round(r.top) + ' rs' + x.readyState; }), canvases: document.querySelectorAll('canvas').length };
})()`);
console.log(JSON.stringify(out, null, 1));
await browser.close();
