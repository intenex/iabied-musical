/** Manual, fully local interaction check. Never contacts the guide or records progress. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { BP_PARAMETERS, backpropTrace, backpropUpdate, initialBackpropNetwork } from '../../src/observatory/neural/backprop-model.ts';

const base = process.env.OBSERVATORY_BACKPROP_URL ?? 'http://127.0.0.1:5188/explore/#/learn/training';
const output = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/backprop';
const start = initialBackpropNetwork(), before = backpropTrace(start);
const checks: string[] = [], errors: string[] = [], blockedWrites: string[] = [];
const readability: { viewport: number; graphWidth: number; graphMinFont: number; chartMinFont?: number }[] = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    await context.route('**/api/**', route => {
      if (route.request().method() !== 'GET') blockedWrites.push(route.request().url());
      return route.request().method() === 'GET'
        ? route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' })
        : route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    const demo = page.locator('.bp-demo');
    await demo.waitFor({ state: 'attached' });
    const outer = page.locator('details').filter({ has: demo }).first();
    if (await outer.count() && !(await outer.getAttribute('open'))) await outer.locator(':scope > summary').click();
    await demo.waitFor({ state: 'visible' });
    // This regression inspects the complete model; the continuity tool covers the default local view.
    const fullModel = demo.locator('.bp-full-model');
    await fullModel.locator(':scope > summary').click();
    const snapshot = () => page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
    const storageBefore = await snapshot();
    const noOverflow = async () => {
      const sizes = await page.evaluate(() => [document.body.scrollWidth, document.documentElement.scrollWidth]);
      assert.ok(sizes.every(size => size <= width + 1), `Page overflows ${width}: ${sizes}`);
      const controls = await demo.locator('button:visible, select:visible, input:visible').evaluateAll(elements => elements.map(element => ({ text: element.getAttribute('aria-label') ?? element.textContent, left: element.getBoundingClientRect().left, right: element.getBoundingClientRect().right })));
      assert.ok(controls.every(control => control.left >= -1 && control.right <= width + 1), `Control escapes ${width}: ${JSON.stringify(controls)}`);
    };
    const advance = async () => {
      for (let phase = 0; phase < 3; phase++) {
        const next = demo.locator('.bp-next-action button');
        await next.focus(); await next.press('Enter');
        assert.equal(await demo.getAttribute('data-phase'), String(phase + 1));
      }
    };
    assert.equal(await demo.getAttribute('data-phase'), '0');
    assert.equal(await demo.locator('.bp-back-edge').count(), 0);
    await demo.getByRole('button', { name: 'Follow c: output bias', exact: true }).focus();
    await demo.getByRole('button', { name: 'Follow c: output bias', exact: true }).press('Enter');
    assert.equal(await demo.getByLabel('Follow an adjustable number').inputValue(), 'c', 'Graph labels also select a parameter by keyboard');
    await demo.getByRole('button', { name: 'Reset experiment', exact: true }).click();
    assert.equal(await demo.getByTestId('backprop-output').innerText(), before.p.toFixed(3));
    assert.ok(await demo.locator('.bp-graph .bp-edge').count() >= 9, 'A connected SVG graph is rendered');
    const graphSize = await demo.locator('.bp-graph').evaluate(svg => ({ width: svg.getBoundingClientRect().width, minFont: Math.min(...Array.from(svg.querySelectorAll('text')).map(text => parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a)) }));
    assert.ok(graphSize.width >= 280 && graphSize.minFont >= 11, `Graph must remain readable at ${width}: ${JSON.stringify(graphSize)}`);
    const measured = { viewport: width, graphWidth: graphSize.width, graphMinFont: graphSize.minFont, chartMinFont: 0 };
    readability.push(measured);
    await noOverflow();
    await demo.locator('.bp-circuit-panel').screenshot({ path: `${output}/forward-${width}.png` });
    await advance();
    assert.ok(await demo.locator('.bp-back-edge').count() >= 5, 'Backwards route reaches the selected input weight');
    await demo.locator('.bp-circuit-panel').screenshot({ path: `${output}/backward-${width}.png` });
    assert.equal(await demo.locator('.bp-primary').isDisabled(), true, 'Prediction precedes reveal');
    const choice = demo.getByRole('radio', { name: width === 390 ? 'Increase w₁₁' : 'Decrease w₁₁', exact: true });
    await choice.focus(); await choice.press('Space');
    await demo.getByRole('button', { name: 'Check my direction', exact: false }).press('Enter');
    assert.equal(await demo.getAttribute('data-phase'), '4');
    assert.match(await demo.locator('.bp-direction-feedback').innerText(), width === 390 ? /Follow the sign/ : /Your direction holds/);
    assert.ok(Math.abs(Number(await demo.getByTestId('backprop-gradient').innerText()) - before.gradients.w11) <= .00005);
    await demo.locator('.bp-depth > summary').click();
    assert.ok(Math.abs(Number(await demo.getByTestId('backprop-finite').innerText()) - before.gradients.w11) < 1e-6);
    assert.equal(await demo.locator('tbody tr').count(), 9);
    await noOverflow();
    await demo.locator('.bp-depth > summary').click();
    const slider = demo.getByRole('slider', { name: 'Step size' });
    await slider.focus(); await slider.press('End');
    assert.match(await demo.locator('.bp-outcome').innerText(), /makes the loss worse/);
    await demo.locator('.bp-landscape > summary').click();
    const chartFont = await demo.locator('.bp-loss-curve svg').evaluate(svg => Math.min(...Array.from(svg.querySelectorAll('text')).map(text => parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a)));
    assert.ok(chartFont >= 11, `Loss-curve numeric labels must remain readable at ${width}: ${chartFont}px`);
    measured.chartMinFont = chartFont;
    await demo.locator('.bp-workbench').screenshot({ path: `${output}/overshoot-${width}.png` });
    await demo.getByRole('button', { name: '16', exact: true }).click();
    await demo.getByRole('button', { name: 'Apply one update to w₁₁', exact: false }).click();
    assert.equal(await demo.getAttribute('data-applied'), 'true');
    assert.equal(await demo.getByTestId('backprop-output').innerText(), backpropTrace(backpropUpdate(start, 'w11', 16)).p.toFixed(3));
    assert.equal(await demo.locator('.bp-back-edge').count(), 0, 'After view does not label new values with old derivatives');
    assert.ok(await slider.isDisabled());
    assert.ok(await demo.getByRole('button', { name: 'One update applied', exact: false }).isDisabled());
    await demo.getByRole('button', { name: 'Before update', exact: true }).click();
    assert.equal(await demo.getByTestId('backprop-output').innerText(), before.p.toFixed(3));
    await demo.getByRole('button', { name: 'After update', exact: true }).click();
    await noOverflow();
    await demo.screenshot({ path: `${output}/updated-${width}.png` });
    await demo.getByRole('button', { name: 'Reset experiment', exact: true }).click();
    assert.equal(await demo.getAttribute('data-phase'), '0');
    assert.equal(await demo.getAttribute('data-applied'), 'false');
    assert.equal(await demo.getByTestId('backprop-output').innerText(), before.p.toFixed(3));
    assert.equal(await snapshot(), storageBefore, 'The experiment and prediction create no saved data');
    checks.push(`${width}px: readable graph/curve numeric labels; keyboard trace/predict/update; wrong-answer feedback; true overshoot; finite-difference check; one-update guard; before/after; reset; no overflow or stored progress`);

    if (width === 1440) {
      for (const item of BP_PARAMETERS) {
        await demo.getByLabel('Follow an adjustable number').selectOption(item.id);
        await advance();
        assert.equal(await demo.locator(`[data-terminal="${item.id}"]`).count(), 1, `${item.id} route must terminate at the selected parameter`);
        assert.match(await demo.locator('.bp-stage p').innerText(), /A positive sign means a tiny increase raises loss; a negative sign means it lowers loss/);
        if (item.kind === 'output') assert.match(await demo.locator('.bp-local-factor').textContent() ?? '', /× h/);
        if (item.kind === 'bias' || item.kind === 'output-bias') assert.equal(await demo.locator('.bp-local-factor').textContent(), '× 1');
        const direction = before.gradients[item.id] > 0 ? 'Decrease' : 'Increase';
        await demo.getByRole('radio', { name: `${direction} ${item.name}`, exact: true }).check();
        await demo.getByRole('button', { name: 'Check my direction', exact: false }).click();
        assert.ok(Math.abs(Number(await demo.getByTestId('backprop-gradient').innerText()) - before.gradients[item.id]) <= .00005);
        await demo.getByRole('button', { name: `Apply one update to ${item.name}`, exact: false }).click();
        assert.equal(await demo.getByTestId('backprop-output').innerText(), backpropTrace(backpropUpdate(start, item.id, 16)).p.toFixed(3));
      }
      checks.push('All nine parameter routes expose the correct gradient and apply the actual selected coordinate update');
    }
    await context.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blockedWrites, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ base, checks, readability, errors, blockedWrites, paidCalls: 0 }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, readability, errors, blockedWrites, output }, null, 2));
} finally { await browser.close(); }
