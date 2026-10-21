/** Manual local QA: isolated Chromium, no providers, no recurring job. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { MIRROR_RULES, MIRROR_TESTS, MIRROR_TRAINING, mirrorChoice } from '../../src/observatory/frontier-model.ts';
import { NOTEBOOK_KEY } from '../../src/observatory/notebook-model.ts';
import { LEARNING_KEY } from '../../src/observatory/learning-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = new URL('../../out/observatory-qa/ninth-mirror/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: string[] = [];
const errors: string[] = [];
const pupilLabels = { blue: 'Color', left: 'Left', triangle: 'Shape', near: 'Beacon' };
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    await context.route('**/api/**', route => route.abort('blockedbyclient'));
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/mirror`);
    await page.locator('.tm-room').waitFor();
    assert.equal(await page.locator('.fr-mini-board').count(), 1, 'one real lesson field, without a duplicate hero board');
    assert.equal(await page.locator('.tm-intro-signal').count(), 0, 'ornamental hero badge removed');
    const entranceCopy = await page.locator('.tm-entrance>.fr-intro').boundingBox();
    const entranceLessons = await page.locator('.tm-entrance>.fr-mirror-lessons').boundingBox();
    const entranceField = await page.locator('.fr-mini-board').boundingBox();
    assert.ok(entranceCopy && entranceLessons && entranceField);
    if (width > 800) {
      assert.ok(entranceLessons.x >= entranceCopy.x + entranceCopy.width, 'desktop hero contains the interactive field beside the copy');
    } else {
      assert.ok(entranceField.y + entranceField.height <= 844, `${width}px: the actual lesson field fits the first phone viewport`);
      assert.ok(entranceLessons.y > entranceCopy.y + entranceCopy.height, 'phone entry puts the actual field immediately after its short introduction');
    }
    const notebook = async () => JSON.parse(await page.evaluate(key => localStorage.getItem(key) ?? '{}', NOTEBOOK_KEY));
    const initialLearning = await page.evaluate(key => localStorage.getItem(key), LEARNING_KEY);
    await page.screenshot({ path: `${output}/intro-${width}.png` });
    for (let index = 0; index < MIRROR_TRAINING.length; index++) {
      await page.locator('.fr-mirror-example-tabs button').nth(index).click();
      assert.match(await page.locator('.fr-mini-board title').textContent() ?? '', new RegExp(MIRROR_TRAINING[index].label));
      const bounds = await page.locator('.fr-mini-board').boundingBox();
      assert.ok(bounds && bounds.height >= 150, `${width}px: full-size training field`);
    }
    await page.locator('.fr-training-strip').screenshot({ path: `${output}/lessons-${width}.png` });
    await page.getByRole('link', { name: 'Ready? Change one thing', exact: false }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'mirror-test-choice');
    const select = page.getByLabel('The next example', { exact: true });
    await page.locator('.fr-rules summary').click();
    assert.equal(await page.locator('.fr-test-ledger tbody td [aria-label="Not revealed"]').count(), 20);
    await page.locator('.fr-rules summary').click();
    for (const test of MIRROR_TESTS) {
      await select.selectOption(test.id);
      assert.equal(await page.locator('.tm-route').count(), 0, `${test.id}: no concealed routes in DOM`);
      assert.equal(await page.locator('.tm-outcome').count(), 0, `${test.id}: no concealed result labels`);
      assert.doesNotMatch(await page.locator('.fr-mirror-board desc').textContent() ?? '', /chooses [ABC]/);
      assert.equal(await page.getByRole('button', { name: 'Record blue observation', exact: false }).count(), 0);
    }
    assert.ok(!(await notebook()).completed?.includes('mirror'));
    await select.selectOption('shape');
    const colorChoices = page.getByRole('group', { name: 'Predict The color keeper', exact: true });
    const wrongGuess = colorChoices.getByRole('button', { name: 'B, amber triangle', exact: true });
    await wrongGuess.focus();
    await page.keyboard.press('Space');
    assert.equal(await wrongGuess.getAttribute('aria-pressed'), 'true');
    const guessBounds = await wrongGuess.boundingBox();
    assert.ok(guessBounds && guessBounds.width >= 44 && guessBounds.height >= 44);
    if (width <= 800) {
      for (const rule of MIRROR_RULES) {
        const tab = page.locator('.tm-pupil-tabs').getByRole('button', { name: new RegExp(`^${pupilLabels[rule.id]}`) });
        await tab.click();
        const bounds = await tab.boundingBox();
        assert.ok(bounds && bounds.width >= 44 && bounds.height >= 44, `${width}px: pupil tap target`);
        const prediction = page.getByRole('group', { name: `Predict ${rule.title}`, exact: true });
        assert.ok(await prediction.isVisible());
        const fieldBounds = await page.locator('.tm-live-field').boundingBox();
        const panelBounds = await page.locator('.tm-prediction-panel').boundingBox();
        assert.ok(fieldBounds && panelBounds && panelBounds.y - fieldBounds.y - fieldBounds.height <= 25);
      }
      await page.locator('.tm-pupil-tabs').getByRole('button', { name: /^Color/ }).click();
    }
    assert.ok(!(await notebook()).completed?.includes('mirror'));
    assert.equal(await page.evaluate(key => localStorage.getItem(key), LEARNING_KEY), initialLearning);
    await page.locator('.fr-mirror-lab').screenshot({ path: `${output}/sealed-lab-${width}.png` });
    await page.getByRole('button', { name: 'Commit & reveal', exact: false }).click();
    await page.waitForFunction(() => document.activeElement?.classList.contains('tm-live-field'));
    assert.equal(await page.locator('.fr-counter').innerText(), '4 OF 4 STILL FIT');
    assert.equal(await page.locator('.tm-route').count(), 4);
    assert.match(await page.locator('.tm-panel-heading>p').innerText(), /0 of 1 predictions matched/);
    assert.match(await page.locator('.tm-outcome').first().innerText(), /You chose B · different outcome/);
    assert.ok(!(await notebook()).completed?.includes('mirror'));
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BUTTON');
    if (width <= 800) assert.ok(await page.evaluate(() => document.activeElement?.parentElement?.classList.contains('tm-pupil-tabs')));
    for (const rule of MIRROR_RULES) {
      if (width <= 800) await page.locator('.tm-pupil-tabs').getByRole('button', { name: new RegExp(`^${pupilLabels[rule.id]}`) }).click();
      else await page.locator('.tm-outcome').filter({ hasText: rule.title }).click();
      const outcome = page.locator('.tm-outcome.is-focused');
      assert.equal(await outcome.locator('.tm-actual>b').innerText(), mirrorChoice(rule.id, MIRROR_TESTS[0]).id);
      assert.equal(await page.locator('.tm-route.is-focused').count(), 1);
      const copySize = await outcome.locator('.tm-outcome-copy>small').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      assert.ok(copySize >= (width <= 800 ? 13 : 12));
    }
    assert.deepEqual(await page.locator('.tm-route').evaluateAll(routes => routes.map(route => getComputedStyle(route).animationName)), ['none', 'none', 'none', 'none']);
    if (width <= 800) await page.locator('.tm-live-field').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/revealed-field-${width}.png` });
    await page.locator('.fr-mirror-lab').screenshot({ path: `${output}/revealed-lab-${width}.png` });
    await page.getByRole('button', { name: 'Record blue observation', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '3 OF 4 STILL FIT');
    assert.ok(!(await notebook()).completed?.includes('mirror'));
    assert.ok(await page.getByRole('button', { name: 'Blue observation recorded', exact: false }).isDisabled());
    await select.selectOption('combined');
    assert.equal(await page.locator('.tm-route').count(), 0);
    await page.getByRole('button', { name: 'Skip predictions', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '3 OF 4 STILL FIT');
    assert.match(await page.locator('.tm-panel-heading>p').innerText(), /Predictions skipped/);
    assert.ok(!(await notebook()).completed?.includes('mirror'));
    await page.getByRole('button', { name: 'Record blue observation', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '1 OF 4 STILL FIT');
    assert.equal(await page.locator('.tm-evidence h3').innerText(), 'One supplied rule still fits.');
    assert.ok((await notebook()).completed?.includes('mirror'));
    assert.equal(await page.evaluate(key => localStorage.getItem(key), LEARNING_KEY), initialLearning);
    await page.locator('.fr-rules summary').click();
    assert.equal(await page.locator('.fr-test-ledger tbody td [aria-label="Not revealed"]').count(), 12);
    await page.locator('.fr-rules summary').click();
    await page.locator('.fr-mirror-lab').screenshot({ path: `${output}/recorded-lab-${width}.png` });
    const extent = await page.evaluate(() => Math.max(document.body.scrollWidth, document.documentElement.scrollWidth));
    assert.ok(extent <= width + 1, `${width}px: no document overflow (${extent})`);
    await page.getByRole('button', { name: 'Reset the mirror', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '4 OF 4 STILL FIT');
    assert.equal(await select.inputValue(), 'shape');
    assert.equal(await page.locator('.tm-route').count(), 0);
    await select.selectOption('familiar');
    await page.getByRole('button', { name: 'Skip predictions', exact: false }).click();
    await page.getByRole('button', { name: 'Record blue observation', exact: false }).click();
    assert.equal(await page.locator('.fr-counter').innerText(), '4 OF 4 STILL FIT');
    checks.push(`${width}px: one interactive hero lesson, beside desktop copy / in first phone viewport; readable lessons; concealed SVG/labels/ledger; keyboard prediction and reveal focus; four pupil routes; separate reveal/evidence; completion only on one survivor; no guess/browse XP; skip, familiar, reset; no overflow; reduced motion`);
    await context.close();
  }
  const motion = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  await motion.route('**/api/**', route => route.abort('blockedbyclient'));
  const page = await motion.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}#/mirror`);
  await page.getByRole('button', { name: 'Skip predictions', exact: false }).click();
  assert.equal(await page.locator('.tm-route').first().evaluate(el => getComputedStyle(el).animationName), 'tm-route-in');
  await page.waitForTimeout(1000);
  assert.equal(await page.locator('.tm-route').evaluateAll(routes => routes.filter(route => route.getAnimations().some(animation => animation.playState === 'running')).length), 0);
  checks.push('390px normal motion: route reveal ends in under one second; no looping animation');
  await motion.close();
  assert.deepEqual(errors, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ checks, errors, base }, null, 2));
  console.log(JSON.stringify({ checks, errors, output }, null, 2));
} finally { await browser.close(); }
