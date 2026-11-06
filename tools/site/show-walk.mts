// Walks the Show as a first-time visitor: the lobby, taking your seat, a song and a scene on stage with the chrome up and
// hidden, the subtitles, the programme, Pause for questions' side questions, a reload's Resume, a phone turned on its side.
// Screens go to <out>; one line per check.
//   npx tsx tools/site/show-walk.mts [--base https://iabied-musical.vercel.app] [--out out/site-critic/show]
//     [--views desktop,phone,land,4k] [--langs en,ja,zh-Hans]
// Uses Chrome for Testing, never the user's Chrome.
import { mkdirSync } from 'node:fs';
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const out = arg('--out', 'out/site-critic/show');
const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  fhd: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  '4k': { viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  land: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
} as const;
const views = arg('--views', 'desktop,phone,land').split(',') as (keyof typeof VIEWS)[];
const langs = arg('--langs', 'en,ja,zh-Hans').split(',');
mkdirSync(out, { recursive: true });
let fails = 0;
const say = (ok: boolean, what: string) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

const ACTIVE = `document.querySelector('.show-slot.on video, .show-slot.on audio')`;
const STATE = `(() => { const m = ${ACTIVE}; return { kind: m ? m.tagName : '', t: m ? m.currentTime : -1, d: m ? m.duration : 0, paused: m ? m.paused : true, src: m ? (m.currentSrc || '').slice(0, 5) : '', stream: m ? (m.dataset.stream || m.currentSrc || '').split('/').slice(-4, -2).join('/') : '',
  w: m && m.videoWidth, h: m && m.videoHeight,
  failed: !!document.querySelector('[data-film-failed]'), idle: document.body.classList.contains('show-idle'), lobby: !!document.querySelector('.house'),
  sub: (document.querySelector('.show-slot.on .subs-line, .show-slot.on .subs') || {}).textContent || '',
  title: (document.querySelector('.sc-t') || {}).textContent || '', overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`;
type St = { kind: string; t: number; d: number; paused: boolean; src: string; stream: string; w: number; h: number; failed: boolean; idle: boolean; lobby: boolean; sub: string; title: string; overflow: number };

