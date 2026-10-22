/** Manual local QA of the connected attention calculation. Isolated browser; no hosted job. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { ATTENTION_COLORS, ATTENTION_HELD_OUT_EXAMPLES, createAttentionTraining, learnedAttentionForward, trainAttentionUpdates } from '../../src/observatory/neural/learned-attention-model.ts';

const output = process.env.OBSERVATORY_QA_OUT ?? new URL('../../out/observatory-qa/twentyninth-attention-build/', import.meta.url).pathname;
const base = process.env.ATTENTION_ROUTE_QA_URL ?? 'http://127.0.0.1:5188/explore/#/learn/attention';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce' });
const requests: string[] = [], errors: string[] = [], checks: string[] = [];
await context.route('**/api/**', route => { requests.push(route.request().url()); return route.abort('blockedbyclient'); });
const page = await context.newPage();
page.setDefaultTimeout(12000);
page.on('pageerror', error => errors.push(error.message));
const textNumber = (text: string) => Number(text.replaceAll('−', '-').replace('%', '').trim());
const read = async (selector: string) => textNumber(await page.locator(selector).innerText());
const close = (actual: number, expected: number, tolerance = .00051) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should display ${expected} (tolerance ${tolerance})`);
const updates = async () => Number((await page.locator('.la-update-count').innerText()).split(' / ')[0]);
const fit = async (width: number) => assert.ok(await page.evaluate(width => document.documentElement.scrollWidth <= width && document.body.scrollWidth <= width, width), `${width}px: page fits`);
const stage = async (number: number) => page.getByRole('button', { name: `${number} ${['Score', 'Share', 'Carry'][number - 1]}`, exact: true }).click();
const frame = async (label: string, width: number) => {
  await page.locator('.ar-panel').evaluate(element => element.scrollIntoView({ block: 'start' }));
  if (width <= 390) {
    const boxes = await page.evaluate(() => {
      const panel = document.querySelector('.ar-panel')!.getBoundingClientRect(), controls = document.querySelector('.ar-controls')!.getBoundingClientRect();
      return { panelHeight: panel.height, panelTop: panel.top, controlsBottom: controls.bottom, viewport: innerHeight };
    });
    assert.ok(boxes.controlsBottom <= boxes.viewport && boxes.panelTop >= -1, `${width}px ${label}: question, selected source, calculation and step controls fit together: ${JSON.stringify(boxes)}`);
  }
  await fit(width);
  await page.locator('.ar-panel').screenshot({ path: `${output}/${label}-${width}.jpg`, type: 'jpeg', quality: 80 });
};
const assertScore = async (trace: ReturnType<typeof learnedAttentionForward>, slot: number) => {
  for (let d = 0; d < 2; d++) {
    close(await read(`[data-query-coordinate="${d}"]`), trace.query[d]);
    close(await read(`[data-key-coordinate="${d}"]`), trace.keys[slot][d]);
    close(await read(`[data-product="${d}"]`), trace.query[d] * trace.keys[slot][d]);
  }
  close(await read('[data-strip-score]'), trace.scores[slot]);
  close(await read('[data-strip-share]'), trace.weights[slot] * 100, .051);
  close(await read('[data-strip-carry]'), trace.weights[slot] * 100, .051);
  const dot = trace.query.reduce((sum, coordinate, d) => sum + coordinate * trace.keys[slot][d], 0);
  close(await read('[data-dot-sum]'), dot);
  close(await read('[data-route-score]'), dot / Math.sqrt(2));
};
const assertShare = async (trace: ReturnType<typeof learnedAttentionForward>, blocked?: number) => {
  const scores = trace.scores.map((score, slot) => slot === blocked ? -Infinity : score);
  const max = Math.max(...scores), exponentials = scores.map(score => Math.exp(score - max));
  const total = exponentials.reduce((sum, mass) => sum + mass, 0);
  close(await read('[data-maximum]'), max);
  let displayedTotal = 0;
  for (let slot = 0; slot < 3; slot++) {
    const row = page.locator(`[data-normalize-slot="${slot}"]`);
    assert.equal(await row.locator('[data-normalize-score]').innerText(), slot === blocked ? '−∞' : trace.scores[slot].toFixed(3));
    close(textNumber(await row.locator('[data-normalize-mass]').innerText()), exponentials[slot]);
    const share = textNumber(await row.locator('[data-normalize-share]').innerText());
    close(share, 100 * exponentials[slot] / total, .051);
    displayedTotal += share;
  }
  close(displayedTotal, 100, .11);
};
const assertCarry = async (trace: ReturnType<typeof learnedAttentionForward>, slot: number) => {
  for (let value = 0; value < 3; value++) {
    assert.equal(await read(`[data-value-coordinate="${value}"]`), trace.values[slot][value]);
    close(await read(`[data-contribution="${value}"]`), 100 * trace.weights[slot] * trace.values[slot][value], .051);
    close(textNumber((await page.locator(`[data-mixed-output="${value}"]`).innerText()).replace('=', '')), 100 * trace.probabilities[value], .051);
    const pieces = await page.locator('.ar-output-shape').nth(value).locator('.ar-output-addition>span').allInnerTexts();
    for (let source = 0; source < 3; source++) close(textNumber(pieces[source].replace('+', '')), 100 * trace.weights[source] * trace.values[source][value], .051);
  }
};

try {
  const learned = trainAttentionUpdates(createAttentionTraining(), 40);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(base); await page.reload(); await page.locator('.la-demo').waitFor();
    assert.equal(await updates(), 0);
    await page.getByRole('button', { name: 'Train 40 updates', exact: false }).click();
    assert.equal(await updates(), 40);
    await page.locator('.ar-walkthrough>summary').click();
    const scene = structuredClone(ATTENTION_HELD_OUT_EXAMPLES[1]);
    let trace = learnedAttentionForward(learned.model, scene);
    await assertScore(trace, trace.targetSlot);
    const requestedColor = await page.getByLabel('Question color in route walkthrough').inputValue();
    const query = await page.locator('[data-query-coordinate]').allInnerTexts();
    await page.getByRole('button', { name: 'Inspect coral source', exact: true }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('button', { name: 'Inspect coral source', exact: true }).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByLabel('Question color in route walkthrough').inputValue(), requestedColor, 'inspection does not change the question');
    assert.deepEqual(await page.locator('[data-query-coordinate]').allInnerTexts(), query);
    await assertScore(trace, 0);
    assert.ok((await page.locator('[data-product]').allInnerTexts()).some(text => text.startsWith('−')), 'the nonmatching route preserves negative products');
    await frame('signed-score', width);
    await stage(2); await assertShare(trace); await frame('normalized-share', width);
    await stage(3); await assertCarry(trace, 0); await frame('carried-shape', width);
    await page.getByRole('button', { name: 'Inspect mint source', exact: true }).click();
    const routingBeforeSwap = await page.locator('.la-route-weight').allInnerTexts();
    const mainOutputBeforeSwap = await page.locator('.la-output-row output').allInnerTexts();
    await page.getByRole('button', { name: 'Swap shapes, keep these routes', exact: false }).click();
    [scene.tokens[trace.targetSlot].value, scene.tokens[(trace.targetSlot + 1) % 3].value] = [scene.tokens[(trace.targetSlot + 1) % 3].value, scene.tokens[trace.targetSlot].value];
    trace = learnedAttentionForward(learned.model, scene);
    await assertCarry(trace, 1);
    assert.deepEqual(await page.locator('.la-route-weight').allInnerTexts(), routingBeforeSwap);
    assert.notDeepEqual(await page.locator('.la-output-row output').allInnerTexts(), mainOutputBeforeSwap);
    assert.equal(await updates(), 40);
    await stage(1);
    const fixedKey = await page.locator('[data-key-coordinate]').allInnerTexts();
    await page.getByLabel('Question color in route walkthrough').selectOption('2');
    scene.query = 2; trace = learnedAttentionForward(learned.model, scene);
    assert.deepEqual(await page.locator('[data-key-coordinate]').allInnerTexts(), fixedKey, 'asking keeps learned keys fixed');
    assert.equal(await page.getByRole('button', { name: 'Inspect mint source', exact: true }).getAttribute('aria-pressed'), 'true', 'asking does not move the inspected source');
    await assertScore(trace, 1);
    assert.equal(await updates(), 40);
    await page.locator('.la-interventions>summary').click();
    await page.getByRole('button', { name: 'Block requested route', exact: true }).click();
    trace = learnedAttentionForward(learned.model, scene, { blockedSlot: trace.targetSlot });
    await stage(2); await assertShare(trace, trace.targetSlot);
    await page.getByRole('button', { name: 'Inspect lilac source', exact: true }).click();
    assert.equal(await read('[data-selected-share]'), 0);
    await stage(3); await assertCarry(trace, trace.targetSlot);
    assert.equal(await page.getByRole('button', { name: 'Restore routes and swap shapes', exact: false }).count(), 1);
    await page.getByRole('button', { name: 'Restore routes and swap shapes', exact: false }).click();
    assert.equal(await page.locator('.la-source-row .is-blocked').count(), 0);
    await page.locator('.la-before-after button').first().click();
    assert.equal(await page.locator('.ar-frozen').innerText(), 'Initial weights');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    assert.equal(await updates(), 0);
    assert.equal(await page.getByRole('button', { name: 'Animate numbers', exact: true }).count(), 0, 'reduced motion uses manual steps');
    assert.equal(await page.locator('.ar-reduced').isVisible(), true);
    checks.push(`${width}px: real products/score; keyboard inspection preserves query; all-source softmax; full selected and other contributions; frozen-key query changes; same-route value swaps; blocked route and restore; before/reset; reduced motion; no overflow; selected calculation plus controls fit in 844px`);
  }

  await context.close();
  const motion = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  await motion.route('**/api/**', route => { requests.push(route.request().url()); return route.abort('blockedbyclient'); });
  const animated = await motion.newPage();
  animated.on('pageerror', error => errors.push(error.message));
  await animated.goto(base); await animated.locator('.la-demo').waitFor();
  await animated.getByRole('button', { name: 'Train 40 updates', exact: false }).click();
  await animated.locator('.ar-walkthrough>summary').click();
  const startAnimation = async () => {
    await animated.locator('.ar-panel').evaluate(element => element.scrollIntoView({ block: 'start' }));
    await animated.getByRole('button', { name: 'Animate numbers', exact: true }).click();
    assert.equal(await animated.locator('.ar-panel').getAttribute('data-moving'), 'true');
    await animated.waitForFunction(() => Number(document.querySelector('.ar-panel')?.getAttribute('data-progress')) > .12);
  };
  const assertEndpoint = async (routeId: string, target: string) => {
    const result = await animated.evaluate(({ routeId, target }) => {
      const panel = document.querySelector('.ar-panel')!.getBoundingClientRect();
      const route = document.querySelector(`[data-number-route="${routeId}"]`)!;
      const end = document.querySelector(target)!.getBoundingClientRect();
      return { routeX: Number(route.getAttribute('data-to-x')), routeY: Number(route.getAttribute('data-to-y')), targetX: end.left + end.width / 2 - panel.left, targetY: end.top + end.height / 2 - panel.top };
    }, { routeId, target });
    close(result.routeX, result.targetX, 2); close(result.routeY, result.targetY, 2);
  };
  await startAnimation();
  await assertEndpoint('product-0', '[data-sum-term="0"]');
  await assertEndpoint('product-1', '[data-sum-term="1"]');
  const actorPosition = async () => animated.locator('[data-number-route="product-0"] .ar-transport-number').getAttribute('transform');
  const firstPosition = await actorPosition();
  await animated.waitForTimeout(400);
  assert.notEqual(await actorPosition(), firstPosition, 'the actual product travels toward its sum term');
  await animated.getByRole('button', { name: 'Pause numbers', exact: true }).click();
  const paused = await animated.locator('.ar-panel').getAttribute('data-progress');
  await animated.waitForTimeout(150);
  assert.equal(await animated.locator('.ar-panel').getAttribute('data-progress'), paused, 'pause freezes the numeric handoff');
  await animated.locator('.ar-panel').screenshot({ path: `${output}/products-converging-390.jpg`, type: 'jpeg', quality: 85 });
  await startAnimation();
  await animated.waitForFunction(() => document.querySelector('.ar-panel')?.getAttribute('data-progress') === '1.000' && document.querySelector('.ar-panel')?.getAttribute('data-moving') === 'false');
  assert.equal(await animated.locator('.ar-transport-number').count(), 0);
  assert.equal(await animated.locator('.ar-panel').getAttribute('data-moving'), 'false', 'the animation ends after one pass');
  await animated.waitForTimeout(200);
  assert.equal(await animated.locator('.ar-transport-number').count(), 0, 'numbers do not loop');
  await assertEndpoint('score', '[data-strip-score]');
  await animated.getByRole('button', { name: '1 Score', exact: true }).click();
  await animated.waitForFunction(() => Number(document.querySelector('.ar-panel')?.getAttribute('data-progress')) > .5);
  await animated.getByRole('button', { name: 'Next: share', exact: false }).click();
  assert.ok(Number(await animated.locator('.ar-panel').getAttribute('data-progress')) < .2, 'switching stages during playback starts the new handoff at its source');
  await animated.waitForFunction(() => Number(document.querySelector('.ar-panel')?.getAttribute('data-progress')) > .15);
  await assertEndpoint('score-to-row', '[data-normalize-slot="1"] [data-normalize-score]');
  assert.equal(await animated.locator('[data-number-route="score-to-row"] .ar-transport-number').getAttribute('data-label'), learnedAttentionForward(learned.model, ATTENTION_HELD_OUT_EXAMPLES[1]).scores[1].toFixed(3));
  await animated.getByRole('button', { name: 'Pause numbers', exact: true }).click();
  await animated.locator('.ar-panel').screenshot({ path: `${output}/score-feeds-normalization-390.jpg`, type: 'jpeg', quality: 85 });
  await animated.getByRole('button', { name: 'Next: carry', exact: false }).click();
  await animated.waitForFunction(() => Number(document.querySelector('.ar-panel')?.getAttribute('data-progress')) > .18);
  await assertEndpoint('share-to-value', '[data-contribution="0"]');
  await assertEndpoint('value-to-output', '[data-output-route="1"][data-output-value="0"]');
  assert.equal(await animated.locator('[data-number-route="share-to-value"] .ar-transport-number').getAttribute('data-label'), '99.1%');
  await animated.getByRole('button', { name: 'Pause numbers', exact: true }).click();
  await animated.locator('.ar-panel').screenshot({ path: `${output}/share-reaches-shape-390.jpg`, type: 'jpeg', quality: 85 });
  await startAnimation();
  await animated.locator('.ar-walkthrough>summary').click();
  await animated.waitForFunction(() => document.querySelector('.ar-panel')?.getAttribute('data-moving') === 'false');
  assert.equal(await animated.locator('.ar-panel').getAttribute('data-progress'), '1.000', 'closing completes the static calculation');
  await animated.locator('.ar-walkthrough>summary').click();
  await startAnimation();
  await animated.evaluate(() => scrollTo(0, 0));
  await animated.waitForFunction(() => document.querySelector('.ar-panel')?.getAttribute('data-moving') === 'false');
  await startAnimation();
  await animated.emulateMedia({ reducedMotion: 'reduce' });
  await animated.getByText('Reduced motion · use the steps', { exact: true }).waitFor();
  assert.equal(await animated.locator('.ar-panel').getAttribute('data-moving'), 'false', 'a changed motion preference completes the static equivalent');
  assert.equal(await animated.locator('.ar-panel').getAttribute('data-progress'), '1.000');
  assert.equal(await animated.locator('.ar-transport-number').count(), 0);
  await motion.close();
  assert.deepEqual(errors, []); assert.deepEqual(requests, []);
  checks.push('Continuity: persistent score/share/carried value across stages; product actors converge to actual sum terms; scaled score returns to strip and feeds the actual selected normalization row; actual share reaches the correct value and output channel. One-shot completion and no loops verified; pause freezes progress; close/offscreen/reduced preference complete the static equivalent. No runtime errors or API calls.');
  await writeFile(`${output}/result.json`, JSON.stringify({ base, checks, errors, apiRequests: requests }, null, 2));
  console.log(JSON.stringify({ output, checks, errors, apiRequests: requests }, null, 2));
} finally { await browser.close(); }
