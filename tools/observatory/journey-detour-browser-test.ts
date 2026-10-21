/** Manual local regression: prerequisites return to the lesson that requested them. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const out = process.env.JOURNEY_DETOUR_QA_OUT ?? 'out/observatory-qa/journey-detours';
await mkdir(out, {recursive:true});
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[] = [], errors:string[] = [], writes:string[] = [];
try {
 for (const width of [1440,768,390,320]) {
  const page = await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
  await page.route('**/api/**', route => {if(route.request().method()!=='GET')writes.push(route.request().url());return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});});
  page.on('pageerror',error=>errors.push(error.message));
  for (const [stop,prerequisite,next] of [['attention','text-loop','transformer'],['interventions','dictionary','interp-illusions']]) {
   await page.goto(`${base}#/journey/inside-networks?stop=${stop}`);
   await page.locator('.jy-prerequisite a').click();
   await page.waitForURL(url=>url.hash.startsWith(`#/learn/${prerequisite}?`));
   assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('stop'),stop);
   const resume=page.locator('[data-trail-resume]');
   assert.equal((await resume.getAttribute('href'))?.split('?')[0],`#/learn/${stop}`);
   assert.equal(await page.locator('[data-trail-next]').count(),0);
   await page.reload(); await resume.waitFor();
   await resume.scrollIntoViewIfNeeded();
   await page.screenshot({path:`${out}/${width}-${stop}-detour.png`});
   await resume.focus();await resume.press('Enter');
   await page.waitForURL(url=>url.hash.startsWith(`#/learn/${stop}?`));
   await page.locator('[data-trail-next]').waitFor();
   await page.locator('[data-trail-resume]').waitFor({state:'detached'});
   assert.equal(await page.locator('[data-trail-resume]').count(),0);
   const advance=page.locator('[data-trail-next]');
   assert.equal((await advance.getAttribute('href'))?.split('?')[0],`#/${next==='interp-illusions'?'research':'learn'}/${next}`);
   await advance.click();
   await page.waitForURL(url=>url.hash.split('?')[0].endsWith(`/${next}`));
   await page.goBack();
   await page.waitForURL(url=>url.hash.startsWith(`#/learn/${stop}?`));
   assert.ok(await page.locator('[data-trail-next]').isVisible());
   assert.equal(await page.evaluate(()=>localStorage.length),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   checks.push(`${width}: ${prerequisite} returns to ${stop}, then advances to ${next}; reload/history/keyboard/no progress`);
  }
  await page.goto(`${base}#/learn/attention?journey=inside-networks&stop=attention`);
  await page.locator('#nw-chapter-picker').selectOption('text-loop');
  await page.waitForURL(url=>url.hash.split('?')[0]==='#/learn/text-loop');
  assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('journey'),'inside-networks');
  assert.equal(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('stop'),'attention');
  await page.locator('[data-trail-resume]').click();
  await page.waitForURL(url=>url.hash.startsWith('#/learn/attention?'));
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  checks.push(`${width}: chapter picker retains the owning trail and offers return`);
  await page.goto(`${base}#/research/interp-illusions-reply?journey=inside-networks&stop=interpretability-debate`);
  await page.locator('[data-trail-resume]').waitFor();
  assert.equal((await page.locator('[data-trail-resume]').getAttribute('href'))?.split('?')[0],'#/research/interp-illusions');
  assert.ok(!(await page.locator('.tc-continuation').innerText()).includes('You reached the end'));
  checks.push(`${width}: final-stop research detour returns to original study without claiming trail end`);
  await page.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 await writeFile(`${out}/results.json`,JSON.stringify({base,checks,errors,writes,paidCalls:0},null,2));
 console.log(JSON.stringify({passed:checks.length,errors,writes},null,2));
}finally{await browser.close();}
