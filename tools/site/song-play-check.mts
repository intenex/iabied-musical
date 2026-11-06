// Every song page's player, as a first-time visitor uses it: the first press starts the film, Space and K pause and play
// straight after that press, the arrows step, a click on the scrub bar lands, F is full screen, the end card comes up,
// the language switch keeps the place, a phone turned on its side keeps the place. One line per check.
//   npx tsx tools/site/song-play-check.mts [--base https://iabied-musical.vercel.app] [--songs easy-call,go-hard] [--lang en]
//     [--view desktop|phone] [--brief]    (--brief: first press, plays through hls.js, one seek)
// Uses Chrome for Testing, never the user's Chrome.
import { launch } from '../../render/browser.ts';
import { SONGS } from '../../src/content/catalog.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const lang = arg('--lang', 'en');
const brief = process.argv.includes('--brief');
const view = arg('--view', 'desktop');
const ids = arg('--songs', SONGS.map((s) => s.id).join(',')).split(',');
const VIEW = view === 'phone'
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

const browser = await launch();
let fails = 0;
const say = (ok: boolean, what: string) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
for (const id of ids) {
  const ctx = await browser.newContext({ ...VIEW, locale: lang === 'en' ? 'en-US' : lang });
  await ctx.addInitScript(`try { localStorage.setItem('iabied.lyricsLang', ${JSON.stringify(lang)}); } catch {}`);
  const page = await ctx.newPage();
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  await page.goto(`${base}/song/${id}`, { waitUntil: 'load', timeout: 90_000 });
  await page.waitForSelector('.sp-play', { timeout: 30_000 });
  await page.waitForTimeout(800);
  const V = `document.querySelector('.sp-screen video.video')`;
  const state = () => page.evaluate(`(() => { const v = ${V}; return v ? { t: v.currentTime, paused: v.paused, d: v.duration, src: v.currentSrc.slice(0, 8), stream: v.dataset.stream, w: v.videoWidth, h: v.videoHeight, rs: v.readyState, failed: !!document.querySelector('.film-failed'), spin: !!document.querySelector('.film-buffering, .sp-wait'), active: document.activeElement ? document.activeElement.className || document.activeElement.tagName : '' } : null; })()`) as Promise<{ t: number; paused: boolean; d: number; src: string; stream: string; w: number; h: number; rs: number; failed: boolean; spin: boolean; active: string } | null>;
  const waitAdvance = async (from: number, ms: number) => {
    const t0 = Date.now();
    let s = await state();
    while (Date.now() - t0 < ms) {
      s = await state();
      if (s && !s.paused && s.t > from + 0.25) return { ok: true, ms: Date.now() - t0, s };
      if (s?.failed) break;
      await page.waitForTimeout(100);
    }
    return { ok: false, ms: Date.now() - t0, s };
  };
  const t0 = Date.now();
  await page.tap?.('.sp-play').catch(() => page.click('.sp-play'));
  const first = await waitAdvance(0, 45_000);
  console.log(`-- ${id} ${lang} ${view}: first press -> moving ${first.ms} ms (${Date.now() - t0}), ${first.s?.w}x${first.s?.h}, ${first.s?.src}, ${first.s?.stream?.split('/').slice(-3).join('/')}`);
  say(first.ok, `${id}: the first press starts the film`);
  say(!!first.s?.src.startsWith('blob:'), `${id}: hls.js (blob: source)`);
  if (!first.ok) { await ctx.close(); continue; }
  if (view === 'desktop') {
    await page.keyboard.press('Space');
    await page.waitForTimeout(350);
    const s1 = await state();
    say(!!s1?.paused, `${id}: Space right after the press pauses (focus on ${s1?.active})`);
    await page.keyboard.press('Space');
    const s1b = await waitAdvance(s1?.t ?? 0, 6000);
    say(s1b.ok, `${id}: Space plays again`);
    await page.keyboard.press('k');
    await page.waitForTimeout(350);
    const s1c = await state();
    say(!!s1c?.paused, `${id}: K pauses`);
    await page.keyboard.press('k');
    const s2 = await waitAdvance(s1c?.t ?? 0, 6000);
    say(s2.ok, `${id}: K plays again`);
    const before = (await state())!.t;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
    const s3 = await state();
    say(!!s3 && s3.t > before + 3, `${id}: the right arrow steps (${before.toFixed(1)} -> ${s3?.t.toFixed(1)})`);
  }
  // the scrub bar at its middle
  const bar = await page.locator('.sp-scrub').boundingBox();
  if (bar) await page.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);
  const s4 = await state();
  const landed = await waitAdvance((s4?.d ?? 100) / 2 - 3, 25_000);
  say(landed.ok && Math.abs((landed.s?.t ?? 0) - (s4?.d ?? 0) / 2) < 8, `${id}: a click on the scrub bar lands (${landed.s?.t.toFixed(1)} of ${s4?.d.toFixed(1)}, ${landed.ms} ms)`);
  if (!brief) {
    // the language switch keeps the place and goes on playing (the lyric-free cut, the words drawn over it)
    {
      const before2 = (await state())!;
      const other = lang === 'ja' ? 'zh-Hans' : 'ja';
      await page.locator(`.sp-bar .langs button[lang="${other}"]`).click({ timeout: 8000 });
      await page.waitForTimeout(600);
      const after2 = await waitAdvance(before2.t, 25_000);
      say(after2.ok && Math.abs((after2.s?.t ?? 0) - before2.t) < 8, `${id}: the language switch keeps the place (${before2.t.toFixed(1)} -> ${after2.s?.t.toFixed(1)}, ${after2.ms} ms, ${after2.s?.stream?.split('/').slice(-4).join('/')})`);
    }
  }
  if (!brief && view === 'desktop') {
    await page.keyboard.press('f');
    await page.waitForTimeout(700);
    const isFs = await page.evaluate('!!document.fullscreenElement || document.body.classList.contains("sp-fs")');
    say(!!isFs, `${id}: F goes full screen`);
    await page.keyboard.press('f');
    await page.waitForTimeout(500);
    say(!(await page.evaluate('!!document.fullscreenElement')), `${id}: F comes back`);
    // the end card
    await page.evaluate(`(() => { const v = ${V}; v.currentTime = v.duration - 2.5; })()`);
    await page.waitForSelector('.sp-end', { timeout: 25_000 }).then(() => say(true, `${id}: the end card comes up`)).catch(() => say(false, `${id}: the end card comes up`));
  }
  if (view === 'phone') {
    const b0 = (await state())!;
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(800);
    const r1 = await waitAdvance(b0.t, 25_000);
    say(r1.ok && Math.abs((r1.s?.t ?? 0) - b0.t) < 8 && !r1.s?.stream?.includes('portrait'), `${id}: turned on its side: the wide cut, the same place (${b0.t.toFixed(1)} -> ${r1.s?.t.toFixed(1)}, ${r1.s?.stream?.split('/').slice(-3).join('/')})`);
    await page.screenshot({ path: `out/site-critic/rot-${id}.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
    const b1 = (await state())!;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(800);
    const r2 = await waitAdvance(b1.t, 25_000);
    say(r2.ok && Math.abs((r2.s?.t ?? 0) - b1.t) < 8 && !!r2.s?.stream?.includes('portrait'), `${id}: upright again: the tall cut, the same place (${b1.t.toFixed(1)} -> ${r2.s?.t.toFixed(1)})`);
  }
  const last = await state();
  say(!last?.failed, `${id}: no film-failed card`);
  say(!errs.length, `${id}: no console errors${errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
