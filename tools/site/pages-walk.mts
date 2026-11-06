// The pages' own interactions, as a first-time visitor tries them: the phone menu, the language menu, a song page's footnote,
// doubts and guide, The Argument's chips, the songs' filter, What Now's letter. Screens go to <out>; one line per check.
//   npx tsx tools/site/pages-walk.mts [--base https://iabied-musical.vercel.app] [--out out/site-critic/pages]
//     [--views desktop,phone] [--langs en,ja,zh-Hans] [--guide]    (--guide really asks the guide one question)
// Uses Chrome for Testing, never the user's Chrome.
import { mkdirSync } from 'node:fs';
import { launch } from '../../render/browser.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const out = arg('--out', 'out/site-critic/pages');
const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  land: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
} as const;
const views = arg('--views', 'desktop,phone').split(',') as (keyof typeof VIEWS)[];
const langs = arg('--langs', 'en,ja,zh-Hans').split(',');
mkdirSync(out, { recursive: true });
let fails = 0;
const say = (ok: boolean, what: string) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const browser = await launch();
for (const v of views) for (const lang of langs) {
  const tag = `${v}-${lang}`;
  const ctx = await browser.newContext({ ...VIEWS[v], locale: lang === 'en' ? 'en-US' : lang });
  await ctx.addInitScript(`try { localStorage.setItem('iabied.lyricsLang', ${JSON.stringify(lang)}); } catch {}`);
  await ctx.route(/\.(m3u8|m4s|mp4)(\?|$)/, (r) => r.abort());
  const page = await ctx.newPage();
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  const shot = (n: string) => page.screenshot({ path: `${out}/${tag}-${n}.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
  const tap = async (sel: string) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded({ timeout: 6000 }).catch(() => {}); await el.click({ timeout: 8000 }); };
  const fits = async (sel: string) => page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 'missing'; const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 ? 'ok' : Math.round(r.left) + '..' + Math.round(r.right) + ' on ' + innerWidth; })()`);

  // ---- the header's language menu, and the phone menu
  await page.goto(`${base}/songs`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await tap('.k-head .lang-btn').catch(() => say(false, `${tag}: the language button`));
  await page.waitForTimeout(350);
  await shot('01-lang-menu');
  say((await fits('.lang-list')) === 'ok', `${tag}: the language menu fits (${await fits('.lang-list')})`);
  await page.keyboard.press('Escape');
  if (v !== 'desktop') {
    await tap('.k-menu-btn');
    await page.waitForTimeout(800);
    await shot('02-menu');
    const box = await page.evaluate(`(() => { const m = document.querySelector('.k-menu'); return m ? { sh: m.scrollHeight, ch: m.clientHeight, oy: getComputedStyle(m).overflowY, body: getComputedStyle(document.querySelector('.k-menu-body')).overflowY } : null; })()`);
    console.log(`note ${tag}: menu ${JSON.stringify(box)}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    say(await page.locator('.k-menu').count() === 0, `${tag}: Esc closes the menu`);
  }

  // ---- the songs' filter
  const chips = page.locator('.sg-chips button');
  if (await chips.count() > 2) {
    await chips.nth(3).click();
    await page.waitForTimeout(700);
    await shot('03-filter');
    say(/\/songs\//.test(page.url()) || (await page.locator('.k-tile').count()) < 19, `${tag}: a step filters the songs (${await page.locator('.k-tile').count()} tiles, ${page.url().split('/').slice(3).join('/')})`);
  }

  // ---- The Argument: a doubt's chip opens its answer
  await page.goto(`${base}/argument`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await tap('.ag-chip');
  await page.waitForTimeout(1600);
  await shot('04-argument-answer');
  say(await page.locator('.ag-dont, .ag-card').count() > 0, `${tag}: a doubt opens its answer (${page.url().split('/').slice(3).join('/')})`);

  // ---- a song page: a footnote, the doubts, the guide's sheet
  await page.goto(`${base}/song/ice-cream`, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  await shot('05-song-top');
  const amber = page.locator('.lb .lb-fn').first();
  if (await amber.count()) {
    await amber.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(500);
    await shot('06-libretto');
    await amber.click({ timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(600);
    await shot('07-footnote');
    say(await page.locator('.lb-card').count() > 0, `${tag}: an amber word opens its note`);
    say((await fits('.lb-card')) === 'ok', `${tag}: the note fits (${await fits('.lb-card')})`);
  } else say(false, `${tag}: the libretto has amber words`);
  await page.keyboard.press('Escape');
  await page.locator('#sp-doubts').scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(700);
  await shot('08-doubts');
  const guideBtn = page.locator('.db-own button[type=submit]');
  if (await page.locator('.db-own textarea, .db-own input').count()) {
    await page.locator('.db-own textarea, .db-own input').first().fill(lang === 'en' ? 'I think regulators would stop it in time.' : lang === 'ja' ? '規制当局が間に合うように止めると思う。' : '我觉得监管部门会及时阻止。');
    if (process.argv.includes('--guide')) {
      await guideBtn.click({ timeout: 6000 }).catch(() => {});
      await page.waitForFunction(`(document.querySelector('.sp-sheet')?.textContent || '').length > 240`, undefined, { timeout: 60_000 }).catch(() => {});
      await page.waitForTimeout(9000);
      await shot('09-guide');
      const txt = await page.evaluate(`(document.querySelector('.sp-sheet')?.textContent || '').slice(0, 400)`) as string;
      say(txt.length > 100, `${tag}: the guide answers: "${txt.slice(0, 160)}"`);
    }
  }
  say((await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')) as number <= 1, `${tag}: the song page has no sideways scroll`);

  // ---- What Now: the letter
  await page.goto(`${base}/now/write`, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  await shot('10-now-write');
  await page.goto(`${base}/now/talk`, { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  await shot('11-now-talk');

  // ---- bad addresses
  await page.goto(`${base}/song/no-such-song`, { waitUntil: 'load' }).catch(() => {});
  await page.waitForTimeout(1000);
  say(await page.locator('.sg-ro, .k-tile, h1').count() > 0, `${tag}: an unknown song lands on the songs page`);
  await page.goto(`${base}/no/such/page`, { waitUntil: 'load' }).catch(() => {});
  await page.waitForTimeout(1000);
  say(await page.locator('h1').count() > 0, `${tag}: an unknown address lands on the homepage`);

  const real = errs.filter((e) => !/^404 /.test(e) && !/status of 404/.test(e));
  say(!real.length, `${tag}: no console errors${real.length ? ': ' + [...new Set(real)].slice(0, 4).join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
