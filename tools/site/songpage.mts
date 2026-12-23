/** npx tsx tools/site/songpage.mts BASE SONG OUT [ja|zh-Hans] : opens a song page (Chrome for Testing), presses play, and prints what the player loads, how far it got, and every failed request. Writes OUT-1.png (page) and OUT-2.png (9 s in). */
import { launch } from '../../render/browser.ts';
const [base, id, out, lang] = process.argv.slice(2);
const b = await launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage();
const hosts = new Set<string>(); const bad: string[] = [];
p.on('response', (r) => { const u = r.url(); if (/pages\.dev/.test(u)) hosts.add(u.replace(/seg_\d+.*/, 'seg').replace(/\?.*/, '')); if (r.status() >= 400) bad.push(r.status() + ' ' + u); });
p.on('pageerror', (e) => bad.push('error ' + e.message));
await p.goto(`${base}/song/${id}${lang && lang !== 'en' ? `?lang=${lang}` : ''}`, { waitUntil: 'load' }); await p.waitForTimeout(2500);
await p.screenshot({ path: out + '-1.png' });
await p.locator('button', { hasText: /play|watch|再生|播放|観る|观看/i }).first().click({ timeout: 5000 }).catch((e) => bad.push('no play button: ' + e.message.slice(0, 80)));
await p.waitForTimeout(9000); await p.screenshot({ path: out + '-2.png' });
const v = await p.evaluate(() => [...document.querySelectorAll('video')].map((v) => ({ t: v.currentTime, w: v.videoWidth, h: v.videoHeight, paused: v.paused, src: v.currentSrc.slice(0, 80), err: v.error?.message })));
console.log(JSON.stringify({ v, hosts: [...hosts], bad }, null, 1)); await b.close();
