// The playback lab: how a film plays under bad networks, slow CPUs and huge screens, in numbers.
//   npx tsx tools/site/playbacklab.mts --base http://127.0.0.1:5423 --label after [--only tv-5m,slow-cpu] [--out out/lab/site-player]
//     [--ladder http://127.0.0.1:8791/x/r1]   play this local packaging (render/hls.sh; CORS on) wherever easy-call's landscape cut is asked for
// Streams come from the real film hosts. Throttling is Chrome's own (CDP): Network.emulateNetworkConditions,
// Emulation.setCPUThrottlingRate. Chrome for Testing, headless (render/browser.ts), one scenario at a time.
//
// Prints one row per scenario and writes the whole sample to <out>/<label>/<scenario>.json:
//   engine    hls.js (a blob: source) or the browser's native HLS
//   start     seconds from navigation to the film's clock moving
//   stalls    times the film stopped while it should have played (over 250 ms), total seconds, the longest
//   rate      media seconds per wall second while not stalled, and the worst 5-s window ("playing super slowly")
//   drop      dropped / total frames (getVideoPlaybackQuality; comparative only, see below)
//   fps       frames actually presented per second (requestVideoFrameCallback)
//   rungs     share of the time at each picture height
//   ahead     seconds buffered ahead: mean, lowest once started
//   jank      animation frames over 50 ms per minute (how loaded the page's main thread and compositor are)
//   err       an error card, or the Show skipping or falling back to a radio play
//
// Headless Chrome's decoder and compositor aren't a real display's: read the decoder name it reports and treat
// dropped frames as a comparison between runs of the same machine, not as what a viewer would see. The Mac is shared,
// so each row also records the 1-minute load average.
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5423').replace(/\/$/, '');
const label = arg('--label', 'run');
const outDir = join(arg('--out', 'out/lab/site-player'), label);
const only = arg('--only', '').split(',').filter(Boolean);
const ladder = arg('--ladder', '').replace(/\/$/, '');
mkdirSync(outDir, { recursive: true });

interface Scenario {
  name: string;
  path: string;
  /** the song page needs its Play pressed */
  song?: boolean;
  seconds: number;
  w: number;
  h: number;
  dpr?: number;
  /** kbit/s and round trip (ms) */
  kbps?: number;
  rtt?: number;
  cpu?: number;
  /** network out for [from, to] seconds after the film starts */
  drops?: [number, number][];
}

const SCENARIOS: Scenario[] = [
  { name: 'plain', path: '/show/book-01', seconds: 45, w: 1280, h: 720 },
  { name: 'tv-5m', path: '/show/easy-call', seconds: 75, w: 3840, h: 2160, kbps: 5000, rtt: 40 },
  { name: 'tv-dpr2', path: '/song/easy-call', song: true, seconds: 60, w: 3840, h: 2160, dpr: 2, kbps: 20000, rtt: 20 },
  { name: 'link-1.5m', path: '/show/easy-call', seconds: 90, w: 1920, h: 1080, kbps: 1500, rtt: 80 },
  { name: 'drops-song', path: '/song/easy-call', song: true, seconds: 110, w: 1920, h: 1080, kbps: 5000, rtt: 60, drops: [[25, 40], [60, 85]] },
  { name: 'drops-scene', path: '/show/book-01', seconds: 100, w: 1920, h: 1080, kbps: 5000, rtt: 60, drops: [[20, 32], [50, 80]] },
  { name: 'slow-cpu', path: '/show/easy-call', seconds: 60, w: 3840, h: 2160, kbps: 8000, rtt: 40, cpu: 6 },
  { name: 'crappy-all', path: '/show/easy-call', seconds: 75, w: 1920, h: 1080, kbps: 1500, rtt: 120, cpu: 6 },
  { name: 'zh-tv', path: '/song/easy-call?lang=zh-Hans', song: true, seconds: 60, w: 3840, h: 2160, kbps: 20000, rtt: 20 },
  { name: 'zh-tv-cpu', path: '/song/easy-call?lang=zh-Hans', song: true, seconds: 60, w: 3840, h: 2160, dpr: 2, kbps: 20000, rtt: 20, cpu: 4 },
];

