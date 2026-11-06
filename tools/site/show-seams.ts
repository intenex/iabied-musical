// Time the Show's hand-offs: how long the screen and the sound stop between one item and the next.
//   npx tsx tools/site/show-seams.ts --base http://127.0.0.1:5341 --from book-01 [--lead 14] [--aspect landscape|portrait]
//     [--mode watch|play] [--block book-02] [--out <dir>] [--after 5]
// Opens /show/<from>, seeks the item to `lead` s before its end (the Show starts preloading the next item PRELOAD_S
// before the end, so lead > PRELOAD_S is what a viewer watching straight through gets), lets it end and records:
//   - every media event (ended, play, playing, waiting, seeking...) of every <video>/<audio>, with performance.now()
//   - per animation frame: the dip-to-black overlay's opacity, which slot is on, its media's time and frames presented
//     (requestVideoFrameCallback)
//   - the page as composited (CDP screencast, 480 px wide), each frame's mean luma
// and prints, per hand-off: the outgoing item's last frame and sound, the incoming item's first frame and sound, the
// time the dip covered the screen, and the longest near-black run on the screencast. --block <id> makes the films
// site refuse that item's stream (a scene then plays as its radio play). Uses Chrome for Testing (render/browser.ts).
import { mkdirSync, writeFileSync } from 'node:fs';
import { webkit } from 'playwright-core';
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5341').replace(/\/$/, '');
const from = arg('--from', 'book-01');
const lead = Number(arg('--lead', '14'));
const aspect = arg('--aspect', 'landscape');
const mode = arg('--mode', 'watch');
const block = arg('--block', '');
const afterS = Number(arg('--after', '5'));
const out = arg('--out', '');
/** a slower link (CDP network emulation): download kbit/s and round-trip ms */
const kbps = Number(arg('--kbps', '0'));
const rtt = Number(arg('--rtt', '0'));
const viewport = aspect === 'portrait' ? { width: 390, height: 780 } : { width: 960, height: 540 };

const INSTR = `(() => {
  const S = { ev: [], fr: [], n: 0, ids: new WeakMap(), vfc: new WeakMap() };
  window.__seam = S;
  const id = (el) => { if (!S.ids.has(el)) { S.ids.set(el, ++S.n); } return S.ids.get(el); };
  S.id = id;
  const short = (m) => (m.dataset.stream || m.currentSrc || m.src || '').replace(/^blob:.*/, 'blob').split('/').slice(-4).join('/');
  for (const ty of ['play','playing','pause','ended','waiting','seeking','seeked','loadedmetadata','loadeddata','canplay','canplaythrough','stalled','emptied','error'])
    document.addEventListener(ty, (e) => {
      const m = e.target;
      if (!(m instanceof HTMLMediaElement)) return;
      S.ev.push({ t: performance.now(), ty, id: id(m), tag: m.tagName, ct: +m.currentTime.toFixed(3), d: +(m.duration || 0).toFixed(3), rs: m.readyState, src: short(m), slot: m.closest('.show-slot')?.className || '' });
    }, true);
  const watch = (v) => {
    if (S.vfc.has(v)) return;
    const rec = { n: 0, last: 0, mt: -1, first: 0 };
    S.vfc.set(v, rec);
    const cb = (now, md) => { rec.n++; rec.last = performance.now(); rec.mt = md.mediaTime; if (!rec.first) rec.first = rec.last; v.requestVideoFrameCallback(cb); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(cb);
  };
  new MutationObserver(() => document.querySelectorAll('video').forEach((v) => { id(v); watch(v); })).observe(document, { subtree: true, childList: true });
  const media = (slot) => slot && slot.querySelector('video, audio');
  S.active = () => media(document.querySelector('.show-slot.on'));
  const loop = () => {
    requestAnimationFrame(loop);
    const on = document.querySelector('.show-slot.on');
    const dip = document.querySelector('.show-dip');
    const op = dip ? +getComputedStyle(dip).opacity : 0;
    const vis = [...document.querySelectorAll('.show-slot')].filter((s) => getComputedStyle(s).visibility !== 'hidden' && +getComputedStyle(s).opacity > 0.01);
    const m = media(on);
    const rec = m && m.tagName === 'VIDEO' ? S.vfc.get(m) : null;
    const kind = !on ? 'none' : on.querySelector('.slot-film') ? 'film' : on.querySelector('.slot-radio') ? 'radio' : on.querySelector('.slot-wait') ? 'wait' : 'card';
    S.fr.push({ t: performance.now(), dip: +op.toFixed(3), kind, id: m ? id(m) : 0, ct: m ? +m.currentTime.toFixed(3) : -1, paused: m ? m.paused : true, rs: m ? m.readyState : -1, vn: rec ? rec.n : -1, vmt: rec ? +rec.mt.toFixed(3) : -1, vis: vis.map((s) => { const mm = media(s); return mm ? id(mm) : 0; }).join(','), vol: m ? +(m.volume * (m.muted ? 0 : 1)).toFixed(2) : -1, idle: document.body.classList.contains('show-idle') ? 1 : 0, all: [...document.querySelectorAll('.show-slot video, .show-slot audio')].map((x) => [id(x), +x.currentTime.toFixed(3), x.paused ? 1 : 0]) });
    if (S.fr.length > 6000) S.fr.splice(0, 1000);
  };
  requestAnimationFrame(loop);
})();`;

