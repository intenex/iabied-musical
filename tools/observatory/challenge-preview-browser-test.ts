/** Manual local gauntlet. Isolated profiles; no external requests, API writes, or saved progress. */
import { chromium, type Page } from 'playwright-core';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';

const home = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
home.hash = '/';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(home.hostname)) throw new Error('Use a local QA server.');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/twentysixth-home-audit');
await mkdir(output, { recursive: true });
const checks: string[] = [], failures: string[] = [], errors: string[] = [];
const measurements: unknown[] = [];
const check = (ok: boolean, label: string) => { checks.push(label); if (!ok) failures.push(label); };
const sourceHashes = Object.fromEntries(await Promise.all([
  'src/observatory/ChallengePreview.tsx', 'src/observatory/challenge-preview.css',
  'src/observatory/challenge-preview-model.ts', 'src/observatory/HomeRouteIllustration.tsx',
].map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });

async function open(page: Page, label: string) {
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    return url.origin !== home.origin || request.method() !== 'GET' || url.pathname.startsWith('/api/') ? route.abort() : route.continue();
  });
  page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
  await page.goto(home.href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const watch = page.getByRole('link', { name: 'Watch the musical', exact: true });
  check(await watch.getAttribute('href') === '/#/show', `${label}: musical target preserved`);
  check(await watch.evaluate(element => element.getBoundingClientRect().bottom <= innerHeight), `${label}: musical action in first viewport`);
  await page.getByRole('button', { name: '04 Challenge', exact: true }).press('Enter');
  const preview = page.locator('.challenge-preview');
  await preview.scrollIntoViewIfNeeded();
  return preview;
}

