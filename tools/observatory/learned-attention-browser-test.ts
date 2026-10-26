/** Manual local QA; an optional isolated harness avoids changing shared routes. No hosted job. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const output = new URL('../../out/observatory-qa/learned-attention/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const harness = process.env.LEARNED_ATTENTION_QA_HARNESS === '1';
const base = process.env.LEARNED_ATTENTION_QA_URL ?? (harness ? 'http://127.0.0.1:5188/out/observatory-qa/learned-attention/harness.html' : 'http://127.0.0.1:5188/explore/#/learn/attention');
if (harness) {
  await writeFile(`${output}/harness.html`, '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local learned attention QA</title><style>body{margin:0;background:#0b1b22}main{max-width:1000px;margin:0 auto;padding:24px 16px}</style></head><body><div id="learned-attention-harness"></div><script type="module" src="./harness.tsx"></script></body></html>');
  await writeFile(`${output}/harness.tsx`, "import React from 'react';import {createRoot} from 'react-dom/client';import {LearnedAttentionDemo} from '/src/observatory/neural/LearnedAttentionDemo.tsx';import '/src/observatory/observatory.css';createRoot(document.getElementById('learned-attention-harness')!).render(<main><LearnedAttentionDemo/></main>);");
}
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'no-preference' });
const apiRequests: string[] = [], errors: string[] = [], checks: string[] = [];
await context.route('**/api/**', route => { apiRequests.push(route.request().url()); return route.abort('blockedbyclient'); });
const page = await context.newPage();
page.setDefaultTimeout(12000);
page.on('pageerror', error => errors.push(error.message));
const updates = async () => Number((await page.locator('.la-update-count').innerText()).split(' / ')[0]);
const prediction = async () => page.locator('.la-output-row .is-predicted>span').innerText();
const requestedProbability = async () => Number((await page.locator('.la-before-after button').last().locator('strong').innerText()).replace('%', ''));
const assertShapeDestinations = async () => {
  const data = await page.evaluate(() => ({
    sources: Array.from(document.querySelectorAll<HTMLElement>('[data-source-slot]')).map(source => ({ slot: Number(source.dataset.sourceSlot), shape: Number(source.dataset.sourceShape), share: Number(source.querySelector<HTMLElement>('[data-source-share]')!.dataset.sourceShare) })),
    routes: Array.from(document.querySelectorAll<SVGGElement>('[data-flow-route]')).map(route => ({ slot: Number(route.dataset.flowRoute), shape: Number(route.dataset.routeShape), amount: Number(route.dataset.routeAmount), path: route.querySelector('.asf-route-share')!.getAttribute('d'), width: Number(route.querySelector('.asf-route-share')!.getAttribute('stroke-width')) })),
    output: Array.from(document.querySelectorAll<HTMLElement>('[data-output-amount]')).map(output => Number(output.dataset.outputAmount)),
  }));
  for (const source of data.sources) {
    const route = data.routes.find(route => route.slot === source.slot)!;
    assert.equal(route.shape, source.shape);
    assert.equal(route.amount, source.share);
    assert.ok(route.path!.endsWith(`${100 + source.shape * 200} 150`), 'the route ends at the actual shape tray');
    assert.ok(Math.abs(route.width - route.amount * 23) < 1e-12);
    assert.equal(data.output[source.shape], route.amount);
  }
};
const luminance = (color: string) => {
  const channels = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
};
const fits = async (width: number) => {
  const dimensions = await page.evaluate(() => ({ body: document.body.scrollWidth, document: document.documentElement.scrollWidth }));
  assert.ok(dimensions.body <= width + 1 && dimensions.document <= width + 1, `${width}px fits: ${JSON.stringify(dimensions)}`);
};
try {
  for (const width of [1440, 768, 390, 320]) {
    console.log(`Learned attention QA: ${width}px`);
    await page.setViewportSize({ width, height: 844 });
    await page.goto(base);
    await page.reload();
    await page.locator('.la-demo').waitFor();
    assert.equal(await updates(), 0);
    assert.equal(await page.locator('.la-source-row button').count(), 0, 'source tags and values are distinct from the question controls');
    await assertShapeDestinations();
    const initial = await page.locator('.la-source-row').innerText();
    const initialPrediction = await prediction();
    const action = await page.getByRole('button', { name: 'Train 40 updates' }).boundingBox();
    assert.ok(action && action.height >= 44 && action.y + action.height < 1000, `${width}px first action is visible and touch-sized`);
    await page.getByRole('button', { name: 'Train 40 updates' }).hover();
    const hoverColors = await page.locator('.la-primary').evaluate(button => {
      const style = getComputedStyle(button);
      return { foreground: style.color, background: style.backgroundColor };
    });
    const foreground = luminance(hoverColors.foreground), background = luminance(hoverColors.background);
    const hoverContrast = (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
    assert.ok(hoverContrast >= 4.5, `primary training hover has readable text contrast: ${hoverContrast}`);
    await page.mouse.move(0, 0);
    for (const source of await page.locator('.asf-ask-options button').all()) {
      const box = await source.boundingBox(); assert.ok(box && box.width >= 44 && box.height >= 44);
    }
    await fits(width);
    await page.screenshot({ path: `${output}/firstfold-${width}.png` });
    await page.locator('.la-demo').screenshot({ path: `${output}/initial-${width}.png` });
    console.log(`${width}px: initial scene captured; train and intervene`);
    await page.getByRole('button', { name: 'Train 40 updates' }).click();
    assert.equal(await updates(), 40);
    await page.waitForFunction(() => { const toolbar = document.querySelector('.la-toolbar')!.getBoundingClientRect(); return toolbar.top >= 0 && toolbar.top < 20; });
    assert.equal(await page.locator('.la-primary').evaluate(button => button === document.activeElement), true, 'revealing the calculation preserves button focus');
    for (const height of [844, 900]) {
      await page.setViewportSize({ width, height });
      const visible = await page.evaluate(() => Array.from(document.querySelectorAll('.la-toolbar,.la-question,.la-source-row,.la-routing,.la-output-row,.la-scene-result')).map(element => ({ selector: element.getAttribute('class'), top: element.getBoundingClientRect().top, bottom: element.getBoundingClientRect().bottom })));
      assert.ok(visible.every(box => box.top >= 0 && box.bottom <= height - 6), `${width}×${height}px shows training control, inputs, routes, prediction and consequence together: ${JSON.stringify(visible)}`);
      await page.screenshot({ path: `${output}/after-train-${width}x${height}.png` });
    }
    assert.ok(await requestedProbability() > 85);
    assert.notEqual(await prediction(), initialPrediction, 'learning changes the initially wrong prediction');
    const trainedPrediction = await prediction();
    const trainedRoutes = await page.locator('.la-route-weight').allInnerTexts();
    const exactTrainedRoutes = await page.locator('[data-source-share]').evaluateAll(elements => elements.map(element => element.getAttribute('data-source-share')));
    await page.getByRole('button', { name: 'Swap two shapes' }).click();
    assert.equal(await updates(), 40);
    assert.deepEqual(await page.locator('.la-route-weight').allInnerTexts(), trainedRoutes, 'value swaps leave learned routes unchanged');
    assert.deepEqual(await page.locator('[data-source-share]').evaluateAll(elements => elements.map(element => element.getAttribute('data-source-share'))), exactTrainedRoutes, 'value swaps preserve unrounded shares');
    await assertShapeDestinations();
    assert.notEqual(await prediction(), trainedPrediction, 'the output follows the swapped value');
    const asked = page.locator('.asf-ask-options button').first();
    await asked.focus(); await page.keyboard.press('Enter');
    assert.equal(await asked.getAttribute('aria-pressed'), 'true');
    assert.equal(await updates(), 40);
    await page.locator('.la-before-after button').first().click();
    assert.ok((await page.locator('.la-scene-result>strong').textContent())!.includes('Before training'));
    assert.equal(await page.locator('.la-change-message').innerText(), 'Showing the initial seeded weights with clean routes. No update was taken.');
    await page.locator('.la-before-after button').last().click();
    assert.equal(await page.locator('.la-change-message').innerText(), 'Showing weights from update 40 with clean routes. No update was taken.');
    await page.locator('.la-interventions>summary').click();
    await page.getByRole('button', { name: 'Block requested route' }).click();
    assert.equal(await page.locator('.la-source-row .is-blocked').count(), 1);
    assert.equal(await page.locator('.la-source-row .is-blocked').getAttribute('data-source-score'), '-Infinity');
    assert.equal(await page.locator('.la-source-row .is-blocked [data-source-share]').getAttribute('data-source-share'), '0');
    await assertShapeDestinations();
    assert.ok((await page.locator('.la-effect strong').innerText()).endsWith('→ 0.0%'));
    await page.locator('.la-before-after button').first().click();
    assert.equal(await page.locator('.la-source-row .is-blocked').count(), 0);
    assert.equal(await page.locator('.la-change-message').innerText(), 'Showing the initial seeded weights with clean routes. No update was taken.', 'switching views replaces a removed-route message');
    await page.locator('.la-before-after button').last().click();
    await page.getByRole('button', { name: 'Block requested route' }).click();
    const previouslyVisible = await prediction();
    await page.getByRole('button', { name: 'Swap two shapes' }).click();
    assert.equal(await page.locator('.la-source-row .is-blocked').count(), 0);
    const swapMessage = await page.locator('.la-change-message').innerText();
    assert.ok(swapMessage.startsWith('Clean routes restored and values swapped.'));
    assert.ok(swapMessage.includes(`Predicts ${await prediction()} (previously visible: ${previouslyVisible}).`), 'a blocked swap compares against the actually visible prediction');
    assert.ok(!swapMessage.includes('route weights stayed exactly the same'), 'restoring a masked route is not described as unchanged routing');
    await page.locator('.la-before-after button').first().click();
    assert.equal(await page.locator('.la-change-message').innerText(), 'Showing the initial seeded weights with clean routes. No update was taken.', 'switching views replaces a previous swap prediction');
    await page.locator('.la-before-after button').last().click();
    await page.getByRole('button', { name: 'Block another route' }).click();
    assert.ok(!(await page.locator('.la-effect strong').innerText()).endsWith('→ 0.0%'));
    await page.locator('.la-interventions').screenshot({ path: `${output}/route-control-${width}.png` });
    await page.getByRole('button', { name: 'Clean routes', exact: true }).click();
    assert.equal(await page.locator('.la-source-row .is-blocked').count(), 0);
    await page.getByRole('button', { name: 'Another test scene' }).click();
    assert.equal(await updates(), 40);
    await page.locator('.la-details>summary').filter({ hasText: 'Open the learned mechanism' }).click();
    assert.equal(await page.locator('.la-competing button').count(), 3);
    assert.ok((await page.locator('.la-mechanism').innerText()).includes('property of the task and architecture'));
    assert.equal(await page.locator('.la-metrics>div').last().locator('strong').innerText(), '100.0%');
    await page.locator('.la-competing button').last().click();
    await page.locator('.la-mechanism').screenshot({ path: `${output}/mechanism-${width}.png` });
    await page.locator('.la-sources>summary').click();
    assert.equal(await page.locator('.la-sources a[href^="https://"]').count(), 2);
    await fits(width);
    await page.locator('.la-scene').screenshot({ path: `${output}/trained-scene-${width}.png` });
    console.log(`${width}px: scene checks passed; play/pause/reset`);
    await page.getByRole('button', { name: 'Keep training', exact: true }).click();
    assert.equal(await page.locator('.la-change-message').innerText(), 'Each update uses only training examples to adjust query and key vectors.', 'continuous training replaces the previous no-update message');
    await page.waitForFunction(() => Number(document.querySelector('.la-update-count')!.textContent!.split(' / ')[0]) >= 48);
    await page.getByRole('button', { name: 'Pause training', exact: true }).click();
    assert.equal(await page.locator('.la-change-message').innerText(), 'Training paused. Query and key vectors stay fixed until you train again.');
    const paused = await updates(); await page.waitForTimeout(250);
    assert.equal(await updates(), paused, 'pause clears the timer');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    assert.equal(await updates(), 0);
    assert.equal(await page.locator('.la-source-row').innerText(), initial, 'reset restores exact seeded scores and scene');
    assert.equal(await prediction(), initialPrediction);
    checks.push(`${width}px: first action/touch controls/hover contrast; after Train the complete calculation and control are visible at 844/900px heights without moving focus; actual learning; unchanged routes after value swap; keyboard query; whole-scene before/current; route removal/control; measured-only scene and metrics; mechanisms/sources; pause/reset; no overflow`);
  }
  await page.getByRole('button', { name: 'Keep training', exact: true }).click();
  assert.equal(await page.locator('.la-change-message').innerText(), 'Each update uses only training examples to adjust query and key vectors.', 'starting Keep from reset replaces the untrained/reset explanation');
  await page.waitForFunction(() => document.querySelector('.la-update-count')!.textContent!.startsWith('400 /'), { timeout: 30000 });
  assert.equal(await page.getByRole('button', { name: 'Train 40 updates' }).isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Training complete' }).isDisabled(), true);
  await page.waitForTimeout(250); assert.equal(await updates(), 400);
  assert.equal(await page.locator('.la-change-message').innerText(), 'Each update uses only training examples to adjust query and key vectors.', 'continuous-training copy is also valid at the update cap');
  checks.push('Continuous training stops at 400; controls disable; reload clears all weights. No provider requests or runtime errors.');
  await page.reload(); await page.locator('.la-demo').waitFor(); assert.equal(await updates(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.getByRole('button', { name: 'Use manual updates', exact: true }).isDisabled(), true);
  assert.equal(await page.locator('.asf-replay').count(), 0);
  assert.equal(await page.locator('.asf-reduced').isVisible(), true);
  checks.push('Reduced motion keeps the complete static shape mix and manual training, without replay or continuous training.');
  assert.deepEqual(errors, []); assert.deepEqual(apiRequests, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ checks, errors, apiRequests, base, harness }, null, 2));
  console.log(JSON.stringify({ checks, errors, apiRequests, output, base, harness }, null, 2));
} catch (error) { console.error('Learned attention browser QA failed:', error); throw error; }
finally { await context.close(); await browser.close(); }
