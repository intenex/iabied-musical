/** Manual local evidence: click only the natural action; never scroll a diagram into view. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Locator } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { BP_PARAMETERS, backpropTrace, backpropUpdate, initialBackpropNetwork } from '../../src/observatory/neural/backprop-model.ts';
import { backpropForwardRoute } from '../../src/observatory/neural/BackpropFocusModel.ts';

const base = process.env.OBSERVATORY_BACKPROP_URL ?? 'http://127.0.0.1:5188/explore/#/learn/training';
const output = process.env.BACKPROP_CONTINUITY_OUT ?? 'out/observatory-qa/thirtyfirst-backprop-build';
const initial = initialBackpropNetwork(), before = backpropTrace(initial);
const errors: string[] = [], blockedWrites: string[] = [], evidence: unknown[] = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  for (const width of [1440, 390, 320]) {
    const height = width === 1440 ? 1000 : 844;
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    await context.route('**/api/**', route => {
      if (route.request().method() !== 'GET') blockedWrites.push(route.request().url());
      return route.request().method() === 'GET' ? route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' }) : route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    const demo = page.locator('.bp-demo');
    await demo.waitFor({ state: 'attached' });
    const outer = page.locator('details').filter({ has: demo }).first();
    if (!(await outer.getAttribute('open'))) await outer.locator(':scope > summary').click();
    const storageBefore = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
    const visible = async (locator: Locator, name: string) => {
      const box = await locator.boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= height + 1 && box.x >= 0 && box.x + box.width <= width + 1, `${width}px ${name} must be visible after the natural action: ${JSON.stringify(box)}`);
      return box;
    };
    const compareValues = async (parameter: typeof BP_PARAMETERS[number]['id'], rate: number, state: 'Before' | 'After' | 'Proposed') => {
      assert.equal(await demo.locator('.bp-forward-focus').getAttribute('data-forward-state'), state);
      const route = backpropForwardRoute(state === 'Before' ? initial : backpropUpdate(initial, parameter, rate), parameter);
      for (const node of route) {
        const element = demo.locator(`[data-computation="${node.id}"] output`);
        assert.equal(await element.innerText(), node.value.toFixed(node.places));
        assert.ok(Math.abs(Number(await element.getAttribute('data-value')) - node.value) < 1e-12, 'The displayed route uses unrounded model values (allowing runtime transcendental rounding)');
      }
    };
    for (let phase = 1; phase <= 3; phase++) {
      await demo.locator('.bp-next-action button').click();
      assert.equal(await demo.getAttribute('data-phase'), String(phase));
      const local = demo.locator(phase === 1 ? '[data-testid="bp-local-mismatch"]' : phase === 2 ? '[data-testid="bp-local-score"]' : '[data-testid="bp-local-gradient"]');
      const box = await visible(local, `new stage ${phase} loss slope`);
      const action = phase < 3 ? demo.locator('.bp-next-action button') : demo.getByRole('radio', { name: 'Decrease w₁₁', exact: true });
      const actionBox = await visible(action, `stage ${phase} next action`);
      evidence.push({ width, phase, value: await local.innerText(), local: box, action: actionBox });
      if (phase === 2) await page.screenshot({ path: `${output}/after-route-${width}.png` });
    }
    assert.ok(Math.abs(Number(await demo.getByTestId('backprop-gradient').innerText()) - before.gradients.w11) < .00005);
    await demo.getByRole('radio', { name: 'Decrease w₁₁', exact: true }).check();
    await demo.getByRole('button', { name: 'Check my direction', exact: false }).click();
    await compareValues('w11', 16, 'Proposed');
    await demo.getByRole('button', { name: 'Zero · 0', exact: true }).click();
    await compareValues('w11', 0, 'Proposed');
    assert.match(await demo.locator('.bp-outcome').innerText(), /zero step changes nothing/);
    await demo.getByRole('button', { name: 'Large · 128', exact: true }).click();
    await compareValues('w11', 128, 'Proposed');
    assert.match(await demo.locator('.bp-outcome').innerText(), /makes the loss worse/);
    await demo.getByRole('button', { name: '16', exact: true }).click();
    await demo.getByRole('button', { name: 'Apply one update to w₁₁', exact: false }).click();
    await compareValues('w11', 16, 'After');
    const appliedValues = [];
    for (const node of backpropForwardRoute(backpropUpdate(initial, 'w11', 16), 'w11')) appliedValues.push({ id: node.id, box: await visible(demo.locator(`[data-computation="${node.id}"] output`), `applied ${node.id} computation`) });
    evidence.push({ width, phase: 'applied', values: appliedValues, button: await visible(demo.getByRole('button', { name: 'One update applied', exact: false }), 'applied action') });
    await page.screenshot({ path: `${output}/after-apply-${width}.png` });
    for (const state of ['Before', 'After', 'Before', 'After'] as const) {
      await demo.getByRole('button', { name: `${state} update`, exact: true }).click();
      await compareValues('w11', 16, state);
      const values = [];
      for (const node of backpropForwardRoute(initial, 'w11')) values.push({ id: node.id, box: await visible(demo.locator(`[data-computation="${node.id}"] output`), `${state} ${node.id} computation`) });
      evidence.push({ width, phase: state, values, button: await visible(demo.getByRole('button', { name: `${state} update`, exact: true }), `${state} comparison action`) });
      if (state === 'Before') await page.screenshot({ path: `${output}/compare-before-${width}.png` });
    }
    const overflow = await page.evaluate(() => ({ body: document.body.scrollWidth, document: document.documentElement.scrollWidth }));
    assert.ok(overflow.body <= width + 1 && overflow.document <= width + 1, `No horizontal overflow at ${width}: ${JSON.stringify(overflow)}`);
    const reduced = await demo.locator('.bp-focus *').evaluateAll(elements => elements.every(element => getComputedStyle(element).animationName === 'none' && getComputedStyle(element).transitionDuration === '0s'));
    assert.ok(reduced, 'Reduced motion removes route animation and transitions');
    await demo.getByRole('button', { name: 'Reset experiment', exact: true }).click();
    assert.equal(await demo.getAttribute('data-phase'), '0');
    assert.equal(await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage)))), storageBefore);
    if (width === 1440) {
      for (const parameter of BP_PARAMETERS) {
        await demo.getByLabel('Follow an adjustable number').selectOption(parameter.id);
        for (let i = 0; i < 3; i++) { const button = demo.locator('.bp-next-action button'); await button.focus(); await button.press('Enter'); }
        assert.ok(Math.abs(Number(await demo.getByTestId('bp-local-gradient').innerText()) - before.gradients[parameter.id]) < .00005);
        const direction = before.gradients[parameter.id] > 0 ? 'Decrease' : 'Increase';
        const radio = demo.getByRole('radio', { name: `${direction} ${parameter.name}`, exact: true });
        await radio.focus(); await radio.press('Space');
        await demo.getByRole('button', { name: 'Check my direction', exact: false }).press('Enter');
        await compareValues(parameter.id, 16, 'Proposed');
        await demo.getByRole('button', { name: `Apply one update to ${parameter.name}`, exact: false }).press('Enter');
        await compareValues(parameter.id, 16, 'After');
      }
    }
    await context.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blockedWrites, []);
  await writeFile(`${output}/continuity-receipt.json`, JSON.stringify({ base, viewports: ['1440×1000', '390×844', '320×844'], method: 'Natural locator pointer clicks; no diagram scrolls, scrollIntoView or programmatic window scrolling before visibility assertions. Keyboard route and all nine coordinate updates checked on desktop.', evidence, errors, blockedWrites, paidCalls: 0 }, null, 2));
  console.log(JSON.stringify({ passed: true, naturalObservations: evidence.length, errors, blockedWrites, output }, null, 2));
} finally { await browser.close(); }
