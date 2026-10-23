/** Manual, local-only regression for the home learning and argument previews. */
import { chromium } from 'playwright-core';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';

const home = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
home.hash = '/';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(home.hostname)) throw new Error('Use a local QA server.');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/home-previews');
await mkdir(output, { recursive: true });
const checks: string[] = [];
const failures: string[] = [];
const errors: string[] = [];
const measurements: unknown[] = [];
const check = (ok: boolean, label: string) => { checks.push(label); if (!ok) failures.push(label); };
const sourceHashes = Object.fromEntries(await Promise.all([
  'src/observatory/HomeRouteIllustration.tsx', 'src/observatory/home-route-illustration.css', 'src/observatory/entry-neuron-model.ts',
  'src/observatory/ChallengePreview.tsx', 'src/observatory/challenge-preview.css', 'src/observatory/challenge-preview-model.ts',
  'src/observatory/FutureAccessPreview.tsx', 'src/observatory/future-access-preview.css',
].map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });

try {
  for (const width of [1440, 390, 320]) for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const label = `${width}/${reducedMotion}`;
    const page = await browser.newPage({ viewport: { width, height: width > 680 ? 1000 : 844 }, reducedMotion });
    // An isolated, empty browser profile. Only local reads; no providers or user notes.
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      return url.origin !== home.origin || request.method() !== 'GET' || url.pathname.startsWith('/api/') ? route.abort() : route.continue();
    });
    page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
    await page.goto(home.href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const watch = page.getByRole('link', { name: 'Watch the musical', exact: true });
    check(await watch.getAttribute('href') === '/#/show', `${label}: musical remains primary`);
    check(await watch.evaluate(element => element.getBoundingClientRect().bottom <= innerHeight), `${label}: musical action above fold`);

    await page.getByRole('button', { name: '01 Build', exact: true }).press('Enter');
    const build = page.locator('.entry-learner');
    await build.scrollIntoViewIfNeeded();
    const slider = build.getByRole('slider', { name: 'Try another input' });
    await slider.focus(); await page.keyboard.press('Home');
    check(await slider.inputValue() === '0' && (await build.locator('.entry-learn-test>p').first().innerText()).includes('0.00'), `${label}: zero input gives zero output`);
    await page.keyboard.press('End');
    check(await slider.inputValue() === '4' && (await build.locator('.entry-learn-test>p').first().innerText()).includes('2.00'), `${label}: test input uses original weight`);
    check(await build.getAttribute('data-weight') === '0.5' && await build.getAttribute('data-updates') === '0', `${label}: testing does not teach`);
    const learn = build.locator('.entry-learn-actions>button').first();
    await learn.press('Enter');
    check(await build.getAttribute('data-weight') === '1.75' && await build.getAttribute('data-updates') === '1', `${label}: actual learning updates weight`);
    check((await build.locator('svg').getAttribute('aria-label'))?.includes('prediction 3.50, target 6') ?? false, `${label}: prediction and target accessible`);
    check((await build.locator('.entry-learn-receipt').innerText()).includes('1.00 → 3.50'), `${label}: before and after visible`);
    check((await build.locator('.entry-learn-test>p').first().innerText()).includes('7.00'), `${label}: held-out test uses learned weight`);
    check((await build.innerText()).includes('one learned multiplier'), `${label}: tiny model identified`);
    if (reducedMotion === 'reduce') {
      check(await build.getAttribute('data-motion') === 'paused', `${label}: build motion remains off`);
      check((await build.evaluate(element => element.getAnimations({ subtree: true }).length)) === 0, `${label}: build has no animation timelines`);
      check(await build.getByRole('button', { name: 'Route animation off: reduced motion' }).isDisabled(), `${label}: motion control reflects preference`);
    } else {
      await page.waitForFunction(() => document.querySelector('.entry-learner')?.getAttribute('data-motion') === 'running');
      await build.getByRole('button', { name: 'Pause route illustration', exact: true }).press('Enter');
      await learn.press('Enter');
      check(await build.getAttribute('data-motion') === 'paused', `${label}: build can pause`);
      const before = await build.locator('.entry-learn-signal').evaluate(element => element.getAnimations({ subtree: true }).map(animation => animation.currentTime));
      await page.waitForTimeout(100);
      check(JSON.stringify(before) === JSON.stringify(await build.locator('.entry-learn-signal').evaluate(element => element.getAnimations({ subtree: true }).map(animation => animation.currentTime))), `${label}: paused signal time stays fixed`);
      check(await build.getAttribute('data-weight') === '2.375', `${label}: learning remains usable while paused`);
      await build.getByRole('button', { name: 'Play route illustration', exact: true }).press('Enter');
      await page.locator('.oh-hero').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.entry-learner')?.getAttribute('data-motion') === 'paused');
      check(await build.getAttribute('data-motion') === 'paused', `${label}: learning motion pauses offscreen`);
      await build.scrollIntoViewIfNeeded();
    }
    if (reducedMotion === 'reduce' && width !== 390) await build.screenshot({ path: `${output}/${width}-learning.png` });

    await page.getByRole('button', { name: '04 Challenge', exact: true }).press('Enter');
    const challenge = page.locator('.challenge-preview');
    await challenge.scrollIntoViewIfNeeded();
    check(await challenge.getAttribute('data-case') === 'open', `${label}: original test starts with both paths open`);
    check(await challenge.locator('.challenge-premise b').textContent() === '?', `${label}: conclusion starts unresolved`);
    await challenge.getByRole('button', { name: 'Close long', exact: true }).press('Enter');
    check(await challenge.getAttribute('data-observation') === 'not-run', `${label}: changing a condition is not an observation`);
    await challenge.getByRole('button', { name: 'Run this case', exact: false }).press('Enter');
    check(await challenge.getAttribute('data-observation') === 'pass', `${label}: closing unused long path still passes`);
    check((await challenge.locator('.challenge-result').innerText()).includes('does not tell us what happens when the short path closes'), `${label}: a new pass does not establish coverage`);
    if (reducedMotion === 'reduce' && width === 320) await challenge.screenshot({ path: `${output}/${width}-passing-control.png` });
    await challenge.getByRole('button', { name: 'Close short', exact: true }).press('Space');
    check(await challenge.getAttribute('data-observation') === 'not-run', `${label}: counterexample awaits execution`);
    await challenge.getByRole('button', { name: 'Run this case', exact: false }).press('Space');
    check(await challenge.getAttribute('data-observation') === 'fail', `${label}: fixed planner fails with short path closed`);
    check(await challenge.locator('.challenge-premise>strong').evaluate(element => getComputedStyle(element).borderTopStyle) === 'solid', `${label}: failure marks coverage premise`);
    check((await challenge.locator('.challenge-result').innerText()).includes('although the long path is open'), `${label}: feasible alternative is explicit`);
    check(await challenge.locator('.challenge-premise b').textContent() === '?', `${label}: conclusion stays unresolved`);
    check((await challenge.innerText()).includes('This example cannot settle AI safety'), `${label}: interpretation boundary remains visible`);
    if (reducedMotion === 'reduce') {
      check((await challenge.evaluate(element => element.getAnimations({ subtree: true }).length)) === 0, `${label}: argument has no animation timelines`);
      if (width !== 390) await challenge.screenshot({ path: `${output}/${width}-failing-case.png` });
    }
    await challenge.getByRole('button', { name: 'Start again', exact: false }).press('Enter');
    check(await challenge.getAttribute('data-case') === 'open' && await challenge.locator('.challenge-courier-run').count() === 0, `${label}: experiment resets`);
    const bounds = await challenge.boundingBox();
    check((bounds?.height ?? 1000) < 700, `${label}: action and consequence fit a mobile viewport`);
    const shortControls = await challenge.locator('button').evaluateAll(elements => elements.filter(element => element.getBoundingClientRect().height < 43.5).length);
    check(shortControls === 0, `${label}: controls have 44px targets`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no horizontal overflow`);
    const clipped = await challenge.evaluate(root => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const result: string[] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent?.trim() || !node.parentElement?.checkVisibility()) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        if ([...range.getClientRects()].some(rect => rect.width && (rect.left < -1 || rect.right > innerWidth + 1))) result.push(node.textContent.trim());
      }
      return result;
    });
    check(clipped.length === 0, `${label}: all argument text inside viewport`);
    // The Test preview already uses its two-rule trace; this selector repair is independent of the new Build model.
    await page.getByRole('button', { name: '02 Test', exact: true }).press('Enter');
    const testPreview = page.locator('.tcp-preview');
    await testPreview.getByRole('button', { name: 'Change color', exact: false }).press('Enter');
    check((await testPreview.locator('svg').getAttribute('aria-label'))?.includes('Teal star') ?? false, `${label}: 02 Test still responds`);
    await page.getByRole('button', { name: '03 Decide', exact: true }).press('Enter');
    const decide = page.locator('.route-decide');
    await decide.getByRole('button', { name: 'Add: keep the park', exact: false }).press('Enter');
    check(await decide.getAttribute('data-changed') === 'true', `${label}: 03 Decide still responds`);

    await page.getByRole('button', { name: '05 Imagine', exact: true }).press('Enter');
    const access = page.locator('.future-access');
    await access.scrollIntoViewIfNeeded();
    const library = await access.locator('.future-access-library').innerHTML();
    check(await access.locator('[data-has-key=true]').count() === 1, `${label}: one neighbor begins with access`);
    await access.getByRole('radio', { name: 'The neighborhood', exact: true }).check();
    check(await access.locator('[data-has-key=true]').count() === 6, `${label}: sharing reaches all six visible neighbors`);
    check(await access.locator('.future-access-library').innerHTML() === library, `${label}: sharing keeps the same library and books`);
    check((await access.locator('.future-access-receipt').innerText()).includes('Six neighbors have a key'), `${label}: access receipt follows the scene`);
    await access.getByRole('radio', { name: 'One household', exact: true }).focus();
    await page.keyboard.press('Space');
    check(await access.locator('[data-has-key=true]').count() === 1, `${label}: keyboard restores household access`);
    await page.keyboard.press('ArrowRight');
    check(await access.locator('[data-has-key=true]').count() === 6, `${label}: native radio arrow key shares access`);
    const shortAccessControls = await access.locator('label,summary').evaluateAll(elements => elements.filter(element => element.getBoundingClientRect().height < 43.5).length);
    check(shortAccessControls === 0, `${label}: access choices and details have 44px targets`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: Imagine has no horizontal overflow`);
    if (reducedMotion === 'reduce') {
      check(await access.evaluate(element => element.getAnimations({ subtree: true }).length) === 0, `${label}: access works without animation`);
    } else {
      await page.waitForTimeout(850);
      check(await access.evaluate(element => element.getAnimations({ subtree: true }).every(animation => animation.playState === 'finished')),
        `${label}: access animation finishes instead of looping`);
      await page.locator('.oh-hero').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.future-access')?.getAttribute('data-motion') === 'paused');
      check(await access.getAttribute('data-motion') === 'paused', `${label}: access motion pauses offscreen`);
    }
    check(await page.evaluate(() => localStorage.length) === 0, `${label}: no user data persisted`);
    measurements.push({ width, reducedMotion, challengeHeight: bounds?.height, clipped });
    await page.close();
  }
} catch (error) { failures.push(String(error)); }
finally {
  await browser.close();
  await writeFile(`${output}/receipt.json`, JSON.stringify({ at: new Date().toISOString(), url: home.href, sourceHashes, checks: checks.length, failures, errors, measurements }, null, 2) + '\n');
}
console.log(JSON.stringify({ checks: checks.length, failures, errors, output }, null, 2));
if (failures.length || errors.length) process.exitCode = 1;