// runs in the page from its first moment: follows whichever <video> is on stage
const SAMPLER = `(() => {
  const L = window.__lab = {
    start: performance.now(), firstMove: 0, wall0: 0,
    stalls: [], stalling: 0, heights: {}, ahead: [], rates: [], waiting: 0, seekedAt: 0, rafs: 0, janks: 0,
    presented: 0, presented0: 0, errors: [], engine: '', radio: false, q0: null, q1: null, srcs: {}, lastT: -1, lastWall: 0, activeWall: 0, activeMedia: 0, skips: 0,
  };
  const film = () => document.querySelector('.show-slot.on video, .sp-screen video');
  const quality = (v) => { const q = v.getVideoPlaybackQuality(); return { totalVideoFrames: q.totalVideoFrames, droppedVideoFrames: q.droppedVideoFrames }; };
  let raf0 = performance.now();
  const onRaf = () => {
    const n = performance.now();
    L.rafs++;
    if (n - raf0 > 50) L.janks++;
    raf0 = n;
    requestAnimationFrame(onRaf);
  };
  requestAnimationFrame(onRaf);
  let bound = null;
  const window5 = [];
  setInterval(() => {
    const now = performance.now();
    const v = film();
    if (document.querySelector('[data-film-failed]')) L.errors.push(['film-failed', Math.round((now - L.start) / 1000)]);
    if (document.querySelector('.slot-radio')) L.radio = true;
    if (!v) return;
    if (bound !== v) {
      bound = v;
      v.addEventListener('waiting', () => L.waiting++);
      const onFrame = () => {
        L.presented++;
        if (bound === v) v.requestVideoFrameCallback(onFrame);
      };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(onFrame);
    }
    const src = v.currentSrc || '';
    L.engine = src.startsWith('blob:') ? 'hls.js' : src.includes('m3u8') ? 'native' : src ? 'file' : L.engine;
    const named = v.dataset.stream || src;
    if (named) L.srcs[named.split('/').slice(-4).join('/')] = 1;
    const t = v.currentTime;
    if (!L.firstMove && !v.paused && t > 0.02 && v.readyState >= 2) {
      L.firstMove = now;
      L.wall0 = now;
      L.q0 = quality(v);
      L.presented0 = L.presented;
    }
    if (!L.firstMove) return;
    const dt = now - L.lastWall;
    const moved = t - L.lastT;
    if (L.lastWall && !v.paused && !v.ended && dt < 2000) {
      if (moved < 0.005) {
        // not moving though it should
        L.stalling += dt;
      } else {
        if (L.stalling > 250) L.stalls.push(Math.round(L.stalling));
        L.stalling = 0;
        L.activeWall += dt;
        L.activeMedia += Math.max(0, moved);
        window5.push([now, moved]);
        while (window5.length && now - window5[0][0] > 5000) window5.shift();
        if (window5.length && now - window5[0][0] > 4500) L.rates.push(window5.reduce((a, x) => a + x[1], 0) / ((now - window5[0][0]) / 1000));
      }
    }
    L.lastT = t;
    L.lastWall = now;
    const h = v.videoHeight || 0;
    L.heights[h] = (L.heights[h] || 0) + dt;
    let a = 0;
    for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= t + 0.2 && v.buffered.end(i) > t) a = v.buffered.end(i) - t;
    L.ahead.push(a);
    L.q1 = quality(v);
  }, 100);
})();`;

const browser = await launch();
const rows: string[] = [];
const head = 'scenario     engine   start  stalls(n/total/max)  rate(mean/worst)  drop%  fps   rungs                  ahead(mean/low)  jank/min  err  load decoder';
console.log(head);

