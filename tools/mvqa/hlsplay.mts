// Play a folder of HLS through hls.js in Chrome for Testing, across given moments, on every rung: the player's view of a
// patched rev. Reports stalls and hls.js errors; exit 1 on any.
//   npx tsx tools/mvqa/hlsplay.mts <http://host/path/master.m3u8> <t1,t2,...> [--secs 5]
// The page sits at the server's origin so its requests are same-origin; a root page is made up here, since the films site has none.
import { createRequire } from 'node:module';
import { launch } from '../../render/browser.ts';

const [url, times] = process.argv.slice(2);
const i = process.argv.indexOf('--secs');
const secs = i > 0 ? Number(process.argv[i + 1]) : 5;
const moments = times.split(',').map(Number);
const hlsPath = createRequire(import.meta.url).resolve('hls.js/dist/hls.min.js');

const browser = await launch();
const page = await browser.newPage();
const origin = new URL('/', url).href;
await page.route(origin, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>hlsplay</title>' }));
await page.goto(origin);
await page.addScriptTag({ path: hlsPath });
await page.addScriptTag({ content: 'window.__name = (f) => f;' });  // tsx wraps inner functions in __name
const out = await page.evaluate(async ({ url, moments, secs }) => {
  const Hls = (window as unknown as { Hls: any }).Hls;
  const supported = MediaSource.isTypeSupported('video/mp4; codecs="avc1.640032,mp4a.40.2"');
  if (!Hls.isSupported() || !supported) return { unsupported: true, supported };
  const video = document.createElement('video');
  video.muted = true;
  video.width = 640;
  document.body.append(video);
  const errors: string[] = [];
  const hls = new Hls({ startFragPrefetch: false, maxBufferLength: 12 });
  hls.on(Hls.Events.ERROR, (_: unknown, d: any) => errors.push(`${d.fatal ? 'FATAL ' : ''}${d.type}/${d.details}`));
  hls.loadSource(url);
  hls.attachMedia(video);
  await new Promise<void>((res) => hls.on(Hls.Events.MANIFEST_PARSED, () => res()));
  const levels = hls.levels.length;
  const rows: unknown[] = [];
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (let level = 0; level < levels; level++) {
    hls.currentLevel = level;
    for (const t of moments) {
      const start = Math.max(0, t - secs / 2);
      video.currentTime = start;
      await video.play().catch(() => {});
      const t0 = performance.now();
      let last = video.currentTime, stuck = 0, maxStuck = 0;
      // real time, up to 12x the stretch under a loaded machine
      while (video.currentTime < start + secs && performance.now() - t0 < secs * 12000) {
        await wait(100);
        if (video.currentTime === last) { stuck += 100; maxStuck = Math.max(maxStuck, stuck); } else stuck = 0;
        last = video.currentTime;
      }
      const q = video.getVideoPlaybackQuality();
      rows.push({ level, height: hls.levels[level].height, t, reached: +video.currentTime.toFixed(2), wanted: +(start + secs).toFixed(2), maxStuckMs: maxStuck, dropped: q.droppedVideoFrames, decoded: q.totalVideoFrames, seconds: +((performance.now() - t0) / 1000).toFixed(1) });
      video.pause();
    }
  }
  return { rows, errors, levels };
}, { url, moments, secs });
await browser.close();
console.log(JSON.stringify(out, null, 0));
const bad = (out as any).unsupported || (out as any).errors?.some((e: string) => e.startsWith('FATAL')) || (out as any).rows?.some((r: any) => r.reached < r.wanted - 0.5);
process.exit(bad ? 1 : 0);