type Ev = { t: number; ty: string; id: number; tag: string; ct: number; d: number; rs: number; src: string; slot: string };
type Fr = { idle: number; t: number; dip: number; kind: string; id: number; ct: number; paused: boolean; rs: number; vn: number; vmt: number; vis: string; vol: number; all: [number, number, number][] };

/** --browser webkit: Playwright's WebKit (Safari's engine, native HLS; no screencast or network emulation there) */
const engine = arg('--browser', 'chromium');
const wk = engine === 'webkit';
const browser = wk ? await webkit.launch({ headless: true, executablePath: process.env.WEBKIT_PATH || undefined }) : await launch();
const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
if (block) await ctx.route(`https://iabied-films.pages.dev/${block}/**`, (r) => r.abort());
/** --delay book-01:9000: hold that item's stream requests this long (the next item not ready at the hand-off) */
const delay = arg('--delay', '');
if (delay) {
  const [id, ms] = delay.split(':');
  await ctx.route(`https://iabied-films.pages.dev/${id}/**`, async (r) => {
    await new Promise((res) => setTimeout(res, Number(ms)));
    await r.continue().catch(() => {});
  });
}
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('[console]', m.text().slice(0, 200)));
await page.addInitScript(INSTR);

const url = `${base}/show/${from}${mode === 'play' ? '/play' : ''}`;
await page.goto(url);
// the slower link starts once the page and the first item are up (the dev server's hundreds of modules would time out)
const slowLink = async () => {
  if (wk || !(kbps || rtt)) return;
  const net = await ctx.newCDPSession(page);
  await net.send('Network.enable');
  await net.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: kbps ? (kbps * 1000) / 8 : -1, uploadThroughput: -1 });
};
const card = from === 'intermission';
let fromId = 0, dur = 8;
if (card) await page.waitForSelector('.show-slot.on', { timeout: 30000 });
else {
  await page.waitForFunction(`(() => { const m = window.__seam.active(); return m && m.duration > 0 && m.readyState >= 2 && !m.paused; })()`, null, { timeout: 90000 });
  fromId = (await page.evaluate(`window.__seam.id(window.__seam.active())`)) as number;
  dur = (await page.evaluate(`window.__seam.active().duration`)) as number;
  await page.evaluate(`(() => { const m = window.__seam.active(); m.currentTime = Math.max(0, m.duration - ${lead}); })()`);
}
await slowLink();
console.log(`${url} (${engine}, ${aspect}, ${mode}${block ? `, blocking ${block}` : ''}${kbps ? `, ${kbps} kbit/s` : ''}${rtt ? `, rtt ${rtt} ms` : ''}): item media #${fromId}, ${dur.toFixed(2)} s; seeked to end - ${lead} s`);

// the screen as composited
const cdp = wk ? null : await ctx.newCDPSession(page);
const shots: { ts: number; data: string }[] = [];
cdp?.on('Page.screencastFrame', (f: { data: string; sessionId: number; metadata: { timestamp?: number } }) => {
  shots.push({ ts: (f.metadata.timestamp ?? Date.now() / 1000) * 1000, data: f.data });
  void cdp!.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp?.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 480, maxHeight: 480, everyNthFrame: 1 });
const origin = (await page.evaluate('performance.timeOrigin')) as number;

