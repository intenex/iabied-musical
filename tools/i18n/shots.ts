/**
 * Screenshots of the site's player with live read-along lyrics, for checking a language (or the English parity):
 *   npx tsx tools/i18n/shots.ts --song grown-not-crafted --lang ja,zh-Hans --aspect landscape,portrait --times 41.2,60.5 \
 *     [--base http://127.0.0.1:5260] [--q livelyrics=over] [--out out/i18n/shots]
 * The film's frame is made to fill a 960x540 (or 540x960) window at 2x, so each shot is the film's own size
 * (1920x1080 or 1080x1920): <out>/<song>-<lang>-<aspect>-<t>.png. Uses Chrome for Testing (render/browser.ts).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../../render/browser.ts';

const argv = process.argv.slice(2);
const opt = (k: string, d: string) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : d);
const song = opt('--song', 'grown-not-crafted');
const langs = opt('--lang', 'ja').split(',');
const aspects = opt('--aspect', 'landscape').split(',');
const base = opt('--base', 'http://127.0.0.1:5260');
const q = opt('--q', '');
const out = opt('--out', 'out/i18n/shots');
const times = opt('--times', '30').split(',').map(Number);
mkdirSync(out, { recursive: true });

const browser = await launch();
for (const aspect of aspects) for (const lang of langs) await shoot(lang, aspect);
await browser.close();

async function shoot(lang: string, aspect: string) {
  const [w, h] = aspect === 'portrait' ? [540, 960] : [960, 540];
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: 2,
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('[page]', m.text()));
  // tsx names the arrow functions it compiles with an __name helper the page doesn't have
  await page.addInitScript('globalThis.__name = (f) => f');
  await page.addInitScript((l) => localStorage.setItem('iabied.lyricsLang', l), lang);
  await page.goto(`${base}/${q ? `?${q}` : ''}#/song/${song}/branch`);
  await page.waitForSelector('.frame video');
  // the film's frame fills the window (so its shape picks the cut), the site's chrome hidden
  await page.addStyleTag({
    content:
      '.frame{position:fixed!important;inset:0!important;z-index:999!important;background:#000} .fs-controls,.exits{display:none!important}',
  });
  await page.waitForFunction(
    () => (document.querySelector('.frame video') as HTMLVideoElement)?.readyState >= 1,
    null,
    { timeout: 60_000 },
  );
  for (const t of times) {
    await page.evaluate(async (tt) => {
      const v = document.querySelector('.frame video') as HTMLVideoElement;
      v.pause();
      await new Promise<void>((res) => {
        const done = () => res();
        v.addEventListener('seeked', done, { once: true });
        v.currentTime = tt;
      });
      // wait for the frame to be presented and the fonts the lyrics use
      await new Promise((r) => setTimeout(r, 400));
      await document.fonts.ready;
    }, t);
    await page.waitForTimeout(900);
    const file = join(
      out,
      `${song}-${lang}${q ? '-' + q.replace(/[^a-z0-9]+/gi, '') : ''}-${aspect}-${t.toFixed(2)}.png`,
    );
    await page.screenshot({ path: file });
    // a small copy for review (half size: 960x540 or 540x960)
    spawnSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      file,
      '-vf',
      'scale=iw/2:-1',
      '-q:v',
      '3',
      file.replace(/\.png$/, '.sm.jpg'),
    ]);
    console.log(file);
  }
  await page.close();
}
