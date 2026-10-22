/** Manual, local-only regression for the home calculation and argument previews. */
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
  'src/observatory/HomeRouteIllustration.tsx', 'src/observatory/home-route-illustration.css',
  'src/observatory/ChallengePreview.tsx', 'src/observatory/challenge-preview.css', 'src/observatory/challenge-preview-model.ts',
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
    const build = page.locator('.route-calculation');
    await build.scrollIntoViewIfNeeded();
    const slider = build.getByRole('slider', { name: 'Input signal' });
    await slider.focus();
    await page.keyboard.press('Home');
    check(await slider.inputValue() === '0' && await build.getAttribute('data-output') === '0', `${label}: zero input gives zero output`);
    await page.keyboard.press('End');
    check(await slider.inputValue() === '10' && await build.getAttribute('data-output') === '12', `${label}: maximum gives output 12`);
    check((await build.locator('svg').getAttribute('aria-label'))?.includes('Input 10, doubled to 20, minus 8 gives 12. Output 12.') ?? false, `${label}: complete calculation accessible`);
    await page.keyboard.press('Home');
    for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight');
    check(await slider.inputValue() === '4' && await build.getAttribute('data-output') === '0', `${label}: threshold four still gives zero`);
    await page.keyboard.press('ArrowRight');
    check(await slider.inputValue() === '5' && await build.getAttribute('data-output') === '2', `${label}: crossing threshold gives two`);
    check((await build.locator('.route-build-equation').innerText()).includes('5 × 2 − 8 = 2'), `${label}: displayed arithmetic follows input`);
    check((await build.innerText()).includes('hand-set teaching neuron'), `${label}: fixed teaching model identified`);

    if (reducedMotion === 'reduce') {
      check(await build.getAttribute('data-motion') === 'paused', `${label}: build motion remains off`);
      check((await build.evaluate(element => element.getAnimations({ subtree: true }).length)) === 0, `${label}: build has no animation timelines`);
      check(await build.getByRole('button', { name: 'Route animation off: reduced motion' }).isDisabled(), `${label}: motion control reflects preference`);
    } else {
      await page.waitForFunction(() => document.querySelector('.route-calculation')?.getAttribute('data-motion') === 'running');
      await build.getByRole('button', { name: 'Pause route illustration', exact: true }).press('Enter');
      await slider.press('Home');
      check(await build.getAttribute('data-motion') === 'paused', `${label}: build can pause`);
      const before = await build.locator('.route-build-signal').evaluate(element => element.getAnimations({ subtree: true }).map(animation => animation.currentTime));
      await page.waitForTimeout(100);
      check(JSON.stringify(before) === JSON.stringify(await build.locator('.route-build-signal').evaluate(element => element.getAnimations({ subtree: true }).map(animation => animation.currentTime))), `${label}: paused signal time stays fixed`);
      await slider.press('End');
      check(await build.getAttribute('data-output') === '12', `${label}: calculation usable while paused`);
      await build.getByRole('button', { name: 'Play route illustration', exact: true }).press('Enter');
      await page.locator('.oh-hero').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.route-calculation')?.getAttribute('data-motion') === 'paused');
      check(await build.getAttribute('data-motion') === 'paused', `${label}: calculation motion pauses offscreen`);
      await build.scrollIntoViewIfNeeded();
    }
    if (reducedMotion === 'reduce' && width !== 390) await build.screenshot({ path: `${output}/${width}-calculation.png` });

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
    for (const [name, selector, action] of [
      ['02 Test', '.route-test', 'Change the example'],
      ['03 Decide', '.route-decide', 'Add: keep the park'],
      ['05 Imagine', '.route-imagine', 'Make space for nature'],
    ]) {
      await page.getByRole('button', { name, exact: true }).press('Enter');
      const preview = page.locator(selector);
      await preview.getByRole('button', { name: action, exact: false }).press('Enter');
      check(await preview.getAttribute('data-changed') === 'true', `${label}: ${name} still responds`);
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