// WebKit has no screencast: screenshots in a loop from 0.6 s before the end to 1.2 s after (sparse but real)
if (wk && !card) {
  await page.waitForFunction(`(() => { const m = window.__seam.active(); return !m || window.__seam.id(m) !== ${fromId} || m.duration - m.currentTime < 0.6; })()`, null, { timeout: (lead + 30) * 1000, polling: 20 });
  const t0 = Date.now();
  while (Date.now() - t0 < 1800) {
    const a = Date.now();
    const buf = await page.screenshot({ type: 'jpeg', quality: 50, scale: 'css' });
    shots.push({ ts: (a + Date.now()) / 2, data: buf.toString('base64') });
  }
}
// wait for the outgoing media to end (or vanish) and the next item to run for afterS seconds
await page.waitForFunction(
  card ? `(() => { const S = window.__seam; const a = S.active(); if (a && !S.gone) S.gone = performance.now(); return S.gone && performance.now() - S.gone > ${afterS * 1000}; })()` : `(() => { const S = window.__seam; const e = S.ev.find((x) => x.id === ${fromId} && x.ty === 'ended'); const a = S.active(); const t0 = e ? e.t : S.gone; if (!e && (!a || S.id(a) !== ${fromId}) && !S.gone) S.gone = performance.now(); return (t0 || S.gone) && performance.now() - (t0 || S.gone) > ${afterS * 1000}; })()`,
  null,
  { timeout: (lead + afterS + 60) * 1000, polling: 100 },
);
await cdp?.send('Page.stopScreencast');
const ev = (await page.evaluate('window.__seam.ev')) as Ev[];
const fr = (await page.evaluate('window.__seam.fr')) as Fr[];

// screencast luma, decoded in a blank page
const helper = await ctx.newPage();
const lumas: number[] = [];
for (let i = 0; i < shots.length; i += 40) {
  const batch = shots.slice(i, i + 40).map((s) => s.data);
  const ls = (await helper.evaluate(
    `Promise.all(${JSON.stringify(batch)}.map(async (b) => { const bm = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + b)).blob()); const c = new OffscreenCanvas(bm.width, bm.height); const g = c.getContext('2d'); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, bm.width, bm.height).data; let s = 0, mx = 0; for (let k = 0; k < d.length; k += 16) { const y = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; s += y; if (y > mx) mx = y; } return [s / (d.length / 16), mx]; }))`,
  )) as [number, number][];
  lumas.push(...ls.map(([m, mx]) => (mx < 24 ? 0 : m)));
}

