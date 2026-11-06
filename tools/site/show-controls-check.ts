// The Show's controls still work with the reused media elements: next/previous, the strip's chapter jump, the
// arrow-key seek, the scrub bar, play/pause, and the page never holds more than a handful of <video> elements.
//   npx tsx tools/site/show-controls-check.ts --base http://127.0.0.1:5341 [--aspect landscape|portrait]
// Prints one line per check (ok / FAIL) and exits 1 on any failure. Chrome for Testing (render/browser.ts).
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const base = arg('--base', 'http://127.0.0.1:5341').replace(/\/$/, '');
const portrait = arg('--aspect', 'landscape') === 'portrait';
const browser = await launch();
const page = await browser.newPage({ viewport: portrait ? { width: 390, height: 780 } : { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
// the active slot's media, as plain JS (tsx would wrap a named function in a helper the page lacks)
const ACTIVE = `document.querySelector('.show-slot.on video, .show-slot.on audio')`;
const state = async () =>
  (await page.evaluate(`(() => { const m = ${ACTIVE}; return { src: m ? (m.dataset.stream || m.currentSrc || '').split('/').slice(-4, -2).join('/') : '', t: m ? m.currentTime : -1, d: m ? m.duration : 0, playing: m ? !m.paused : false, videos: document.querySelectorAll('video').length, title: document.querySelector('.sc-t')?.textContent || '' }; })()`)) as { src: string; t: number; d: number; playing: boolean; videos: number; title: string };
const until = async (name: string, f: string, ms = 30000) => {
  try {
    await page.waitForFunction(f, null, { timeout: ms, polling: 100 });
    return true;
  } catch {
    check(name, false, 'timed out');
    return false;
  }
};
const playingSrc = (part: string) => `(() => { const m = ${ACTIVE}; return m && !m.paused && (m.dataset.stream || m.currentSrc || '').includes('${part}') && m.currentTime > 0.3; })()`;

await page.goto(`${base}/show/book-01`);
if (await until('book-01 plays', playingSrc('book-01'), 60000)) check('book-01 plays', true, JSON.stringify(await state()));

// seek: → is +5 s
let s0 = await state();
await page.mouse.move(10, 10);
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(600);
let s1 = await state();
check('Arrow right seeks +5 s', s1.t - s0.t > 4 && s1.t - s0.t < 7, `${s0.t.toFixed(2)} -> ${s1.t.toFixed(2)}`);

// the scrub bar: half way
await page.mouse.move(20, 20);
const bar = await page.locator('.sc-scrub').boundingBox();
if (bar) {
  await page.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await page.waitForTimeout(800);
  s1 = await state();
  check('scrub to the middle', Math.abs(s1.t - s1.d / 2) < 4, `${s1.t.toFixed(1)} of ${s1.d.toFixed(1)}`);
} else check('scrub bar shown', false);

// pause and play (space)
await page.keyboard.press(' ');
await page.waitForTimeout(400);
s0 = await state();
await page.waitForTimeout(600);
s1 = await state();
check('space pauses', !s1.playing && Math.abs(s1.t - s0.t) < 0.05, `${s0.t.toFixed(2)} -> ${s1.t.toFixed(2)}`);
await page.keyboard.press(' ');
await page.waitForTimeout(800);
check('space plays', (await state()).playing);

// next item (shift + →): the song
await page.keyboard.press('Shift+ArrowRight');
if (await until('next item: Easy Call plays', playingSrc('easy-call'))) check('next item: Easy Call plays', true, JSON.stringify(await state()));
// previous (shift + ←) after 4 s restarts the item; within it goes back
await page.keyboard.press('Shift+ArrowLeft');
if (await until('previous item: book-01 plays', playingSrc('book-01'))) check('previous item: book-01 plays', true);

// a chapter from the strip: the 5th segment (book-03)
await page.mouse.move(30, 30);
await page.locator('.strip .seg').nth(5).click();
if (await until('strip jump: book-03 plays', playingSrc('book-03'))) check('strip jump: book-03 plays', true, JSON.stringify(await state()));

// let it run into its song (a straight cut), then check the element count
await page.evaluate(`(() => { const m = ${ACTIVE}; m.currentTime = m.duration - 22; })()`);
if (await until('book-03 hands off to its song', playingSrc('grown-not-crafted'), 60000)) check('book-03 hands off to its song', true);
const vids = (await state()).videos;
check('at most 5 <video> elements on the page', vids <= 5, `${vids}`);
const title = (await state()).title;
check('the transport names the song', /grown/i.test(title), title);
await browser.close();
process.exit(failed ? 1 : 0);
