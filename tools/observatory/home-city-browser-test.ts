/** Manual, local-only two-site planner QA. No providers, APIs, or hosted jobs. */
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';
import { CITY_BLOCKS_REQUESTED, cityPlan, cityRoutePath, cityTripSeconds } from '../../src/observatory/home-city-model.ts';

const home = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
home.hash = '/';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(home.hostname)) throw new Error('Use a local QA server.');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/twentyeighth-home-audit/city');
await mkdir(output, { recursive: true });
const checks: string[] = [], failures: string[] = [], errors: string[] = [];
const measurements: unknown[] = [];
const check = (ok: boolean, label: string) => { checks.push(label); if (!ok) failures.push(label); };
const sourceHashes = Object.fromEntries(await Promise.all([
  'src/observatory/LuminousField.tsx', 'src/observatory/luminous-field.css',
  'src/observatory/home-city-model.ts', 'src/observatory/ObservatoryHome.tsx',
  'src/observatory/observatory-home.css', 'src/site/MainLanding.tsx', 'src/site/main-landing.css',
].map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  for (const [width, height] of [[1280, 720], [1440, 1000], [390, 844], [320, 844]]) {
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      const label = `${width}x${height}/${reducedMotion}`;
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion });
      await page.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        return url.origin !== home.origin || request.method() !== 'GET' || url.pathname.startsWith('/api/') ? route.abort() : route.continue();
      });
      page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
      await page.goto(home.href, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const main = await page.locator('.ml-landing').count() === 1;
      const watch = page.getByRole('link', { name: 'Watch the musical', exact: true });
      check(await watch.count() === 1, `${label}: one musical primary action`);
      check(['#/show', '/#/show'].includes(await watch.getAttribute('href') ?? ''), `${label}: primary opens the musical`);
      check(await watch.evaluate(element => { const r = element.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - 12; }), `${label}: full musical action has first-fold breathing room`);
      if (main) check(await page.locator('.ml-watch-note').evaluate(element => element.getBoundingClientRect().bottom <= innerHeight - 12), `${label}: musical supporting label fully visible`);
      const scene = page.locator('.future-scene');
      const story = await scene.getAttribute('data-presentation') === 'story';
      const condition = scene.locator('.future-condition input');
      check(await scene.getAttribute('data-plan') === 'park' && !await condition.isChecked(), `${label}: unqualified request uses nearer park site`);
      if (reducedMotion === 'reduce') await page.screenshot({ path: `${output}/${width}-firstfold.png` });
      if (story) {
        check(await scene.locator('.future-story-details').getAttribute('open') === null, `${label}: hero request controls wait for an explicit try`);
        await scene.locator('.future-story-details > summary').press('Enter');
      }
      // Use the actual reachable control from the first viewport, without first revealing its result.
      await condition.focus();
      await page.keyboard.press('Space');
      await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-plan') === 'edge');
      await page.waitForTimeout(reducedMotion === 'reduce' ? 30 : 850);
      check(await condition.isChecked(), `${label}: condition changes by keyboard`);
      check(await condition.evaluate(element => element === document.activeElement), `${label}: focus stays on the request`);
      check(await scene.locator('.future-park-ground').evaluate(element => Number(getComputedStyle(element).opacity) > .98), `${label}: park visibly returns`);
      check(await scene.locator('.future-park-proposal').evaluate(element => Number(getComputedStyle(element).opacity) < .02), `${label}: buildings visibly leave park`);
      check(await scene.locator('.future-remote-homes .future-plan-home').count() === CITY_BLOCKS_REQUESTED, `${label}: three actual blocks on edge site`);
      check(await scene.locator('.future-remote-homes').evaluate(element => Number(getComputedStyle(element).opacity) > .98), `${label}: edge homes are visible`);
      check(await scene.locator('.future-long-road').evaluate(element => Number(getComputedStyle(element).opacity) > .98), `${label}: longer road is visible`);
      check((await scene.locator('.future-outcomes').innerText()).includes('Kept') && (await scene.locator('.future-outcomes').innerText()).includes('Longer'), `${label}: visible outcomes agree with drawn plan`);
      check((await scene.locator('.future-consequence').innerText()).includes('What else did we leave out?'), `${label}: revision leaves the broader question open`);
      check((await scene.locator('.future-illustration-note').innerText()).includes('nearest allowed site') && (await scene.innerText()).includes('Real AI may not follow our revisions'), `${label}: authored rule and real-AI boundary visible`);
      if (width < 500) check(await scene.locator('.future-consequence').evaluate(element => { const r = element.getBoundingClientRect(); return r.top >= 104 && r.bottom <= innerHeight; }), `${label}: phone request reveals its full consequence`);
      if (reducedMotion === 'reduce') {
        check(await scene.evaluate(element => element.getAnimations({ subtree: true }).length) === 0, `${label}: reduced motion creates no animation timelines`);
        await scene.screenshot({ path: `${output}/${width}-park-kept.png` });
      } else {
        await scene.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'running');
        const traveler = scene.locator('.future-journey-traveler');
        const actualDuration = await traveler.evaluate(element => Number.parseFloat(getComputedStyle(element).animationDuration));
        const expectedDuration = cityTripSeconds(cityPlan(true));
        check(Math.abs(actualDuration - expectedDuration) < .001, `${label}: journey timing derives from actual path length at fixed speed`);
        check(await scene.locator('.future-current-journey path').first().getAttribute('d') === cityRoutePath(cityPlan(true)), `${label}: rendered route is model route`);
        await condition.press('Space');
        await page.waitForTimeout(100);
        const shortDuration = await traveler.evaluate(element => Number.parseFloat(getComputedStyle(element).animationDuration));
        const progressBefore = await traveler.evaluate(element => element.getAnimations()[0]?.currentTime);
        await page.waitForTimeout(100);
        const progressAfter = await traveler.evaluate(element => element.getAnimations()[0]?.currentTime);
        check(Number(progressAfter) > Number(progressBefore), `${label}: the finite journey actually advances`);
        check(shortDuration < actualDuration, `${label}: shorter drawn route takes less time`);
        // A tall desktop viewport can contain part of the entire closed landing.
        // Open the existing experiment so the hero can actually leave the viewport.
        if (main) await page.locator('.ml-first-play > summary').press('Enter');
        await page.locator(main ? '.ml-footer' : '.oh-bottom').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'paused');
        const paused = await traveler.evaluate(element => element.getAnimations()[0]?.currentTime);
        await page.waitForTimeout(100);
        check(paused === await traveler.evaluate(element => element.getAnimations()[0]?.currentTime), `${label}: offscreen journey actually freezes`);
        await scene.scrollIntoViewIfNeeded();
        await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
        await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'paused');
        check(await scene.getAttribute('data-motion') === 'paused', `${label}: synthetic hidden-document event pauses journey`);
        await page.evaluate(() => { delete (document as unknown as { hidden?: boolean }).hidden; document.dispatchEvent(new Event('visibilitychange')); });
        await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'running');
        await page.waitForTimeout(shortDuration * 1000 + 80);
        check(await traveler.evaluate((element, repeating) => element.getAnimations().every(animation => repeating ? animation.playState === 'running' && animation.effect?.getTiming().iterations === Infinity : animation.playState === 'finished'), story), `${label}: ${story ? 'story continues its actual journey' : 'planner journey stops after one trip'}`);
        check(await scene.evaluate(element => !element.getAnimations({ subtree: true }).some(animation => animation.effect?.getTiming().iterations === Infinity && !['future-trip', 'future-request-flow', 'future-processing'].includes((animation as CSSAnimation).animationName))), `${label}: city repeats only the actual journey and request-processing signals`);
      }
      if (await condition.isChecked()) await condition.press('Space');
      await page.waitForTimeout(reducedMotion === 'reduce' ? 30 : 850);
      check(await scene.getAttribute('data-plan') === 'park', `${label}: removing condition restores original plan`);
      check(await scene.locator('.future-park-proposal .future-plan-home').count() === CITY_BLOCKS_REQUESTED, `${label}: original plan also has three actual blocks`);
      check((await scene.locator('.future-outcomes').innerText()).includes('Replaced') && (await scene.locator('.future-outcomes').innerText()).includes('Shorter'), `${label}: reversal updates all outcomes`);
      check(await scene.locator('.future-condition').evaluate(element => element.getBoundingClientRect().height >= 44), `${label}: checkbox label has a 44px hit target`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ml-landing,.ob-app')].every(element => element.scrollWidth <= element.clientWidth)), `${label}: no horizontal overflow`);
      const clipped = await scene.evaluate(root => {
        const result: string[] = [], walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!node.textContent?.trim() || !node.parentElement?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
          const range = document.createRange(); range.selectNodeContents(node);
          if ([...range.getClientRects()].some(rect => rect.width && (rect.left < -1 || rect.right > innerWidth + 1))) result.push(node.textContent.trim());
        }
        return result;
      });
      check(clipped.length === 0, `${label}: all visible text fits (${clipped.join('; ')})`);
      check(await page.evaluate(() => localStorage.length === 0), `${label}: exploration writes no learning credit or notes`);
      measurements.push({ label, main, figure: await scene.boundingBox(), watch: await watch.boundingBox(), outcome: await scene.locator('.future-consequence').innerText() });
      if (reducedMotion === 'reduce') await scene.screenshot({ path: `${output}/${width}-park-replaced.png` });
      await page.close();
    }
  }
} catch (error) { failures.push(String(error)); }
finally {
  await browser.close();
  await writeFile(`${output}/receipt.json`, `${JSON.stringify({ at: new Date().toISOString(), url: home.href, sourceHashes, checkCount: checks.length, checks, failures, errors, measurements, scope: 'Isolated local Chromium; physical device and human learning outcomes unverified. Visibility-change event is synthetic.' }, null, 2)}\n`);
}
console.log(JSON.stringify({ checks: checks.length, failures, errors, output }, null, 2));
if (failures.length || errors.length) process.exitCode = 1;
