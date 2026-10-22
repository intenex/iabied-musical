/** Manual, isolated local QA for both musical-first entrances. No hosted job or API writes. */
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/');
if (!['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) throw new Error('Use a local QA server.');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/thirtieth-home-build/clarity');
await mkdir(output, { recursive: true });
const sourceFiles = [
  'src/observatory/ObservatoryHome.tsx', 'src/observatory/observatory-home.css',
  'src/observatory/LuminousField.tsx', 'src/observatory/luminous-field.css',
  'src/site/MainLanding.tsx', 'src/site/main-landing.css',
  'tools/observatory/home-clarity-browser-test.ts',
];
const sourceHashes = Object.fromEntries(await Promise.all(sourceFiles.map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const checks: string[] = [], failures: string[] = [], errors: string[] = [];
const measurements: unknown[] = [];
const check = (ok: boolean, message: string) => { checks.push(message); if (!ok) failures.push(message); };
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  for (const entrance of ['main', 'explore'] as const) {
    for (const [width, height] of [[1440, 1000], [1280, 720], [390, 844], [320, 844]]) {
      for (const reducedMotion of ['no-preference', 'reduce'] as const) {
        const label = `${entrance}/${width}x${height}/${reducedMotion}`;
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion });
        await page.route('**/*', route => {
          const request = route.request(), url = new URL(request.url());
          return url.origin !== base.origin || request.method() !== 'GET' || url.pathname.startsWith('/api/') ? route.abort() : route.continue();
        });
        page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
        const url = new URL(entrance === 'main' ? '/#/' : '/explore/#/', base);
        await page.goto(url.href, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const watch = page.getByRole('link', { name: 'Watch the musical', exact: true });
        check(await watch.count() === 1, `${label}: exactly one Watch action`);
        check(['#/show', '/#/show'].includes(await watch.getAttribute('href') ?? ''), `${label}: Watch opens the musical`);
        const watchBounds = await watch.boundingBox();
        check(!!watchBounds && watchBounds.y > 0 && watchBounds.y + watchBounds.height < height - 12, `${label}: Watch fully in first viewport`);
        check(await page.locator(entrance === 'main' ? '.ml-intro' : '.oh-hero-lede').innerText() === 'Nineteen songs about powerful AI, human hopes, and the future we’re building.', `${label}: first description introduces the musical`);
        const scene = page.locator('.future-scene');
        const planner = scene.locator('.future-story-details');
        const experiment = page.locator(entrance === 'main' ? '.ml-first-play' : '.oh-experiment-disclosure');
        check(await scene.getAttribute('data-presentation') === 'story', `${label}: hero starts as an illustration`);
        check(await planner.getAttribute('open') === null, `${label}: planner controls are initially put away`);
        check(await experiment.getAttribute('open') === null, `${label}: first experiment is initially put away`);
        check(await page.getByRole('checkbox', { name: 'Keep our park.', exact: true }).count() === 0, `${label}: collapsed planner does not add a first-view checkbox`);
        check(await scene.locator('svg').evaluate((element: SVGSVGElement) => element.viewBox.baseVal.width === 640 && element.viewBox.baseVal.height === 460 && element.getBoundingClientRect().width > 270), `${label}: hero retains a full vector drawing`);
        if (reducedMotion === 'reduce') {
          const screenshot = await page.screenshot({ path: `${output}/${entrance}-${width}-firstfold.png` });
          check(screenshot.readUInt32BE(16) === width * 2 && screenshot.readUInt32BE(20) === height * 2, `${label}: first-view evidence uses full 2x resolution`);
          if (width === 1440 && entrance === 'explore') await page.screenshot({ path: `${output}/${entrance}-1440-full.png`, fullPage: true });
        }
        await scene.scrollIntoViewIfNeeded();
        const traveler = scene.locator('.future-journey-traveler');
        if (reducedMotion === 'reduce') {
          check(await scene.getAttribute('data-motion') === 'paused', `${label}: reduced motion pauses city`);
          check(await scene.evaluate(element => element.getAnimations({ subtree: true }).length === 0), `${label}: reduced motion creates no city animation timelines`);
          check(await scene.getByRole('button', { name: 'City animation off: reduced motion' }).isDisabled(), `${label}: motion control explains system preference`);
        } else {
          await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'running');
          const state = () => traveler.evaluate(element => ({ offset: getComputedStyle(element).offsetDistance, time: Number(element.getAnimations()[0]?.currentTime), iteration: element.getAnimations()[0]?.effect?.getComputedTiming().currentIteration }));
          const before = await state();
          // These two 2x desktop specimens explicitly cover the former short-lived hero.
          await page.waitForTimeout(width === 1440 ? 12_137 : 137);
          const after = await state();
          check(after.time > before.time && after.offset !== before.offset && (width !== 1440 || Number(after.iteration) > 2), `${label}: actual path keeps moving${width === 1440 ? ' after twelve seconds' : ''}`);
          await scene.getByRole('button', { name: 'Pause city illustration', exact: true }).press('Enter');
          await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'paused');
          // CSS pause is committed on the animation timeline, after React exposes data-motion.
          await traveler.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.ready)); });
          check(await traveler.evaluate(element => element.getAnimations().every(animation => animation.playState === 'paused' && !animation.pending)), `${label}: CSS animation commits its paused state`);
          const paused = await state();
          await page.waitForTimeout(137);
          check((await state()).time === paused.time, `${label}: explicit pause stops the animation clock`);
          await scene.getByRole('button', { name: 'Play city illustration', exact: true }).press('Enter');
          await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'running');
          await page.waitForTimeout(100);
          check((await state()).time > paused.time, `${label}: explicit play resumes from the paused time`);
          // Expand an existing activity so even a tall desktop can leave the compact hero.
          if (entrance === 'main') await experiment.locator(':scope > summary').press('Enter');
          await page.locator(entrance === 'main' ? '.ml-footer' : '.oh-bottom').scrollIntoViewIfNeeded();
          await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'paused');
          await traveler.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.ready)); });
          const offscreen = await state();
          await page.waitForTimeout(137);
          check((await state()).time === offscreen.time, `${label}: offscreen illustration stops its animation clock`);
          await scene.scrollIntoViewIfNeeded();
          await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-motion') === 'running');
        }
        await planner.locator(':scope > summary').press('Enter');
        const park = page.getByRole('checkbox', { name: 'Keep our park.', exact: true });
        await park.focus(); await page.keyboard.press('Space');
        await page.waitForFunction(() => document.querySelector('.future-scene')?.getAttribute('data-plan') === 'edge');
        await page.waitForTimeout(reducedMotion === 'reduce' ? 30 : 850);
        check(await park.isChecked() && await park.evaluate(element => element === document.activeElement), `${label}: optional planner responds to keyboard without losing focus`);
        check((await scene.locator('.future-outcomes').innerText()).includes('Kept') && (await scene.locator('.future-outcomes').innerText()).includes('Longer'), `${label}: consequences agree with the revised scene`);
        check((await scene.locator('.future-illustration-note').innerText()).includes('nearest allowed site') && (await scene.locator('.future-illustration-note').innerText()).includes('Real AI may not follow our revisions'), `${label}: optional activity retains its authored-rule boundary`);
        if (width === 320 && reducedMotion === 'reduce') await scene.screenshot({ path: `${output}/${entrance}-320-request-open.png` });
        await planner.locator(':scope > summary').press('Enter');
        check(await planner.getAttribute('open') === null, `${label}: planner folds away again`);
        if (entrance === 'explore') {
          await page.getByRole('button', { name: 'Or explore the ideas below', exact: true }).press('Enter');
          await page.waitForFunction(() => document.querySelector('.oh-experiment-disclosure')?.hasAttribute('open') && document.activeElement?.id === 'oh-first-experiment');
          check(await page.getByRole('button', { name: 'Swap the places', exact: true }).isVisible(), `${label}: quiet exploration link opens and focuses a working experiment`);
          await experiment.locator(':scope > summary').press('Enter');
          await page.getByRole('button', { name: '04 Challenge', exact: true }).press('Enter');
          check(await page.getByRole('button', { name: 'Run this case', exact: false }).isVisible(), `${label}: question selection retains a working preview`);
          check(await page.locator('.oh-related-disclosure').getAttribute('open') === null, `${label}: related links wait for a request`);
          await page.locator('.oh-related-disclosure > summary').press('Enter');
          check(await page.locator('.oh-related a').count() === 2, `${label}: related paths remain reachable`);
          await page.locator('.oh-source-disclosure > summary').press('Enter');
          check(await page.getByRole('link', { name: 'Explore the research', exact: false }).getAttribute('href') === '#/research', `${label}: research and real-incident shortcut remains reachable`);
        } else {
          if (await experiment.getAttribute('open') === null) await experiment.locator(':scope > summary').press('Enter');
          check(await page.getByRole('button', { name: 'Swap the places', exact: true }).isVisible(), `${label}: first experiment remains available`);
          await page.locator('.ml-invitation > summary').press('Enter');
          check(await page.getByRole('link', { name: 'What has happened beyond the examples? Research & real incidents', exact: false }).getAttribute('href') === '/explore/#/research', `${label}: research and real-incident shortcut remains reachable`);
        }
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ml-landing,.oh-home')].every(element => element.scrollWidth <= element.clientWidth + 1)), `${label}: no horizontal overflow`);
        check(await page.evaluate(() => localStorage.length === 0), `${label}: no notes or learning credit persisted`);
        measurements.push({ label, watchBounds, dpr: await page.evaluate(() => devicePixelRatio) });
        await page.close();
      }
    }
  }
} catch (error) { failures.push(error instanceof Error ? error.stack ?? error.message : String(error)); }
finally {
  await browser.close();
  await writeFile(`${output}/receipt.json`, `${JSON.stringify({ at: new Date().toISOString(), base: base.href, sourceHashes, checks: checks.length, failures, errors, measurements, scope: 'Isolated local Chromium at device scale 2. Physical-device rendering and human learning outcomes unverified. No external requests or writes allowed.' }, null, 2)}\n`);
}
console.log(JSON.stringify({ checks: checks.length, failures, errors, output }, null, 2));
if (failures.length || errors.length) process.exitCode = 1;