try {
  for (const width of [1440, 390, 320]) for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const label = `${width}/${reducedMotion}`;
    const page = await browser.newPage({ viewport: { width, height: width > 680 ? 1000 : 844 }, reducedMotion });
    const preview = await open(page, label);
    const original = await preview.locator('.challenge-evidence>div').first().innerText();
    check(await preview.getAttribute('data-case') === 'open', `${label}: both paths initially open`);
    check(original.includes('Both open') && original.includes('Reaches the house'), `${label}: original passing observation inspectable`);
    check(await preview.locator('.challenge-courier-run').count() === 0, `${label}: no unrequested replay`);
    check((await preview.locator('svg').getAttribute('aria-label'))?.includes('2 steps; the long path takes 4') ?? false, `${label}: path costs accessible`);

    let observedFailure = false;
    for (const [choice, state, outcome] of [
      ['Close long', 'long', 'pass'], ['Close short', 'short', 'fail'], ['Both open', 'open', 'pass'],
    ] as const) {
      const button = preview.getByRole('button', { name: choice, exact: true });
      await button.press('Space');
      check(await button.getAttribute('aria-pressed') === 'true', `${label}/${state}: selected condition exposed`);
      check(await preview.getAttribute('data-case') === state, `${label}/${state}: visible map follows condition`);
      check(await preview.getAttribute('data-observation') === 'not-run', `${label}/${state}: no result before execution`);
      check(await preview.locator('.challenge-courier-run').count() === 0, `${label}/${state}: old path execution hidden while drafting`);
      check((await preview.locator('.challenge-evidence>div').last().innerText()).includes('Run to collect evidence'), `${label}/${state}: pending evidence labeled`);
      check((await preview.locator('svg').getAttribute('aria-label'))?.includes('new observation') ?? false, `${label}/${state}: pending map description`);
      await preview.getByRole('button', { name: 'Run this case', exact: false }).press('Enter');
      check(await preview.getAttribute('data-observation') === outcome, `${label}/${state}: computed ${outcome}`);
      check(await preview.locator('.challenge-evidence>div').last().getAttribute('data-result') === outcome, `${label}/${state}: evidence matches computation`);
      check(await preview.locator('.challenge-evidence>div').first().innerText() === original, `${label}/${state}: original evidence preserved`);
      check((await preview.locator('.challenge-rule').innerText()).includes('always choose the shorter path'), `${label}/${state}: mechanism remains fixed`);
      check(await preview.locator('.challenge-premise b').innerText() === '?', `${label}/${state}: safety remains unresolved`);
      const premiseStyle = await preview.locator('.challenge-premise>strong').evaluate(element => getComputedStyle(element).borderTopStyle);
      observedFailure ||= outcome === 'fail';
      check(premiseStyle === (observedFailure ? 'solid' : 'dashed'), `${label}/${state}: an observed failure keeps coverage challenged`);
      if (outcome === 'fail') {
        check((await preview.locator('.challenge-result').innerText()).includes('although the long path is open'), `${label}/${state}: failure has feasible alternative`);
        check((await preview.locator('.challenge-premise').getAttribute('aria-label'))?.includes('challenges whether the earlier tests cover use') ?? false, `${label}/${state}: exact challenged inference described`);
      }
      if (width === 390 && reducedMotion === 'reduce') await preview.screenshot({ path: `${output}/${width}-${state}.png` });
    }

    await preview.getByRole('button', { name: 'Close long', exact: true }).press('Enter');
    check(await preview.getAttribute('data-coverage') === 'challenged', `${label}: drafting preserves observed failure`);
    await preview.getByRole('button', { name: 'Run this case', exact: false }).press('Enter');
    check(await preview.getAttribute('data-observation') === 'pass' && await preview.getAttribute('data-coverage') === 'challenged', `${label}: later passing control cannot erase a counterexample`);
    check((await preview.locator('.challenge-result').innerText()).includes('earlier closed-short-path failure'), `${label}: later pass recalls the actual prior evidence`);
    check(await preview.locator('.challenge-premise>strong').innerText() === 'Tests missed a case', `${label}: retained failure has visible accessible text`);

    check((await preview.innerText()).includes('An authored route planner, not trained AI') && (await preview.innerText()).includes('cannot settle AI safety'), `${label}: model and inference limits visible`);
    await preview.getByRole('button', { name: 'Start again', exact: false }).press('Enter');
    check(await preview.getAttribute('data-coverage') === 'unresolved', `${label}: reset clears observed counterexample`);
    check(await preview.getAttribute('data-case') === 'open' && await preview.locator('.challenge-courier-run').count() === 0, `${label}: reset restores untouched experiment`);
    check((await preview.locator('.challenge-evidence>div').last().innerText()).includes('Choose a closure'), `${label}: reset clears new evidence`);
    await preview.getByRole('button', { name: 'Close short', exact: true }).press('Enter');

    if (reducedMotion === 'reduce') {
      await preview.getByRole('button', { name: 'Run this case', exact: false }).press('Enter');
      check(await preview.getAttribute('data-motion') === 'paused', `${label}: motion preference respected`);
      check(await preview.getByRole('button', { name: 'Route animation off: reduced motion', exact: true }).isDisabled(), `${label}: preference stated by motion control`);
      check(await preview.evaluate(element => element.getAnimations({ subtree: true }).length) === 0, `${label}: no reduced-motion timelines`);
    } else {
      await preview.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.challenge-preview')?.getAttribute('data-motion') === 'running');
      await preview.getByRole('button', { name: 'Pause route illustration', exact: true }).press('Enter');
      await preview.getByRole('button', { name: 'Run this case', exact: false }).press('Enter');
      const courier = preview.locator('.challenge-courier-run');
      const time = await courier.evaluate(element => element.getAnimations()[0]?.currentTime);
      await page.waitForTimeout(120);
      check(await courier.evaluate(element => element.getAnimations()[0]?.currentTime) === time, `${label}: pause freezes actual travel`);
      check(await preview.getAttribute('data-observation') === 'fail', `${label}: evidence available without waiting for motion`);
      await preview.getByRole('button', { name: 'Play route illustration', exact: true }).press('Enter');
      await page.waitForFunction(() => document.querySelector('.challenge-courier-run')?.getAnimations().every(animation => animation.playState === 'finished'));
      check(await courier.evaluate(element => element.getAnimations().every(animation => animation.effect?.getTiming().iterations === 1)), `${label}: journey finishes after one traversal`);
      await preview.getByRole('button', { name: 'Run this case', exact: false }).press('Enter');
      await page.locator('.oh-hero').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.challenge-preview')?.getAttribute('data-motion') === 'paused');
      check(await courier.evaluate(element => element.getAnimations().every(animation => animation.playState === 'paused')), `${label}: journey pauses offscreen`);
      await preview.scrollIntoViewIfNeeded();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => document.querySelector('.challenge-preview')?.getAttribute('data-motion') === 'paused');
      check(await preview.evaluate(element => element.getAnimations({ subtree: true }).length) === 0, `${label}: live preference change removes motion`);
    }

    const bounds = await preview.boundingBox();
    check((bounds?.height ?? Infinity) < 700, `${label}: compact preview under 700px`);
    check(await preview.locator('button').evaluateAll(elements => elements.every(element => element.getBoundingClientRect().height >= 43.5)), `${label}: controls have 44px targets`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no document overflow`);
    const clipped = await preview.evaluate(root => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), texts: string[] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent?.trim() || !node.parentElement?.checkVisibility()) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        if ([...range.getClientRects()].some(rect => rect.width && (rect.left < -1 || rect.right > innerWidth + 1))) texts.push(node.textContent.trim());
      }
      return texts;
    });
    check(clipped.length === 0, `${label}: no clipped text`);
    check(await page.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0), `${label}: no notebook or learning persistence`);
    if (width !== 390 && reducedMotion === 'reduce') await preview.screenshot({ path: `${output}/${width}-failure.png` });
    measurements.push({ width, reducedMotion, height: bounds?.height, clipped });
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, reducedMotion: 'reduce', forcedColors: 'active' });
  const preview = await open(page, '320/forced-colors');
  check(await preview.isVisible(), '320/forced-colors: experiment not hidden by art-only fallback');
  await preview.getByRole('button', { name: 'Close short', exact: true }).press('Enter');
  await preview.getByRole('button', { name: 'Run this case', exact: false }).press('Space');
  check(await preview.getAttribute('data-observation') === 'fail', '320/forced-colors: complete keyboard experiment works');
  check(await preview.getByRole('button', { name: 'Close short', exact: true }).evaluate(element => getComputedStyle(element).forcedColorAdjust) === 'none', '320/forced-colors: selected label keeps system text/background pair');
  check(await preview.locator('.challenge-premise>strong').evaluate(element => getComputedStyle(element).outlineStyle) === 'solid', '320/forced-colors: challenged premise marked without color');
  await preview.screenshot({ path: `${output}/320-forced-colors.png` });
  await page.close();
} catch (error) { failures.push(String(error)); }
finally {
  await browser.close();
  await writeFile(`${output}/receipt.json`, JSON.stringify({ at: new Date().toISOString(), url: home.href, sourceHashes, checks, failures, errors, measurements }, null, 2) + '\n');
}
console.log(JSON.stringify({ checks: checks.length, failures, errors, output }, null, 2));
if (failures.length || errors.length) process.exitCode = 1;
