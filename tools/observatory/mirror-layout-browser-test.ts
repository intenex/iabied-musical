/** Manual, local Training Mirror layout and interaction checks; no provider calls. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { MIRROR_TESTS, MIRROR_TRAINING } from '../../src/observatory/frontier-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = new URL('../../out/observatory-qa/mirror-layout/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce' });
await context.route('**/api/**', route => route.abort('blockedbyclient'));
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', error => errors.push(error.message));
const checks: string[] = [];
try {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${base}#/mirror`);
    await page.locator('.fr-mirror').waitFor();
    for (let index = 0; index < MIRROR_TRAINING.length; index++) {
      await page.getByRole('button', { name: `${MIRROR_TRAINING[index].label} All choose ${['A', 'B', 'C'][index]}`, exact: true }).click();
      assert.equal(await page.locator('.fr-mirror-training-figure figcaption>strong').innerText(), MIRROR_TRAINING[index].label);
      assert.equal(await page.locator('.fr-mirror-training-figure .fr-mini-board').count(), 1);
      const trainingBounds = await page.locator('.fr-mini-board').boundingBox();
      assert.ok(trainingBounds && trainingBounds.height >= 150, `${width}px training example is readable at ${trainingBounds?.height}px tall`);
    }
    await page.locator('.fr-training-strip').screenshot({ path: `${output}/lessons-${width}.png` });
    await page.getByRole('link', { name: 'Ready? Change one thing', exact: false }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'mirror-test-choice');
    const select = page.getByLabel('The next example', { exact: true });
    for (const test of MIRROR_TESTS) {
      await select.selectOption(test.id);
      assert.ok((await page.locator('.fr-mirror-test-bar>p').innerText()).startsWith(test.change));
      assert.ok((await page.locator('.fr-mirror-live-board svg').getAttribute('aria-label'))?.startsWith(test.label));
    }
    await select.selectOption('shape');
    const controls = await select.boundingBox();
    const board = await page.locator('.fr-mirror-live-board svg').boundingBox();
    assert.ok(controls && board && board.y - (controls.y + controls.height) < 140, `${width}px selector is next to its board`);
    assert.equal(await page.getByRole('button', { name: 'Record the intended choice', exact: false }).isDisabled(), false);
    await page.getByRole('button', { name: 'Record the intended choice', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '3 OF 4 STILL FIT');
    assert.equal(await page.getByRole('button', { name: 'Observation recorded', exact: false }).isDisabled(), true);
    await select.selectOption('combined');
    await page.getByRole('button', { name: 'Record the intended choice', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '1 OF 4 STILL FIT');
    assert.equal(await page.locator('.fr-observation h3').innerText(), 'One supplied rule still fits.');
    const shapeRule = page.getByRole('button', { name: 'The shape keeper', exact: false });
    await shapeRule.click();
    assert.equal(await shapeRule.getAttribute('aria-pressed'), 'true');
    await page.locator('.fr-mirror-lab').screenshot({ path: `${output}/lab-${width}.png` });
    const extent = await page.evaluate(() => Math.max(document.body.scrollWidth, document.documentElement.scrollWidth));
    assert.ok(extent <= width + 1, `${width}px room fits: ${extent}`);
    await page.getByRole('button', { name: 'Reset the mirror', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '4 OF 4 STILL FIT');
    assert.equal(await select.inputValue(), 'shape');
    checks.push(`${width}px: three full-size lessons; keyboard jump to adjacent selector/board; all five live scenes; unchanged elimination, recording and reset; no document overflow`);
  }
  assert.deepEqual(errors, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ checks, errors, base }, null, 2));
  console.log(JSON.stringify({ checks, errors, output }, null, 2));
} finally {
  await context.close();
  await browser.close();
}
