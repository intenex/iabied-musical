/** Manual local evidence gauntlet. Fresh contexts, no API/external requests or saved progress. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/');
if (!['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)) throw new Error('Use a local preview.');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/twentyseventh-home-audit');
await mkdir(output, { recursive: true });
const sourceHashes = Object.fromEntries(await Promise.all([
  'src/observatory/SameAnswerExperiment.tsx', 'src/observatory/same-answer.css', 'src/observatory/same-answer-model.ts',
].map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const receipts: unknown[] = [], errors: string[] = [];
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  for (const width of [1440, 390, 320]) for (const entrance of ['main', 'companion']) {
    const label = `${entrance}-${width}`;
    const page = await browser.newPage({ viewport: { width, height: width > 680 ? 1000 : 844 }, reducedMotion: 'reduce' });
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      return url.origin !== base.origin || url.pathname.startsWith('/api/') || request.method() !== 'GET' ? route.abort() : route.continue();
    });
    page.on('pageerror', error => errors.push(`${label}: ${error.message}`));
    await page.goto(new URL(entrance === 'main' ? '/' : '/explore/#/home', base).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const watch = page.getByRole('link', { name: 'Watch the musical', exact: true });
    assert.equal(await watch.count(), 1);
    assert.ok(await watch.evaluate(element => element.getBoundingClientRect().bottom <= innerHeight));
    if (entrance === 'main') await page.locator('.ml-first-play > summary').click();
    else await page.getByRole('button', { name: 'Or explore the ideas below', exact: false }).press('Enter');
    const instrument = page.locator('.oh-instrument');
    const board = instrument.locator('.oh-evidence-board');
    const comparison = board.locator('.oh-rule-comparison');
    const comparisonToggle = comparison.locator('summary');
    const comparisonTable = comparison.locator('table');
    const result = instrument.locator('.oh-experiment-result');
    const colors = instrument.getByRole('button', { name: 'Swap the colors', exact: true });
    const places = instrument.getByRole('button', { name: 'Swap the places', exact: true });
    const run = instrument.getByRole('button', { name: 'Run this test', exact: false });
    async function executeRun() {
      await run.press('Enter');
      await page.waitForFunction(() => !document.querySelector('.oh-run-test') && document.activeElement?.classList.contains('oh-experiment-result'));
    }
    const snapshot = () => board.locator('tbody tr').evaluateAll(rows => rows.map(row => [...row.querySelectorAll('td')].map(cell => ({ rule: cell.getAttribute('data-rule'), status: cell.getAttribute('data-status'), support: cell.textContent }))));
    assert.equal(await board.getAttribute('data-identified'), '0');
    assert.equal(await comparison.evaluate(element => (element as HTMLDetailsElement).open), false);
    assert.equal(await comparisonTable.isVisible(), false, 'Detailed analysis is optional before a learning action');
    assert.match(await board.innerText(), /0 of 3 distinguished/);
    assert.equal(await board.locator('td[data-status="fits"]').count(), 9);
    if (entrance === 'companion') await board.screenshot({ path: `${output}/after-${width}-first-board.png` });
    await colors.press('Enter');
    assert.equal(await board.getAttribute('data-identified'), '0', 'Draft cannot become evidence');
    assert.equal(await board.locator('td[data-status="excluded"]').count(), 0);
    await instrument.locator('.oh-predict-first > summary').click();
    for (const [letter, shape] of [['A', 'star'], ['B', 'circle'], ['C', 'star']]) await instrument.getByRole('button', { name: `Predict program ${letter}: ${shape}`, exact: true }).press('Space');
    await executeRun();
    assert.equal(await board.getAttribute('data-identified'), '1');
    assert.equal(await board.locator('td[data-status="excluded"]').count(), 4);
    assert.match(await result.innerText(), /3 of your 3 predictions matched/);
    assert.match(await result.innerText(), /Try a places-only test/);
    assert.equal(await comparisonTable.isVisible(), false);
    assert.match(await board.innerText(), /1 of 3 distinguished/);
    await page.keyboard.press('Tab');
    assert.equal(await comparisonToggle.evaluate(element => element === document.activeElement), true, 'The result hands keyboard focus forward to optional evidence');
    await page.keyboard.press('Space');
    assert.equal(await comparisonTable.isVisible(), true, 'Native disclosure opens with Space');
    assert.equal(await board.locator('tbody tr').nth(1).locator('td[data-rule="color"]').getAttribute('data-status'), 'only-fit');
    const first = await snapshot();
    await page.keyboard.press('Space');
    assert.equal(await comparisonTable.isVisible(), false, 'Native disclosure closes with Space');
    assert.deepEqual(await snapshot(), first, 'Closing the comparison retains every witness');
    await places.press('Space');
    assert.deepEqual(await snapshot(), first, 'A draft preserves actual earlier evidence');
    await executeRun();
    assert.equal(await board.getAttribute('data-identified'), '3');
    assert.equal(await comparisonTable.isVisible(), false, 'Running another test preserves the reader’s disclosure choice');
    assert.match(await board.innerText(), /All three distinguished/);
    await comparisonToggle.press('Enter');
    assert.equal(await comparisonTable.isVisible(), true, 'Native disclosure also opens with Enter');
    assert.match(await result.innerText(), /Together, your examples distinguish all three rules, among these options/);
    assert.doesNotMatch(await result.innerText(), /What test could separate/);
    assert.equal(await board.locator('td[data-status="only-fit"]').count(), 3);
    assert.match(await board.innerText(), /Other rules could still fit/);
    assert.match(await board.locator('tbody tr').first().locator('td[data-rule="color"]').innerText(), /Colors test/);
    assert.match(await board.locator('tbody tr').last().locator('td[data-rule="shape"]').innerText(), /Both test/);
    const complete = await snapshot();
    if (entrance === 'companion') {
      await instrument.screenshot({ path: `${output}/after-${width}-evidence.png` });
      await board.screenshot({ path: `${output}/after-${width}-board.png` });
    }
    await colors.press('Enter');
    await executeRun();
    await places.press('Enter');
    await executeRun();
    await page.waitForFunction(() => document.activeElement?.classList.contains('oh-experiment-result'));
    assert.deepEqual(await snapshot(), complete, 'Returning to the original cannot erase observed distinctions');
    assert.equal(await comparisonTable.isVisible(), true, 'An opened comparison stays open for efficient repeated tests');
    assert.match(await result.innerText(), /All three choose the star again.*Together, your examples distinguish all three/s);
    assert.ok(await result.evaluate(element => element === document.activeElement));
    await instrument.locator('.oh-test-log > summary').click();
    assert.equal(await instrument.locator('.oh-test-log tbody tr').count(), 4);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    const clipped = await board.evaluate(root => {
      const range = document.createRange(), walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), clipped: string[] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent?.trim() || node.parentElement?.closest('.ob-sr-only')) continue;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) if (rect.left < 0 || rect.right > innerWidth) clipped.push(node.textContent.trim());
      }
      return clipped;
    });
    assert.deepEqual(clipped, []);
    assert.equal(await board.evaluate(element => element.getAnimations({ subtree: true }).length), 0, 'Reduced motion has no timelines');
    await instrument.getByRole('button', { name: 'Reset the same-answer experiment', exact: true }).press('Enter');
    await page.waitForFunction(() => document.activeElement === document.querySelector('.oh-experiment-controls > button'));
    assert.equal(await instrument.getByRole('button', {name:'Swap the places',exact:true}).evaluate(element => element === document.activeElement),true,'Reset returns keyboard focus to a visible experiment control');
    assert.equal(await board.getAttribute('data-identified'), '0');
    assert.equal(await board.locator('td[data-status="fits"]').count(), 9);
    assert.equal(await instrument.locator('.oh-test-log').count(), 0);
    receipts.push({ label, first, complete, boundary: await board.locator('.oh-evidence-limit').innerText() });
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin !== base.origin || url.pathname.startsWith('/api/') || route.request().method() !== 'GET' ? route.abort() : route.continue();
  });
  await page.goto(new URL('/explore/#/home', base).href, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Or explore the ideas below', exact: false }).click();
  const instrument = page.locator('.oh-instrument'), board = instrument.locator('.oh-evidence-board');
  await instrument.getByRole('button', { name: 'Swap the colors', exact: true }).click();
  await instrument.getByRole('button', { name: 'Run this test', exact: false }).click();
  assert.equal(await board.locator('table').isVisible(), false);
  await board.locator('.oh-rule-comparison > summary').press('Space');
  assert.equal(await board.locator('table').isVisible(), true);
  await board.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.oh-evidence-board')?.getAnimations({ subtree: true }).every(animation => animation.playState === 'finished'));
  assert.ok(await board.evaluate(element => element.getAnimations({ subtree: true }).every(animation => animation.effect?.getTiming().iterations === 1)));
  await instrument.getByRole('button', { name: 'Swap the places', exact: true }).click();
  await instrument.getByRole('button', { name: 'Run this test', exact: false }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await board.evaluate(element => element.getAnimations({ subtree: true }).length), 0);
  await page.close();
  assert.deepEqual(errors, []);
  await writeFile(`${output}/results.json`, JSON.stringify({ base: base.href, sourceHashes, receipts, errors, scope: 'Local synthetic browser evidence only; no public deployment, physical-device, assistive-technology or measured novice-learning acceptance.' }, null, 2));
  console.log('Same-answer cumulative evidence verified at both entrances and three widths.');
} finally { await browser.close(); }