// ---- the hand-off
const ended = ev.find((e) => e.id === fromId && e.ty === 'ended');
// the frame where the active slot's media changed
const sw = fr.findIndex((f, i) => i > 0 && fr[i - 1].id === fromId && f.id !== fromId && (!card || fr[i - 1].kind === 'card'));
const swT = sw >= 0 ? fr[sw].t : NaN;
const toId = sw >= 0 ? fr[sw].id : 0;
// outgoing: the last frame its time advanced (its sound and picture stop there)
let outLast = card ? swT : NaN;
for (let i = 1; i < fr.length; i++) if (fr[i].id === fromId && fr[i - 1].id === fromId && fr[i].ct > fr[i - 1].ct + 1e-4) outLast = Math.min(fr[i].t, fr[i - 1].t + (fr[i].ct - fr[i - 1].ct) * 1000);
// incoming: the first frame its time advanced (hidden or on stage: the Show may start it a moment before the cut)
let inFirst = NaN;
const ctOf = (f: Fr, id: number) => f.all?.find((x) => x[0] === id)?.[1];
for (let i = Math.max(1, sw - 120); i < fr.length && sw >= 0; i++) {
  const a = ctOf(fr[i - 1], toId), b = ctOf(fr[i], toId);
  if (a != null && b != null && b > a + 1e-4) { inFirst = fr[i - 1].t + Math.max(0, (fr[i].t - fr[i - 1].t) - (b - a) * 1000); break; }
}
// incoming: first frame presented after the switch (video)
let inPresent = NaN;
for (let i = Math.max(1, sw); i < fr.length && sw >= 0; i++) if (fr[i].id === toId && fr[i].vn > fr[sw].vn) { inPresent = fr[i].t; break; }
// dip: total time the overlay was more than half opaque, within -3..+6 s of the switch
const win = fr.filter((f) => f.t > swT - 3000 && f.t < swT + 6000);
let dipMs = 0, dipFrom = NaN, dipTo = NaN;
for (let i = 1; i < win.length; i++) if (win[i - 1].dip > 0.5) { dipMs += win[i].t - win[i - 1].t; if (isNaN(dipFrom)) dipFrom = win[i - 1].t; dipTo = win[i].t; }
// screencast: the longest run of near-black frames (mean luma < 6 on 0-255, or nothing brighter than 24) near the switch
const sc = shots.map((s, i) => ({ t: s.ts - origin, y: lumas[i] })).filter((s) => s.t > swT - 3000 && s.t < swT + 6000);
let run = 0, runFrom = NaN, best = 0, bestFrom = NaN, bestTo = NaN;
for (let i = 0; i < sc.length; i++) {
  if (sc[i].y < 6) {
    if (!run) runFrom = sc[i].t;
    run++;
    const to = i + 1 < sc.length ? sc[i + 1].t : sc[i].t;
    if (to - runFrom > best) { best = to - runFrom; bestFrom = runFrom; bestTo = to; }
  } else run = 0;
}
// the incoming's frames already decoded when it came on stage (>= 1: its first frame shows at the cut, not black)
const framesAtCut = sw >= 0 ? fr[sw].vn : -1;
// the screencast's longest silence near the cut (it sends a frame only when the screen changes, and fewer when busy)
let scGap = 0;
for (let i = 1; i < sc.length; i++) if (Math.abs(sc[i].t - swT) < 600) scGap = Math.max(scGap, sc[i].t - sc[i - 1].t);
const rel = (t: number) => (Number.isFinite(t) ? `${((t - swT) / 1000).toFixed(3)} s` : 'n/a');
const ms = (a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) ? `${Math.round(b - a)} ms` : 'n/a');
const kindOut = fr.find((f) => f.id === fromId)?.kind;
const kindIn = sw >= 0 ? fr[sw].kind : 'none';
console.log(`hand-off ${kindOut} #${fromId} -> ${kindIn} #${toId} (times relative to the switch of the active slot)`);
console.log(`  outgoing ended event: ${ended ? rel(ended.t) : 'none'}; its last advancing frame: ${rel(outLast)}`);
console.log(`  incoming first presented video frame: ${rel(inPresent)}; first advancing frame (sound starts): ${rel(inFirst)}`);
console.log(`  SOUND GAP (outgoing's clock stops -> incoming's starts; negative = overlap): ${ms(outLast, inFirst)}`);
console.log(`  incoming frames decoded when it came on stage: ${framesAtCut} (the screencast's longest pause near the cut ${Math.round(scGap)} ms)`);
const woke = fr.filter((f) => f.t > swT - 1000 && f.t < swT + 3000 && !f.idle);
const wasIdle = fr.some((f) => f.t > swT - 3000 && f.t < swT - 1000 && f.idle);
console.log(`  chrome: ${wasIdle ? (woke.length ? `WOKE at the hand-off (${rel(woke[0].t)})` : 'stayed hidden') : 'was not hidden before'}`);
console.log(`  dip > 50%: ${Math.round(dipMs)} ms (${rel(dipFrom)} .. ${rel(dipTo)})`);
console.log(`  screencast: ${sc.length} frames in -3..+6 s; longest near-black run ${Math.round(best)} ms (${rel(bestFrom)} .. ${rel(bestTo)})`);
const near = ev.filter((e) => e.t > swT - 2500 && e.t < swT + 3000 && (e.id === fromId || e.id === toId));
for (const e of near) console.log(`    ev ${rel(e.t).padStart(9)} #${e.id} ${e.tag} ${e.ty.padEnd(15)} ct ${e.ct} rs ${e.rs} ${e.src}`);
const res = { url, engine, aspect, mode, block, kbps, rtt, kindOut, kindIn, fromId, toId, endedRel: ended ? (ended.t - swT) / 1000 : null, outLast: (outLast - swT) / 1000, inPresent: (inPresent - swT) / 1000, inFirst: (inFirst - swT) / 1000, soundGapMs: inFirst - outLast, dipMs, blackRunMs: best, blackFrom: (bestFrom - swT) / 1000, framesAtCut, scGap, chromeWoke: wasIdle ? woke.length > 0 : null };
console.log('RESULT ' + JSON.stringify(res));
if (out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/seam.json`, JSON.stringify({ res, ev, fr: fr.filter((f) => f.t > swT - 3000 && f.t < swT + 6000).map((f) => ({ ...f, t: f.t - swT })), sc: sc.map((s) => ({ t: s.t - swT, y: +s.y.toFixed(1) })) }, null, 1));
  // the screencast frames around the switch, to look at
  shots.forEach((s, i) => { const t = s.ts - origin - swT; if (t > -800 && t < 1500) writeFileSync(`${out}/f${String(i).padStart(4, '0')}_${Math.round(t)}ms.jpg`, Buffer.from(s.data, 'base64')); });
}
await browser.close();