const browser = await launch();
for (const v of views) for (const lang of langs) {
  const tag = `${v}-${lang}`;
  const ctx = await browser.newContext({ ...VIEWS[v], locale: lang === 'en' ? 'en-US' : lang });
  await ctx.addInitScript(`try { localStorage.setItem('iabied.lyricsLang', ${JSON.stringify(lang)}); } catch {}`);
  const page = await ctx.newPage();
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  const st = () => page.evaluate(STATE) as Promise<St>;
  const shot = (n: string) => page.screenshot({ path: `${out}/${tag}-${n}.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
  const moving = async (ms: number) => {
    const a = await st(); const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const s = await st();
      if (!s.paused && s.t > a.t + 0.2 && s.t > 0.1) return s;
      await page.waitForTimeout(150);
    }
    return null;
  };
  const press = async (sel: string) => { const el = page.locator(sel).first(); if (VIEWS[v].viewport.width < 1000 && 'hasTouch' in VIEWS[v]) await el.tap({ timeout: 8000 }); else await el.click({ timeout: 8000 }); };
  const wakeChrome = async () => { if (VIEWS[v].viewport.width >= 1000) await page.mouse.move(300 + Math.random() * 200, 300); else await page.touchscreen.tap(VIEWS[v].viewport.width / 2, VIEWS[v].viewport.height / 2); await page.waitForTimeout(450); };

  // ---- the lobby
  await page.goto(`${base}/show`, { waitUntil: 'load', timeout: 90_000 });
  await page.waitForSelector('.house', { timeout: 30_000 }).catch(() => say(false, `${tag}: the lobby opens`));
  await page.waitForTimeout(2600);
  await shot('01-lobby');
  const box = await page.evaluate(`(() => { const out = []; const H = innerHeight, W = innerWidth; for (const el of document.querySelectorAll('.lobby-main button, .lobby-main label, .night')) { const r = el.getBoundingClientRect(); if (r.height && (r.bottom > H + 1 || r.right > W + 1 || r.left < -1)) out.push((el.textContent || '').trim().slice(0, 30) + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' on ' + H); } const m = document.querySelector('.house'); return { off: out, scrollable: m ? m.scrollHeight > m.clientHeight + 1 : false, sw: document.documentElement.scrollWidth, overY: m ? getComputedStyle(m).overflowY : '' }; })()`) as { off: string[]; scrollable: boolean; overY: string };
  if (box.off.length) console.log(`note ${tag}: lobby below the fold: ${box.off.join('; ')} (scrollable ${box.scrollable}, overflow-y ${box.overY})`);
  say(!box.off.length || (box.scrollable && /auto|scroll/.test(box.overY)), `${tag}: the lobby fits, or scrolls`);

  // ---- take your seat
  const t0 = Date.now();
  await press('.lobby-actions .k-btn');
  const s1 = await moving(30_000);
  console.log(`-- ${tag}: seat -> moving ${Date.now() - t0} ms ${s1?.stream} ${s1?.w}x${s1?.h} ${s1?.src}`);
  say(!!s1, `${tag}: Take your seat starts the overture`);
  if (s1?.kind === 'VIDEO') say(s1.src === 'blob:', `${tag}: through hls.js`);
  await page.waitForTimeout(300);
  await wakeChrome();
  await shot('02-seat-chrome');
  await page.waitForTimeout(3600);
  const s1b = await st();
  await shot('03-seat-idle');
  say(s1b.idle || !s1b.d, `${tag}: the chrome hides by itself`);

  // ---- a scene: its subtitles (the chrome up, then hidden)
  await page.goto(`${base}/show/book-03`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const blocked = await page.locator('.tcard-tap, .blocked, [class*=blocked]').count();
  if (blocked) await page.locator('.tcard-tap, .blocked button, [class*=blocked] button').first().click().catch(() => {});
  const s2 = await moving(30_000);
  say(!!s2, `${tag}: a deep link to a scene plays (${s2?.stream})`);
  await page.evaluate(`(() => { const m = ${ACTIVE}; if (m) m.currentTime = 40; })()`);
  await page.waitForTimeout(2600);
  await shot('04-scene-idle');
  const s2b = await st();
  say(!!s2b.sub.trim(), `${tag}: the scene's subtitles are up at 40 s ("${s2b.sub.slice(0, 40)}")`);
  await wakeChrome();
  await shot('05-scene-chrome');
  // the subtitles switch
  await page.keyboard.press('c');
  await page.waitForTimeout(500);
  const offSub = await st();
  say(!offSub.sub.trim(), `${tag}: C takes the subtitles off`);
  await page.keyboard.press('c');

  // ---- the programme
  await wakeChrome();
  await page.locator(`.sc-row button[aria-label]`).nth(-2).click({ timeout: 8000 }).catch(async () => { await page.evaluate(`document.querySelectorAll('.sc-row button.ib')[document.querySelectorAll('.sc-row button.ib').length - 2].click()`); });
  await page.waitForTimeout(800);
  await shot('06-programme');
  const prog = await page.evaluate(`(() => { const p = document.querySelector('.chapters'); const r = p.getBoundingClientRect(); const a = document.activeElement; const items = [...p.querySelectorAll('.chap')]; return { open: p.classList.contains('open'), inView: r.left < innerWidth && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, focus: a ? a.className : '', n: items.length, clipped: items.filter((i) => i.scrollWidth > i.clientWidth + 2).length }; })()`) as { open: boolean; inView: boolean; focus: string; n: number; clipped: number };
  say(prog.open && prog.inView, `${tag}: the programme opens in view (${prog.n} items, focus on "${prog.focus}", clipped ${prog.clipped})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  // ---- a song on stage in this language
  await page.goto(`${base}/show/easy-call`, { waitUntil: 'load' });
  const s3 = await moving(30_000);
  say(!!s3, `${tag}: a deep link to a song plays (${s3?.stream})`);
  await page.waitForTimeout(800);
  await page.evaluate(`(() => { const m = ${ACTIVE}; if (m) m.currentTime = 60; })()`);
  await page.waitForTimeout(3400);
  await shot('07-song-idle');
  await wakeChrome();
  await shot('08-song-chrome');
  // the language switch in the controls keeps the place, and goes on playing
  if (VIEWS[v].viewport.width > 760) {
    const b4 = await st();
    const tb4 = Date.now();
    const other = lang === 'ja' ? 'zh-Hans' : 'ja';
    await page.locator('.sc-row .lang-btn').click({ timeout: 8000 }).catch(() => {});
    await page.locator(`.sc-row .lang-list button[lang="${other}"]`).click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(600);
    const af = await moving(25_000);
    say(!!af && af.t > b4.t - 3 && af.t < b4.t + (Date.now() - tb4) / 1000 + 3, `${tag}: the language switch keeps the place (${b4.t.toFixed(1)} -> ${af?.t.toFixed(1)} in ${((Date.now() - tb4) / 1000).toFixed(1)} s, ${af?.stream})`);
    await page.waitForTimeout(1800);
    await shot('08b-song-switched');
    await page.evaluate(`localStorage.setItem('iabied.lyricsLang', ${JSON.stringify(lang)})`);
  }

  // ---- Pause for questions: the chips in a scene's last seconds, the card after it, a side question
  await page.goto(`${base}/show/book-01/play`, { waitUntil: 'load' });
  const s4 = await moving(30_000);
  if (s4) {
    await page.evaluate(`(() => { const m = ${ACTIVE}; if (m) m.currentTime = Math.max(0, m.duration - 9); })()`);
    await page.waitForTimeout(2500);
    const chips = await page.locator('.side-chip').count();
    await shot('09-chips');
    await page.waitForFunction(`!!document.querySelector('.after-sides')`, undefined, { timeout: 25_000 }).catch(() => {});
    await page.waitForTimeout(700);
    await shot('10-after');
    const after = await page.evaluate(`[...document.querySelectorAll('.after-sides button, .after-next')].map((b) => b.textContent.trim().slice(0, 50))`) as string[];
    say(after.length > 0, `${tag}: Pause for questions stops on a card (chips ${chips}, buttons: ${after.join(' | ').slice(0, 120)})`);
    if (after.length > 1) {
      await page.locator('.after-sides button').first().click().catch(() => {});
      const s5 = await moving(25_000);
      say(!!s5, `${tag}: a side question plays (${s5?.stream || s5?.kind})`);
      await page.waitForTimeout(2200);
      await shot('11-side');
    }
  } else say(false, `${tag}: book-01/play starts`);

  // ---- a reload: Resume
  await page.goto(`${base}/show/easy-call`, { waitUntil: 'load' });
  await moving(30_000);
  await page.evaluate(`(() => { const m = ${ACTIVE}; if (m) m.currentTime = 30; })()`);
  await page.waitForTimeout(3000);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2000);
  await shot('12-reload');
  const resumeCard = await page.locator('.ov-card .k-btn, .lobby-actions .k-btn').count();
  say(resumeCard > 0, `${tag}: a reload offers Resume`);

  say(!errs.length, `${tag}: no console errors${errs.length ? ': ' + [...new Set(errs)].slice(0, 4).join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
