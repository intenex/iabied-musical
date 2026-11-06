// Walks the site like a first-time visitor and lists what a viewer would notice: sideways overflow, clipped or overlapping
// text, bad CJK line breaks, untranslated strings, tap targets too small, broken images, console errors, failed requests,
// layout shift and largest contentful paint, per page, per viewport, per language. Screens go to <out>/shots.
//   npx tsx tools/site/site-walk.mts [--base https://iabied-musical.vercel.app] [--out out/site-critic/walk]
//     [--pages /,/songs] [--views desktop,4k,phone,land] [--langs en,ja,zh-Hans] [--screens 6] [--media] [--no-shots]
// Films' streams are refused unless --media is given (a layout pass doesn't wait on video). Uses Chrome for Testing.
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { launch } from '../../render/browser.ts';
import { SONGS } from '../../src/content/catalog.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k: string) => process.argv.includes(k);
const base = arg('--base', 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const out = arg('--out', 'out/site-critic/walk');
const screens = Number(arg('--screens', '6'));
const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  fhd: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  qhd: { viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 },
  '4k': { viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  land: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
} as const;
const views = arg('--views', 'desktop,4k,phone,land').split(',') as (keyof typeof VIEWS)[];
const langs = arg('--langs', 'en,ja,zh-Hans').split(',');
const pages = arg('--pages', ['/', '/songs', '/argument', '/map', '/now', '/credits', ...SONGS.map((s) => `/song/${s.id}`)].join(',')).split(',');
const slug = (p: string) => p.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home';
mkdirSync(`${out}/shots`, { recursive: true });
const jsonl = `${out}/report.jsonl`;

// plain JS in a string: tsx wraps named functions in a helper (__name) the page doesn't have
const PROBE = `(() => {
  const problems = [];
  const W = document.documentElement.clientWidth, H = innerHeight;
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const shown = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.02) return false; } return true; };
  const skip = (el) => el.closest('[aria-hidden=true], .k-sr, .sr-only, .visually-hidden, script, style, noscript, details:not([open]) > :not(summary)');
  const txt = (el) => el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60);
  if (document.documentElement.scrollWidth > W + 1) {
    const wide = [...document.querySelectorAll('body *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > W + 1 && shown(el) && !skip(el); });
    const top = wide.filter((el) => !wide.some((o) => o !== el && o.contains(el))).slice(0, 4);
    problems.push('overflow: page ' + document.documentElement.scrollWidth + ' on ' + W + ': ' + top.map((el) => desc(el) + ' right ' + Math.round(el.getBoundingClientRect().right)).join(', '));
  }
  const textEls = [];
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (skip(el) || !shown(el) || el.clientWidth === 1) continue;
    textEls.push(el);
    const cs = getComputedStyle(el);
    if (cs.textOverflow !== 'ellipsis') {
      const cx = /hidden|clip/.test(cs.overflowX), cy = /hidden|clip/.test(cs.overflowY);
      if ((cx && el.scrollWidth > el.clientWidth + 2) || (cy && el.scrollHeight > el.clientHeight + 2 && cs.webkitLineClamp === 'none'))
        problems.push('clipped: ' + desc(el) + ' "' + txt(el) + '" (' + el.scrollWidth + 'x' + el.scrollHeight + ' in ' + el.clientWidth + 'x' + el.clientHeight + ')');
    }
    // text past the screen's sides (a parent may hide it, so the page doesn't overflow)
    const r = document.createRange(); r.selectNodeContents(el);
    const b = el.querySelector('.k-sr') ? el.getBoundingClientRect() : r.getBoundingClientRect();
    if (b.width > 0 && (b.right > W + 1 || b.left < -1) && !el.closest('[data-scroller], .marquee')) {
      let scroller = false;
      for (let e = el.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e); if (/auto|scroll/.test(c.overflowX) && e.scrollWidth > e.clientWidth) { scroller = true; break; } }
      if (!scroller) problems.push('offscreen text: ' + desc(el) + ' "' + txt(el) + '" (' + Math.round(b.left) + '..' + Math.round(b.right) + ' on ' + W + ')');
    }
  }
  // text drawn over other text (first ~700 boxes of the page, rects from the words themselves)
  const boxes = [];
  const floats = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e).position; if (c === 'fixed' || c === 'sticky') return true; } return false; };
  for (const el of textEls.slice(0, 700)) {
    if (floats(el)) continue;
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) if (q.width > 2 && q.height > 2) boxes.push({ el, l: q.left, t: q.top, r: q.right, b: q.bottom });
    }
  }
  const seenO = new Set();
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < boxes.length; j++) {
      const c = boxes[j];
      if (a.el === c.el || a.el.contains(c.el) || c.el.contains(a.el)) continue;
      const w = Math.min(a.r, c.r) - Math.max(a.l, c.l), h = Math.min(a.b, c.b) - Math.max(a.t, c.t);
      if (w <= 3 || h <= 0) continue;
      const area = w * h, sm = Math.min((a.r - a.l) * (a.b - a.t), (c.r - c.l) * (c.b - c.t));
      if (area / sm < 0.35) continue;
      const k = desc(a.el) + '|' + desc(c.el);
      if (seenO.has(k)) continue;
      seenO.add(k);
      problems.push('overlap: ' + desc(a.el) + ' "' + txt(a.el) + '" x ' + desc(c.el) + ' "' + txt(c.el) + '" at ' + Math.round(a.l) + ',' + Math.round(a.t + scrollY));
    }
  }
  // tap targets
  const small = [];
  for (const el of document.querySelectorAll('a[href], button, [role=button], [role=radio], [role=slider], summary, input, select, textarea, [tabindex="0"]')) {
    if (skip(el) || !shown(el) || el.disabled) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const inline = getComputedStyle(el).display === 'inline' && el.closest('p, li, blockquote, dd, figcaption');
    if (inline) continue;
    if (r.width < 24 || r.height < 24) small.push(desc(el) + ' "' + (txt(el) || el.getAttribute('aria-label') || '') + '" ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  // nameless controls
  const nameless = [];
  for (const el of document.querySelectorAll('button, a[href], [role=button]')) {
    if (skip(el) || !shown(el)) continue;
    if (!(el.textContent.trim() || el.getAttribute('aria-label') || el.getAttribute('title') || el.querySelector('img[alt]:not([alt=""])'))) nameless.push(desc(el));
  }
  // images
  const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc.slice(0, 120));
  const noalt = [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.currentSrc.slice(0, 80));
  // CJK breaks
  const lang = document.documentElement.lang || '';
  const cjk = /[\\u3040-\\u30ff\\u3400-\\u9fff]/;
  const noStart = /^[、。，．！？：；）」』】》〉〕・ー々ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ…,.!?:;)\\]]/;
  const noEnd = /[（「『【《〈〔(\\[]$/;
  const breaks = [];
  for (const blk of document.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,dd,dt,figcaption,button,a,summary,td,th,[class*=title],[class*=head],[class*=lede]')) {
    if (skip(blk) || !shown(blk) || !cjk.test(blk.textContent)) continue;
    const t = blk.textContent.trim();
    if (t.length < 2 || t.length > 400) continue;
    // characters' tops, walking the text nodes
    const lines = [];
    const walker = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT);
    let last = null;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const s = n.textContent;
      for (let i = 0; i < s.length; i++) {
        if (/\\s/.test(s[i])) continue;
        const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
        const q = rg.getClientRects()[0];
        if (!q || q.width === 0) continue;
        const mid = (q.top + q.bottom) / 2;
        if (last === null || Math.abs(mid - last.mid) > q.height * 0.6 && q.left <= last.left + 2) { last = { mid, left: q.left, s: s[i] }; lines.push(last); }
        else { last.s += s[i]; last.left = q.left; }
      }
    }
    if (lines.length < 2) continue;
    for (let i = 0; i < lines.length; i++) {
      if (i > 0 && noStart.test(lines[i].s)) breaks.push('starts with closer: ' + desc(blk) + ' "' + lines[i - 1].s.slice(-6) + ' / ' + lines[i].s.slice(0, 6) + '"');
      if (i < lines.length - 1 && noEnd.test(lines[i].s)) breaks.push('ends with opener: ' + desc(blk) + ' "' + lines[i].s.slice(-6) + ' / ' + lines[i + 1].s.slice(0, 6) + '"');
    }
    const lastLine = lines[lines.length - 1].s.replace(/[。、．，！？）」』]/g, '');
    if (cjk.test(lastLine) && lastLine.length <= 1) breaks.push('orphan: ' + desc(blk) + ' "' + lines[lines.length - 2].s.slice(-8) + ' / ' + lines[lines.length - 1].s + '"');
  }
  // what's still in English on a page in another language
  const latin = [];
  if (lang && !lang.startsWith('en')) {
    for (const el of textEls) {
      if (el.closest('.lb')) continue; // (the libretto keeps the English under each translated line)
      for (const n of el.childNodes) {
        if (n.nodeType !== 3) continue;
        const t = n.textContent.trim().replace(/\\s+/g, ' ');
        if (!t || cjk.test(t)) continue;
        if (/[A-Za-z]{2,}[^A-Za-z]+[A-Za-z]{2,}/.test(t) || /^[A-Za-z]{4,}$/.test(t)) latin.push(desc(el) + ': ' + t.slice(0, 70));
      }
    }
  }
  const attrLatin = [];
  if (lang && !lang.startsWith('en')) {
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],img[alt]')) {
      for (const a of ['aria-label','title','placeholder','alt']) {
        const t = el.getAttribute(a); if (!t || cjk.test(t)) continue;
        if (/[A-Za-z]{2,}[^A-Za-z]+[A-Za-z]{2,}/.test(t) || /^[A-Za-z]{4,}$/.test(t)) attrLatin.push(desc(el) + ' @' + a + ': ' + t.slice(0, 70));
      }
    }
  }
  const links = [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href))];
  const res = performance.getEntriesByType('resource');
  const js = res.filter((r) => r.initiatorType === 'script' || /\\.js(\\?|$)/.test(r.name));
  return {
    title: document.title, lang, height: document.documentElement.scrollHeight,
    desc: document.querySelector('meta[name=description]')?.content?.slice(0, 120) ?? null,
    problems: problems.slice(0, 40), small: small.slice(0, 30), nameless: nameless.slice(0, 20), broken, noalt: noalt.slice(0, 10),
    breaks: [...new Set(breaks)].slice(0, 30), latin: [...new Set(latin)].slice(0, 60), attrLatin: [...new Set(attrLatin)].slice(0, 30),
    links,
    jsKB: Math.round(js.reduce((a, r) => a + (r.transferSize || 0), 0) / 1024), jsN: js.length,
    allKB: Math.round(res.reduce((a, r) => a + (r.transferSize || 0), 0) / 1024),
    lcp: window.__lcp ?? null, lcpEl: window.__lcpEl ?? null, cls: window.__cls ?? null, shifts: window.__shifts ?? [],
    fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0),
    bodyText: document.body.innerText.length,
  };
})()`;

const INIT = `(() => {
  window.__cls = 0; window.__shifts = [];
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = Math.round(e.startTime); const el = e.element; window.__lcpEl = el ? el.tagName.toLowerCase() + '.' + (el.className && el.className.toString().split(' ')[0]) + ' ' + (e.url || '').slice(-50) : e.url; } }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (e.hadRecentInput) continue; window.__cls += e.value; if (e.value > 0.01) { const src = (e.sources || []).slice(0, 2).map((s) => s.node ? (s.node.nodeName + '.' + (s.node.className || '').toString().split(' ')[0]) : '?').join(','); window.__shifts.push(Math.round(e.startTime) + 'ms ' + e.value.toFixed(3) + ' ' + src); } } }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
})()`;

const browser = await launch();
for (const v of views) {
  for (const lang of langs) {
    const ctx = await browser.newContext({ ...VIEWS[v], locale: lang === 'en' ? 'en-US' : lang, reducedMotion: 'no-preference' });
    await ctx.addInitScript(`try { localStorage.setItem('iabied.lyricsLang', ${JSON.stringify(lang)}); } catch {}`);
    await ctx.addInitScript(INIT);
    if (!has('--media')) await ctx.route(/\.(m3u8|m4s|mp4)(\?|$)/, (r) => r.abort());
    for (const p of pages) {
      const page = await ctx.newPage();
      const errs: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error' && !(!has('--media') && /ERR_FAILED/.test(m.text()))) errs.push(`console: ${m.text().slice(0, 220)}`); });
      page.on('pageerror', (e) => errs.push(`pageerror: ${e.message.slice(0, 220)}`));
      page.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url().slice(0, 160)}`); });
      page.on('requestfailed', (r) => { if (!/aborted|ERR_ABORTED|ERR_FAILED/i.test(r.failure()?.errorText ?? '')) errs.push(`failed ${r.url().slice(0, 160)} ${r.failure()?.errorText}`); });
      const t0 = Date.now();
      await page.goto(base + p, { waitUntil: 'load', timeout: 90_000 }).catch((e) => errs.push(`goto: ${(e as Error).message.split('\n')[0]}`));
      const loadS = (Date.now() - t0) / 1000;
      await page.waitForTimeout(3000);
      const first = await page.evaluate(PROBE).catch((e) => ({ error: String(e) })) as Record<string, unknown>;
      const vh = VIEWS[v].viewport.height;
      const height = (first.height as number) || vh;
      let n = 0;
      // scroll down the page, re-probing at each stop (reveal animations, lazy sections)
      const after: Record<string, unknown>[] = [];
      for (let y = 0; y < height && n < screens; y += Math.round(vh * 0.92), n++) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y);
        await page.waitForTimeout(n === 0 ? 300 : 900);
        if (!has('--no-shots')) await page.screenshot({ path: `${out}/shots/${v}-${lang}-${slug(p)}-${String(n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 62, scale: 'css' }).catch(() => {});
        if (n % 2 === 1) after.push(await page.evaluate(PROBE).catch(() => ({})) as Record<string, unknown>);
      }
      // the last screen, if the walk stopped short
      for (const a of after) for (const k of ['problems', 'small', 'nameless', 'broken', 'breaks', 'latin', 'attrLatin'] as const) {
        const set = new Set([...(first[k] as string[] ?? []), ...(a[k] as string[] ?? [])]);
        first[k] = [...set];
      }
      const rec = { view: v, lang, page: p, loadS: +loadS.toFixed(1), errs: [...new Set(errs)], ...first, final: await page.evaluate(() => ({ lcp: (window as unknown as { __lcp?: number }).__lcp, cls: (window as unknown as { __cls?: number }).__cls })).catch(() => null) };
      appendFileSync(jsonl, JSON.stringify(rec) + '\n');
      const r = rec as unknown as { problems?: string[]; breaks?: string[]; latin?: string[]; small?: string[]; lcp?: number; cls?: number };
      console.log(`${v} ${lang} ${p}: ${loadS.toFixed(1)}s lcp ${r.lcp} cls ${(r.cls ?? 0).toFixed?.(3)} p${r.problems?.length ?? 0} b${r.breaks?.length ?? 0} l${r.latin?.length ?? 0} s${r.small?.length ?? 0} e${errs.length}`);
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${out}/done.txt`, new Date().toISOString() + '\n');
console.log('done');