for (const s of SCENARIOS) {
  if (only.length && !only.includes(s.name)) continue;
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr ?? 1 });
  const page = await ctx.newPage();
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Media.enable').catch(() => {});
  const decoders = new Set<string>();
  const mediaErrors: string[] = [];
  cdp.on('Media.playerPropertiesChanged' as never, ((m: { properties: { name: string; value: string }[] }) => {
    for (const p of m.properties) {
      if (p.name === 'kVideoDecoderName') decoders.add(String(p.value).replace(/"/g, ''));
      if (p.name === 'kIsPlatformVideoDecoder' && String(p.value) === 'true') decoders.add('(platform)');
    }
  }) as never);
  cdp.on('Media.playerErrorsRaised' as never, ((m: { errors: { errorType: string; code: number }[] }) => {
    for (const e of m.errors) mediaErrors.push(`${e.errorType}:${e.code}`);
  }) as never);
  // what was fetched: bytes per rung, to prove what the buffer did
  const urls = new Map<string, string>();
  const bytes: Record<string, number> = {};
  cdp.on('Network.requestWillBeSent' as never, ((m: { requestId: string; request: { url: string } }) => urls.set(m.requestId, m.request.url)) as never);
  cdp.on('Network.loadingFinished' as never, ((m: { requestId: string; encodedDataLength: number }) => {
    const u = urls.get(m.requestId) ?? '';
    const r = /\/v(\d+)\/seg_/.exec(u);
    if (r) bytes[r[1]] = (bytes[r[1]] ?? 0) + m.encodedDataLength;
  }) as never);
  const shape = async (offline = false) =>
    cdp.send('Network.emulateNetworkConditions', {
      offline,
      latency: offline ? 0 : (s.rtt ?? 0),
      downloadThroughput: offline || !s.kbps ? (offline ? 0 : -1) : (s.kbps * 1000) / 8,
      uploadThroughput: offline || !s.kbps ? (offline ? 0 : -1) : (s.kbps * 1000) / 8,
    });
  if (ladder) {
    const master = await (await fetch(`${ladder}/landscape/master.m3u8`)).text();
    const absolute = master.split('\n').map((l) => (l && !l.startsWith('#') ? `${ladder}/landscape/${l}` : l)).join('\n');
    await page.route('**/easy-call/*/landscape/master.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', headers: { 'access-control-allow-origin': '*' }, body: absolute }));
  }
  await page.addInitScript(SAMPLER);
  // the page itself loads at full speed (the lab measures the film's stream, not the code's load)
  const t0 = Date.now();
  await page.goto(`${base}${s.path}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  if (s.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: s.cpu });
  await shape(false);
  if (s.song) await page.locator('.sp-play').click({ timeout: 60000 });
  // the film's clock starts: from here `seconds` run
  const moved = await page.waitForFunction(`window.__lab && window.__lab.firstMove > 0`, null, { timeout: 180000, polling: 200 }).then(() => true).catch(() => false);
  const start = (Date.now() - t0) / 1000;
  const t1 = Date.now();
  const drops = [...(s.drops ?? [])];
  let dark = false;
  while (Date.now() - t1 < s.seconds * 1000) {
    await page.waitForTimeout(500);
    const el = (Date.now() - t1) / 1000;
    const inDrop = drops.some(([a, b]) => el >= a && el < b);
    if (inDrop !== dark) {
      dark = inDrop;
      await shape(dark);
    }
  }
  const L = (await page.evaluate(`window.__lab`)) as {
    firstMove: number; stalls: number[]; stalling: number; heights: Record<string, number>; ahead: number[]; rates: number[]; waiting: number; rafs: number; janks: number;
    errors: [string, number][]; engine: string; radio: boolean; q0: { totalVideoFrames: number; droppedVideoFrames: number } | null; q1: { totalVideoFrames: number; droppedVideoFrames: number } | null;
    activeWall: number; activeMedia: number; srcs: Record<string, number>; presented: number; presented0: number;
  };
  const stalls = [...L.stalls, ...(L.stalling > 250 ? [Math.round(L.stalling)] : [])];
  const total = stalls.reduce((a, b) => a + b, 0) / 1000;
  const drop = L.q0 && L.q1 ? L.q1.droppedVideoFrames - L.q0.droppedVideoFrames : 0;
  const frames = L.q0 && L.q1 ? L.q1.totalVideoFrames - L.q0.totalVideoFrames : 0;
  const hs = Object.entries(L.heights).filter(([h]) => +h > 0).sort((a, b) => +b[0] - +a[0]);
  const hsum = hs.reduce((a, [, v]) => a + v, 0) || 1;
  const shownFps = (L.presented - L.presented0) / Math.max(1, (Date.now() - t1) / 1000);
  const rungs = hs.map(([h, v]) => `${h}:${Math.round((v / hsum) * 100)}%`).join(' ');
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const after = L.ahead.slice(50);
  const rec = {
    scenario: s, label, moved, start, stallsCount: stalls.length, stallTotal: total, stallMax: Math.max(0, ...stalls) / 1000, waiting: L.waiting,
    rateMean: L.activeWall ? L.activeMedia / (L.activeWall / 1000) : 0, rateWorst: L.rates.length ? Math.min(...L.rates) : 0,
    dropped: drop, frames, shownFps, rungs, aheadMean: mean(after), aheadLow: after.length ? Math.min(...after) : 0,
    jankPerMin: L.janks / ((Date.now() - t1) / 60000), errors: L.errors.slice(0, 5), errorCount: L.errors.length, radio: L.radio, engine: L.engine,
    decoders: [...decoders], mediaErrors: [...new Set(mediaErrors)], pageErrors: [...new Set(pageErrors)].slice(0, 5), bytes, load: loadavg()[0], srcs: Object.keys(L.srcs),
  };
  writeFileSync(join(outDir, `${s.name}.json`), JSON.stringify(rec, null, 1));
  const pad = (x: string | number, n: number) => String(x).padEnd(n);
  const err = L.errors.length ? `card@${L.errors[0][1]}s` : L.radio ? 'radio' : moved ? '-' : 'NOSTART';
  const row = `${pad(s.name, 13)}${pad(L.engine, 9)}${pad(start.toFixed(1), 7)}${pad(`${stalls.length} / ${total.toFixed(1)} / ${rec.stallMax.toFixed(1)}`, 21)}${pad(`${rec.rateMean.toFixed(3)} / ${rec.rateWorst.toFixed(2)}`, 18)}${pad(frames ? ((drop / frames) * 100).toFixed(1) : '-', 7)}${pad(shownFps.toFixed(0), 6)}${pad(rungs, 23)}${pad(`${rec.aheadMean.toFixed(0)} / ${rec.aheadLow.toFixed(1)}`, 17)}${pad(rec.jankPerMin.toFixed(0), 10)}${pad(err, 5)}${pad(rec.load.toFixed(0), 5)}${[...decoders].join(' ')}`;
  rows.push(row);
  console.log(row);
  await ctx.close();
}
await browser.close();
writeFileSync(join(outDir, 'summary.txt'), [head, ...rows].join('\n') + '\n');
