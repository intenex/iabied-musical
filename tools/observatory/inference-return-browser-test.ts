/** Manual local QA: source excursions retain a private, memory-only experiment. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { INFERENCE_BRIDGE_CASES } from '../../src/observatory/inference-bridge-model.ts';

const base = process.env.OBSERVATORY_QA_BASE ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/thirtyfifth-continuity-build';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', args: [NO_APP_COPY] });
const errors: string[] = [], checks: string[] = [], blocked: string[] = [];
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const origin = new URL(base).origin;
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || url.pathname.startsWith('/api/') || request.method() !== 'GET') {
      blocked.push(request.url()); return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  for (const width of (process.env.INFERENCE_RETURN_QA_PART === 'optional' ? [] : [1440, 390, 320])) {
    await page.setViewportSize({ width, height: 844 });
    for (const exercise of INFERENCE_BRIDGE_CASES) {
      await page.goto(`${base}#/map`);
      const exerciseDisclosure=page.locator('.ob-inference-optional:has(.ib-bridge)');
      await exerciseDisclosure.waitFor({state:'attached'});
      if(!await exerciseDisclosure.evaluate((e:HTMLDetailsElement)=>e.open)) await exerciseDisclosure.locator(':scope > summary').click();
      const bridge = page.locator('.ib-bridge');
      await bridge.waitFor();
      const storage = await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
      await bridge.getByRole('button', { name: exercise.tab, exact: true }).click();
      await bridge.locator('.ib-plank-choices button').nth(1).click();
      await bridge.getByRole('button', { name: exercise.condition.changed }).click();
      const before = await bridge.locator('.ib-feedback').innerText();
      await bridge.locator('.ib-depth > summary').click();
      const source = bridge.locator('[data-inference-dossier]');
      await source.focus(); await page.keyboard.press('Enter');
      await page.waitForURL(`**/#/research/${exercise.nextStudy}`);
      await page.locator('.ob-dossier h1').waitFor();
      await bridge.waitFor({ state: 'detached' });
      await page.goBack(); await bridge.waitFor();
      await page.waitForFunction(() => document.activeElement?.hasAttribute('data-inference-dossier'));
      assert.equal(await bridge.getAttribute('data-case'), exercise.id);
      assert.equal(await bridge.locator('.ib-plank-choices button').nth(1).getAttribute('aria-pressed'), 'true');
      assert.equal(await bridge.getByRole('button', { name: exercise.condition.changed }).getAttribute('aria-pressed'), 'true');
      assert.equal(await bridge.locator('.ib-feedback').innerText(), before);
      assert.equal(await bridge.locator('.ib-depth').evaluate((e: HTMLDetailsElement) => e.open), true);
      const box = await source.boundingBox(); assert.ok(box && box.y >= 0 && box.y + box.height <= 844);
      assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])), storage);
      assert.equal(new URL(page.url()).hash, '#/map', 'No choices are encoded in the URL');
      if (exercise.id === 'goal-transfer') await page.screenshot({ path: `${output}/return-${width}.jpg`, quality: 72 });
      // Restored choices retain their keyboard return target and can still be changed.
      await bridge.getByRole('button', { name: '↑ Try another inference', exact: true }).click();
      assert.equal(await bridge.locator('.ib-plank-choices button').nth(1).evaluate(e => e === document.activeElement), true);
      await bridge.getByRole('button', { name: /Reset this case/ }).click();
      assert.equal(await bridge.getAttribute('data-verdict'), 'pending');
      checks.push(`${width}px ${exercise.id}: choice/condition/disclosure/feedback/focus restored; reset and storage unchanged`);
    }
  }
  // An optional bridge within a claim must reopen its ancestors, preserving route context.
  await page.goto(`${base}#/map/generalization?journey=tests-and-trust&stop=layered-control`);
  await page.locator('.ob-inference-optional:has(.ib-bridge) > summary').click();
  await page.locator('.ib-plank-choices button').first().click();
  await page.locator('.ib-depth > summary').click();
  await page.locator('[data-inference-dossier]').click();
  await page.waitForURL('**/#/research/goal-misgeneralization?journey=tests-and-trust&stop=layered-control');
  await page.locator('.ob-dossier h1').waitFor();
  await page.locator('.ib-bridge').waitFor({ state: 'detached' });
  await page.goBack();
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-inference-dossier'));
  assert.equal(await page.locator('.ob-inference-optional:has(.ib-bridge)').evaluate((e: HTMLDetailsElement) => e.open), true);
  assert.equal(await page.locator('.ib-bridge').getAttribute('data-verdict'), 'bounded');
  await page.reload();
  await page.locator('.ib-bridge').waitFor({ state: 'attached' });
  assert.equal(await page.locator('.ib-bridge').getAttribute('data-verdict'), 'pending', 'Reload clears private temporary state');
  checks.push('Optional claim disclosure and trail context restore; reload clears experiment');
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/receipt.json`, JSON.stringify({ base, checks, errors, blocked }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, blocked }));
  await context.close();
} finally { await browser.close(); }
