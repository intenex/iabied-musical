/** Manual, local-only city-story regression. No providers, APIs, or hosted jobs. */
import { chromium, type Page } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';

const home = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
home.hash = '/';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(home.hostname)) throw new Error('Use a local QA server.');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/twentyfirst-home-independent');
await mkdir(output, { recursive: true });
const failures: string[] = [];
const errors: string[] = [];
const checks: string[] = [];
const measurements: unknown[] = [];
function check(ok: boolean, label: string) { checks.push(label); if (!ok) failures.push(label); }
const sourceHashes = Object.fromEntries(await Promise.all([
  'src/observatory/LuminousField.tsx', 'src/observatory/luminous-field.css',
  'src/observatory/HomeRouteIllustration.tsx', 'src/observatory/home-route-illustration.css',
].map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
async function settled(page: Page) { await page.waitForTimeout(1050); }
async function inspect(page: Page, selector: string) {
  return page.locator(selector).evaluate(root => ({
    stage: root.getAttribute('data-stage'), changed: root.getAttribute('data-changed'), motion: root.getAttribute('data-motion'),
    text: root.textContent?.replace(/\s+/g, ' ').trim(),
    rect: root.getBoundingClientRect().toJSON(),
    animations: root.getAnimations({subtree: true}).map(a => ({state:a.playState, currentTime:a.currentTime, animation: 'animationName' in a ? a.animationName : 'transition'})),
  }));
}
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: {width, height: width > 680 ? 1000 : 844} });
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      return url.origin !== home.origin || request.method() !== 'GET' || url.pathname.startsWith('/api/')
        ? route.abort() : route.continue();
    });
    page.on('pageerror', error => errors.push(`${width}: ${error.message}`));
    await page.goto(home.href, {waitUntil: 'networkidle'});
    await page.evaluate(() => document.fonts.ready);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: no horizontal overflow`);
    const watch = page.getByRole('link', {name: 'Watch the musical', exact: true});
    check(await watch.getAttribute('href') === '/#/show', `${width}: musical primary target`);
    check(await watch.evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), `${width}: primary musical action in first viewport`);
    await page.screenshot({path: `${output}/${width}-firstfold.png`});
    const hero = page.locator('.future-scene');
    await hero.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'running');
    check(await page.getByRole('button', {name:'Ask for more homes', exact:true}).count() === 1, `${width}: clear first action`);
    check((await inspect(page, '.future-scene')).animations.some(a => a.state === 'running'), `${width}: visible city has running animation timelines`);
    if (width === 320) await hero.screenshot({path:`${output}/${width}-city-before.png`});
    const ask = page.getByRole('button', {name:'Ask for more homes', exact:true});
    await ask.focus(); await page.keyboard.press('Enter'); await settled(page);
    check(await hero.getAttribute('data-stage') === 'proposal', `${width}: keyboard request changes city`);
    check(await page.locator('.future-park-proposal').evaluate(el => Number(getComputedStyle(el).opacity) > .98), `${width}: proposed homes visibly cover park`);
    check(await page.locator('.future-park-ground').evaluate(el => Number(getComputedStyle(el).opacity) < .2), `${width}: park visibly recedes`);
    check((await hero.innerText()).includes('proposed buildings cover the park'), `${width}: consequence in plain language`);
    check(await page.getByRole('button', {name:'Add: keep the park', exact:true}).evaluate(el => el === document.activeElement), `${width}: stage changes preserve keyboard focus`);
    if (width !== 390) await hero.screenshot({path:`${output}/${width}-city-proposal.png`});
    await page.keyboard.press('Space'); await settled(page);
    check(await hero.getAttribute('data-stage') === 'revised', `${width}: keyboard revision changes city`);
    check(await page.locator('.future-park-ground').evaluate(el => Number(getComputedStyle(el).opacity) > .98), `${width}: park visibly returns`);
    check(await page.locator('.future-remote-homes').evaluate(el => Number(getComputedStyle(el).opacity) > .98), `${width}: homes move to distant site`);
    check(await page.locator('.future-long-road').evaluate(el => Number(getComputedStyle(el).opacity) > .98), `${width}: longer road visibly remains`);
    check((await hero.innerText()).includes('farther from town') && (await hero.innerText()).includes('What else did we miss?'), `${width}: final tradeoff remains unresolved`);
    check((await hero.innerText()).includes('not a prediction') && (await hero.innerText()).includes('may not follow our revisions'), `${width}: visible illustrative limit`);
    if (width !== 390) await hero.screenshot({path:`${output}/${width}-city-revised.png`});
    const pause = page.getByRole('button', {name:'Pause future illustration', exact:true});
    await pause.focus(); await page.keyboard.press('Space');
    check(await hero.getAttribute('data-motion') === 'paused', `${width}: keyboard pause`);
    const paused = await inspect(page, '.future-scene');
    check(paused.animations.every(a => a.state === 'paused'), `${width}: ambient animation actually pauses`);
    const t1 = paused.animations.map(a=>a.currentTime);
    await page.waitForTimeout(180);
    check(JSON.stringify(t1) === JSON.stringify((await inspect(page, '.future-scene')).animations.map(a=>a.currentTime)), `${width}: paused animation times stay fixed`);
    await page.getByRole('button', {name:'Play future illustration', exact:true}).press('Enter');
    await page.getByRole('button', {name:'Try the example again', exact:true}).press('Enter');
    check(await hero.getAttribute('data-stage') === 'today', `${width}: city reverses to original`);
    await page.getByRole('button', {name:'03 Decide', exact:true}).press('Enter');
    const route = page.locator('.route-decide');
    await route.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'paused');
    check(await hero.getAttribute('data-motion') === 'paused', `${width}: hero pauses offscreen`);
    check((await route.innerText()).includes('builds over the park'), `${width}: Decide repeats the same concrete problem`);
    if (width === 320) await route.screenshot({path:`${output}/${width}-decide-before.png`});
    await route.getByRole('button', {name:'Add: keep the park', exact:false}).press('Enter'); await settled(page);
    check(await route.getAttribute('data-changed') === 'true', `${width}: Decide activates by keyboard`);
    check((await route.innerText()).includes('homes move farther away'), `${width}: Decide names remaining cost`);
    check(await route.locator('.route-wish-remote').evaluate(el => Number(getComputedStyle(el).opacity) > .98), `${width}: Decide changes actual city drawing`);
    const links = await page.locator('#oh-selected-question a').evaluateAll(items => items.map(el=>({text:el.textContent,href:el.getAttribute('href')})));
    check(links.some(link=>link.href?.includes('/wish')), `${width}: Decide opens Wish continuation`);
    if (width === 320) await route.screenshot({path:`${output}/${width}-decide-revised.png`});
    await route.getByRole('button', {name:'Pause route illustration', exact:true}).press('Space');
    check(await route.getAttribute('data-motion') === 'paused', `${width}: route pause`);
    await route.getByRole('button', {name:'Play route illustration', exact:true}).press('Enter');
    await page.locator('.oh-hero').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.route-decide')?.getAttribute('data-motion') === 'paused');
    check(await route.getAttribute('data-motion') === 'paused', `${width}: route pauses offscreen`);
    measurements.push({width, hero:await inspect(page,'.future-scene'), route:await inspect(page,'.route-decide'), links});
    await page.close();
  }
  const reduced = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce'});
  await reduced.route('**/*', route=>new URL(route.request().url()).origin !== home.origin || route.request().method() !== 'GET' || new URL(route.request().url()).pathname.startsWith('/api/') ? route.abort() : route.continue());
  await reduced.goto(home.href,{waitUntil:'networkidle'});
  await reduced.locator('.future-scene').scrollIntoViewIfNeeded();
  check(await reduced.getByRole('button',{name:'Animation off: reduced motion',exact:true}).isDisabled(), 'reduced: hero motion control accurately disabled');
  check(await reduced.locator('.future-scene').getAttribute('data-motion') === 'paused', 'reduced: hero stays paused');
  check((await inspect(reduced,'.future-scene')).animations.length === 0, 'reduced: no hero animation timelines');
  await reduced.getByRole('button',{name:'Ask for more homes',exact:true}).press('Enter');
  check(await reduced.locator('.future-scene').getAttribute('data-stage') === 'proposal', 'reduced: causal request remains usable');
  await reduced.getByRole('button',{name:'Add: keep the park',exact:true}).press('Enter');
  await reduced.locator('.future-scene').screenshot({path:`${output}/390-city-reduced.png`});
  check(await reduced.locator('.future-long-road').evaluate(el=>Number(getComputedStyle(el).opacity)>.98), 'reduced: final tradeoff visible without animation');
  await reduced.getByRole('button',{name:'03 Decide',exact:true}).press('Enter');
  await reduced.locator('.route-decide').scrollIntoViewIfNeeded();
  check(await reduced.getByRole('button',{name:'Route animation off: reduced motion',exact:true}).isDisabled(), 'reduced: route motion control accurately disabled');
  check((await inspect(reduced,'.route-decide')).animations.length === 0, 'reduced: no route animation timelines');
  await reduced.locator('.route-decide').getByRole('button',{name:'Add: keep the park',exact:false}).press('Enter');
  check(await reduced.locator('.route-decide .route-wish-remote').evaluate(el=>Number(getComputedStyle(el).opacity)>.98), 'reduced: route still changes visibly');
  await reduced.close();
} catch (error) { failures.push(String(error)); }
finally {
  await browser.close();
  await writeFile(`${output}/receipt.json`, JSON.stringify({at:new Date().toISOString(),url:home.href,sourceHashes,checks:checks.length,failures,errors,measurements},null,2));
}
console.log(JSON.stringify({checks:checks.length,failures,errors,output},null,2));
if (failures.length || errors.length) process.exitCode=1;
