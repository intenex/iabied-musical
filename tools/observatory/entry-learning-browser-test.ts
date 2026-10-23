/** Isolated, GET-only entry learning regression. No provider, progress or private-note writes. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
const out = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/entry-learning');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const records: unknown[] = [];
const errors: string[] = [];
let checks = 0;
const check = (value: unknown, label: string) => { checks++; assert.ok(value, label); };
try {
  for (const width of [320, 390, 1440]) for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const page = await browser.newPage({ viewport: { width, height: width > 720 ? 900 : 844 }, reducedMotion });
    const blocked: string[] = [];
    await page.route('**/*', route => {
      const request = route.request(); const url = new URL(request.url());
      if (request.method() !== 'GET' || url.origin !== base.origin || url.pathname.startsWith('/api/')) {
        blocked.push(`${request.method()} ${request.url()}`); return route.abort();
      }
      return route.continue();
    });
    page.on('pageerror', error => errors.push(`${width}/${reducedMotion}: ${error.message}`));
    await page.goto(base.href, { waitUntil: 'networkidle' });
    await page.locator('.oh-hero').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
    const musical = page.getByRole('link', { name: 'Watch the musical', exact: true });
    check(await musical.count() === 1, `${width}/${reducedMotion}: one primary musical action`);
    check(await musical.evaluate(element => element.getBoundingClientRect().bottom < innerHeight), 'musical action in first viewport');
    const learner = page.locator('.entry-learner');
    await learner.scrollIntoViewIfNeeded();
    check(width > 720 || await page.locator('.oh-question-intro').evaluate(element => element.getBoundingClientRect().top) < await learner.evaluate(element => element.getBoundingClientRect().top), 'selected question precedes instrument');
    const slider = learner.getByRole('slider', { name: 'Try another input' });
    await slider.focus(); await page.keyboard.press('Home');
    check(await slider.inputValue() === '0' && (await learner.locator('.entry-learn-test>p').first().innerText()).includes('0.00'), 'keyboard tests zero');
    await page.keyboard.press('End');
    check(await slider.inputValue() === '4' && (await learner.locator('.entry-learn-test>p').first().innerText()).includes('2.00'), 'held-out prediction uses original multiplier');
    check(await learner.getAttribute('data-weight') === '0.5' && await learner.getAttribute('data-updates') === '0', 'testing performs no learning');
    const learn = learner.locator('.entry-learn-actions>button').first();
    await learn.focus(); await page.keyboard.press('Enter');
    check(await learner.getAttribute('data-weight') === '1.75' && await learner.getAttribute('data-updates') === '1', 'keyboard performs the actual first gradient update');
    check((await learner.locator('.entry-learn-receipt').innerText()).includes('1.00 → 3.50'), 'before and after training prediction clear');
    check((await learner.locator('.entry-learn-comparison-labels').innerText()).includes('6.00'), 'target remains visible');
    check((await learner.locator('.entry-learn-test>p').first().innerText()).includes('7.00'), 'held-out input uses newly learned multiplier');
    check(await learn.evaluate(element => element === document.activeElement), 'learning retains native button focus');
    check(await learner.locator('.entry-learn-math').getAttribute('open') === null, 'equations remain optional');
    const sizes = await learner.locator('svg text').evaluateAll(elements => elements.map(element => {
      const matrix = (element as SVGGraphicsElement).getScreenCTM()!;
      return { text: element.textContent, size: parseFloat(getComputedStyle(element).fontSize) * Math.hypot(matrix.a, matrix.b) };
    }));
    check(sizes.every(item => item.size >= 12), `actual SVG text >=12px: ${JSON.stringify(sizes)}`);
    const targets = await learner.locator('button,input,summary').evaluateAll(elements => elements.filter(e => (e as HTMLElement).checkVisibility()).map(e => ({ text: e.textContent, height: e.getBoundingClientRect().height })));
    check(targets.every(item => item.height >= 43.5), `native controls >=44px: ${JSON.stringify(targets)}`);
    const htmlTextSizes = await learner.evaluate(root => {
      const sizes: { text: string; size: number }[] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) { const node = walker.currentNode; const element = node.parentElement; if (!node.textContent?.trim() || !element || element.closest('svg') || !element.checkVisibility()) continue; sizes.push({ text: node.textContent.trim(), size: parseFloat(getComputedStyle(element).fontSize) }); }
      return sizes;
    });
    check(htmlTextSizes.every(item => item.size >= 12), `essential HTML text >=12px: ${JSON.stringify(htmlTextSizes)}`);
    if (reducedMotion === 'reduce') {
      check(await learner.locator('.entry-learn-now').evaluate(element => element.getAnimations().length) === 0, 'reduced motion presents final result immediately');
      check(await learner.getByRole('button', { name: 'Route animation off: reduced motion' }).isDisabled(), 'reduced motion explicit');
    } else {
      // Make a fresh trace, then stop while it is visibly in progress.
      await learn.click();
      await page.waitForTimeout(70);
      await learner.getByRole('button', { name: 'Pause route illustration', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('.entry-learner')?.getAttribute('data-motion') === 'paused');
      const paused = await learner.locator('.entry-learn-now').evaluate(element => Number(element.getAnimations()[0]?.currentTime));
      await page.waitForTimeout(180);
      const pausedLater = await learner.locator('.entry-learn-now').evaluate(element => Number(element.getAnimations()[0]?.currentTime));
      check(Math.abs(pausedLater - paused) < 2, 'explicit pause freezes finite learning motion');
      await learner.getByRole('button', { name: 'Play route illustration', exact: true }).click();
      await learn.click(); await page.waitForTimeout(50);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForFunction(() => document.querySelector('.entry-learner')?.getAttribute('data-motion') === 'paused');
      const offscreen = await learner.locator('.entry-learn-now').evaluate(element => Number(element.getAnimations()[0]?.currentTime));
      await page.waitForTimeout(180);
      check(Math.abs(await learner.locator('.entry-learn-now').evaluate(element => Number(element.getAnimations()[0]?.currentTime)) - offscreen) < 2, 'offscreen mechanism freezes motion');
      await learner.locator('.entry-learn-mechanism').scrollIntoViewIfNeeded();
      await page.waitForTimeout(1100);
      check(await learner.locator('.entry-learn-now').evaluate(element => element.getAnimations().every(animation => animation.playState === 'finished')), 'learning trace settles; no endless loop');
    }
    await learner.getByRole('button', { name: 'Reset the learning example' }).click();
    for (let n = 1; n <= 8; n++) { await learn.click(); check(Number(await learner.getAttribute('data-weight')) === 3 - 2.5 / 2 ** n, `update ${n} literal independent calculation`); }
    check(await learn.isDisabled(), 'training is bounded at eight updates');
    await learner.locator('.entry-learn-math>summary').focus(); await page.keyboard.press('Enter');
    check((await learner.locator('.entry-learn-math').innerText()).includes('One example cannot establish'), 'optional explanation states generalization boundary');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');
    await learner.locator('.entry-learn-math>summary').click();
    await learner.getByRole('button', { name: 'Reset the learning example' }).click(); await learn.click();
    await learner.evaluate(element => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.waitForTimeout(reducedMotion === 'reduce' ? 50 : 1000);
    await page.screenshot({ path: `${out}/${width}-${reducedMotion}-learned.png` });
    const afterStorage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
    check(storage === afterStorage, 'no learning credit, notes or storage writes');
    check(blocked.length === 0, `no attempted API, external or non-GET requests: ${blocked.join(', ')}`);
    records.push({ width, reducedMotion, sizes, targets, htmlTextSizes, blocked });
    await page.close();
  }
  check(!errors.length, `no runtime errors: ${errors.join('; ')}`);
  await writeFile(`${out}/browser-report.json`, JSON.stringify({ base: base.href, checks, records, errors, scope: 'Isolated Chromium and emulated viewports; no physical-device or novice-learning claim.' }, null, 2));
  console.log(`${checks} entry learning checks passed`);
} finally { await browser.close(); }
