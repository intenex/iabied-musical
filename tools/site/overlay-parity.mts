// The live lyrics on two builds at the same film times, for looking at side by side (the overlay's cost cuts must not
// change its look): writes <out>/<label>-<w>x<h>-<t>.png for each time.
//   npx tsx tools/site/overlay-parity.mts --base http://127.0.0.1:5425 --label after --out <dir> [--song easy-call] [--lang zh-Hans] [--at 40,75] [--w 1920 --h 1080]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5425').replace(/\/$/, '');
const label = arg('--label', 'run');
const out = arg('--out', 'out/lab/site-player/parity');
const song = arg('--song', 'easy-call');
const lang = arg('--lang', 'zh-Hans');
const w = +arg('--w', '1920');
const h = +arg('--h', '1080');
mkdirSync(out, { recursive: true });
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
await page.goto(`${base}/song/${song}?lang=${lang}`, { timeout: 300000, waitUntil: 'domcontentloaded' });
await page.locator('.sp-play').click({ timeout: 60000 });
const V = `document.querySelector('.sp-screen video')`;
await page.waitForFunction(`${V} && ${V}.currentTime > 0.5 && ${V}.videoHeight >= 720`, null, { timeout: 180000, polling: 200 });
await page.evaluate(`${V}.pause()`);
for (const t of arg('--at', '40,75').split(',').map(Number)) {
  await page.evaluate(`${V}.currentTime = ${t}`);
  await page.waitForFunction(`(() => { const v = ${V}; return !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - ${t}) < 0.1; })()`, null, { timeout: 120000, polling: 200 });
  // only once the top rung's frame is up
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, `${label}-${w}x${h}-${t}.png`) });
  console.log(`${label} ${t}: picture ${await page.evaluate(`${V}.videoHeight`)}p`);
}
await browser.close();
