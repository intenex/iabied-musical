/** Manual local Text Loop QA. Optional temporary harness supports testing before route integration. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const output = new URL('../../out/observatory-qa/text-loop/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const harness = process.env.TEXT_LOOP_QA_HARNESS === '1';
const base = process.env.TEXT_LOOP_QA_URL ?? (harness ? 'http://127.0.0.1:5188/out/observatory-qa/text-loop/harness.html' : 'http://127.0.0.1:5188/explore/#/learn/text-loop');
if (harness) {
  await writeFile(`${output}/harness.html`, '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local Text Loop QA</title></head><body><div id="text-loop-harness"></div><script type="module" src="./harness.tsx"></script></body></html>');
  await writeFile(`${output}/harness.tsx`, "import React from 'react'; import {createRoot} from 'react-dom/client'; import {TextLoopDemo} from '/src/observatory/neural/TextLoopDemo.tsx'; import '/src/observatory/observatory.css'; createRoot(document.getElementById('text-loop-harness')!).render(<main className='ob-main ob-room'><TextLoopDemo/></main>);");
}
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce' });
const apiRequests: string[] = [];
await context.route('**/api/**', route => { apiRequests.push(route.request().url()); return route.abort('blockedbyclient'); });
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', error => errors.push(error.message));
const checks: string[] = [];
const updateCount = async () => Number((await page.locator('.tl-live-prediction>span').innerText()).split(' / ')[0]);
async function fits(width: number) {
  const size = await page.evaluate(() => ({ body: document.body.scrollWidth, document: document.documentElement.scrollWidth }));
  assert.ok(size.body <= width + 1 && size.document <= width + 1, `${width}px document fits: ${JSON.stringify(size)}`);
}

try {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto(base);
    await page.reload();
    await page.locator('.tl-demo').waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await fits(width);
    assert.equal(await updateCount(), 0);
    assert.equal(await page.locator('.tl-output-stage>.tl-probabilities>button').count(), 5);
    const action = await page.getByRole('button', { name: 'Train the model', exact: false }).boundingBox();
    assert.ok(action && action.height >= 44, 'first training move is touch-sized');
    assert.ok(action && action.y + action.height < 1000, `${width}px complete chapter exposes its first training action before 1000px`);
    await page.screenshot({ path: `${output}/chapter-firstfold-${width}.png` });
    await page.locator('.tl-demo').screenshot({ path: `${output}/initial-${width}.png` });
    await page.getByRole('button', { name: 'One update', exact: true }).click();
    assert.equal(await updateCount(), 1);
    assert.equal(await page.locator('.tl-candidate-reader>div>p strong').innerText(), '3 / 4');
    const initialLoss = Number(await page.locator('.tl-measurements>div').first().locator('strong').innerText());
    await page.getByRole('button', { name: 'Train the model', exact: false }).click();
    await page.waitForFunction(() => Number(document.querySelector('.tl-live-prediction>span')!.textContent!.split(' / ')[0]) >= 300);
    await page.getByRole('button', { name: 'Pause training', exact: false }).click();
    const paused = await updateCount();
    await page.waitForTimeout(250);
    assert.equal(await updateCount(), paused, 'pausing stops all training updates');
    const learnedLoss = Number(await page.locator('.tl-measurements>div').first().locator('strong').innerText());
    assert.ok(learnedLoss < initialLoss * .25);
    await page.locator('.tl-prompts').getByRole('button', { name: 'the blue', exact: true }).click();
    assert.equal(await page.locator('.tl-candidate-reader>div>p strong').innerText(), '3 / 4');
    assert.ok((await page.locator('.tl-candidate-reader h4').innerText()).startsWith('“bird”'));
    await page.getByRole('button', { name: /Inspect context token 1:/ }).click();
    await page.getByRole('button', { name: /Inspect hidden unit 8,/ }).click();
    assert.ok((await page.locator('.tl-contribution>span').innerText()).includes('the → unit h8'));
    const frozenVector = await page.locator('.tl-embedding').innerText();
    const frozenScores = await page.locator('.tl-measurements').innerText();
    await page.getByRole('button', { name: 'Generate with frozen weights', exact: false }).click();
    assert.equal(await page.locator('.tl-mode-label').textContent(), `Weights frozen after ${paused} updates`);
    await page.getByRole('button', { name: 'Add next token', exact: false }).click();
    assert.equal(await page.locator('.tl-generated-chips>.is-generated').count(), 1);
    assert.equal(await page.locator('.tl-generated-chips>.in-context').count(), 2);
    assert.ok((await page.locator('.tl-context-tokens button').first().innerText()).startsWith('blue'));
    for (let step = 0; step < 12 && await page.getByRole('button', { name: 'Add next token', exact: false }).count(); step++) await page.getByRole('button', { name: 'Add next token', exact: false }).click();
    assert.equal(await page.getByRole('button', { name: 'Sentence ended', exact: false }).isDisabled(), true);
    await page.getByRole('button', { name: 'Train the weights', exact: false }).click();
    await page.locator('.tl-prompts').getByRole('button', { name: 'the blue', exact: true }).click();
    await page.getByRole('button', { name: /Inspect context token 1:/ }).click();
    assert.equal(await updateCount(), paused);
    assert.equal(await page.locator('.tl-embedding').innerText(), frozenVector);
    assert.equal(await page.locator('.tl-measurements').innerText(), frozenScores);
    await page.locator('.tl-details > summary').filter({ hasText: 'Open the mechanism' }).click();
    assert.equal(await page.locator('.tl-corpus li').count(), 6);
    assert.equal(await page.locator('.tl-heldout li').count(), 2);
    assert.ok((await page.locator('.tl-measurements>p').innerText()).includes('only two withheld sentences'));
    await page.locator('.tl-sources>summary').click();
    assert.equal(await page.locator('.tl-sources a[href^="https://"]').count(), 3);
    await fits(width);
    await page.locator('.tl-graphic').screenshot({ path: `${output}/trained-graphic-${width}.png` });
    await page.locator('.tl-mechanism select').selectOption('0');
    assert.equal(await page.locator('.tl-context-tokens button').filter({ hasText: 'start' }).count(), 2);
    assert.ok((await page.locator('.tl-candidate-reader h4').innerText()).startsWith('“the”'));
    await page.getByRole('button', { name: 'Generate with frozen weights', exact: false }).click();
    assert.equal(await page.locator('.tl-generated-chips>span').count(), 0, 'a start-padded example can generate from an empty sentence');
    await page.getByRole('button', { name: 'Add next token', exact: false }).click();
    assert.equal(await page.locator('.tl-generated-chips>.is-generated').count(), 1);
    assert.equal(await page.locator('.tl-generated-chips>.is-prompt').count(), 0);
    await page.getByRole('button', { name: 'Train the weights', exact: false }).click();
    await page.getByRole('button', { name: 'Reset weights', exact: false }).click();
    assert.equal(await updateCount(), 0);
    assert.equal(await page.locator('.tl-measurements>div').first().locator('strong').innerText(), '2.494');
    checks.push(`${width}px: touch controls; five visible candidates; true learning/pause; observed counts; selected ID/vector/contribution; frozen generation and feedback through end; corpus/source/scope disclosures; no overflow`);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(apiRequests, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ checks, errors, apiRequests, base, harness }, null, 2));
  console.log(JSON.stringify({ checks, errors, apiRequests, output, base, harness }, null, 2));
} finally {
  await context.close();
  await browser.close();
}
