/** Manual local-only exhibit checks. No API, provider, mutation or nonlocal requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.RESEARCH_FEEDBACK_OUT ?? 'out/observatory-qa/thirtysixth-feedback-build';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const errors: string[] = [], blocked: string[] = [], checks: unknown[] = [];
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() !== 'GET' || url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) { blocked.push(`${request.method()} ${url.pathname}`); return route.abort(); }
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections/slow-feedback`);
    const exhibit = page.locator('.rf-exhibit'); await exhibit.waitFor();
    const primary = exhibit.locator('.rf-primary');
    const advance = async () => { await primary.click(); assert.equal(await page.evaluate(() => document.activeElement?.className), 'rf-primary'); };
    const reset = async () => { await exhibit.getByRole('button', { name: 'Reset', exact: true }).click(); };
    const work = async () => Number((await exhibit.getByTestId('research-reference-work').innerText()).split(' ')[0]);
    assert.equal(await work(), 24);
    await exhibit.locator('.rf-working').screenshot({ path: `${output}/initial-${width}.png` });
    // Start with a native keyboard action; no simulated non-native controls.
    await primary.focus(); await page.keyboard.press('Space');
    assert.equal(await exhibit.getAttribute('data-phase'), 'proposed');
    assert.match(await exhibit.locator('.rf-status').innerText(), /9 tokens instead of 24/);
    await advance(); assert.equal(await exhibit.locator('.rf-check-machine').getAttribute('data-result'), 'passed');
    await advance(); assert.equal(await exhibit.getAttribute('data-tool'), 'Count + reuse'); assert.equal(await work(), 9);
    assert.equal(await exhibit.locator('.rf-return-cartridge').count(), 1);
    assert.deepEqual(await exhibit.locator('.rf-trial strong').allTextContents(), ['4', '1', '1', '1', '1', '1']);
    assert.match(await exhibit.getByTestId('research-comparison').innerText(), /Trial work 30 → 15/);
    assert.match(await exhibit.getByTestId('research-comparison').innerText(), /Checking total 40 → 40/);
    await exhibit.locator('.rf-working').screenshot({ path: `${output}/returned-${width}.png` });
    await advance(); assert.equal(await work(), 9, 'Next research round actually uses the installed tool');
    assert.match(await exhibit.locator('.rf-status').innerText(), /6 tokens instead of 9/);
    await advance(); await advance(); assert.equal(await work(), 6);
    assert.equal(await primary.getAttribute('aria-disabled'), 'true');
    assert.match(await exhibit.locator('.rf-saturation').innerText(), /Two supplied improvements/);
    const round = await exhibit.getAttribute('data-round'); await primary.focus(); await page.keyboard.press('Space');
    assert.equal(await exhibit.getAttribute('data-round'), round, 'Saturation cannot create additional improvements');
    await exhibit.getByRole('button', { name: /Try the suspicious shortcut/ }).click();
    await advance(); assert.equal(await exhibit.locator('.rf-check-machine').getAttribute('data-result'), 'failed');
    assert.match(await exhibit.locator('.rf-status').innerText(), /3 × 3.*16.*9/);
    await advance(); assert.equal(await exhibit.getAttribute('data-tool'), 'Multiply + reuse'); assert.equal(await work(), 6);
    assert.equal(await exhibit.locator('.rf-return-cartridge').count(), 0);
    await exhibit.locator('.rf-working').screenshot({ path: `${output}/rejected-${width}.png` });
    await exhibit.getByRole('button', { name: /Use the result once/ }).click();
    assert.equal(await exhibit.getAttribute('data-phase'), 'ready'); assert.equal(await work(), 24);
    assert.match(await exhibit.locator('.rf-earlier').innerText(), /Earlier comparison retained.*Round 3/);
    await advance(); await advance(); await advance(); assert.equal(await work(), 24);
    assert.equal(await exhibit.getAttribute('data-tool'), 'Count every row');
    assert.match(await exhibit.getByTestId('research-comparison').innerText(), /Trial work 33 → 33/);
    await advance(); assert.equal(await work(), 24, 'One-off assistance does not change future reference work');
    await reset();
    await exhibit.getByRole('button', { name: /Keep it for the next round/ }).click();
    await exhibit.getByRole('checkbox', { name: /Make checking the bottleneck/ }).check();
    await advance(); await advance(); await advance();
    assert.match(await exhibit.getByTestId('research-comparison').innerText(), /Checking total 222 → 222/);
    assert.match(await exhibit.getByTestId('research-comparison').innerText(), /252.*237/s);
    await exhibit.getByText('Open the round receipts (1)', { exact: true }).click();
    assert.match(await exhibit.locator('.rf-receipts').innerText(), /9.*282/s);
    assert.match(await exhibit.locator('.rf-case-list').innerText(), /8×8: 64 ✓/);
    await exhibit.getByText('What exactly runs, and what counts as work?', { exact: true }).click();
    assert.match(await exhibit.locator('.rf-depth').nth(1).innerText(), /screen drawing are outside the metric/);
    await exhibit.getByText('Real research, its dates, and what it cannot show', { exact: true }).click();
    assert.equal(await exhibit.locator('.rf-sources a').count(), 3);
    assert.match(await exhibit.locator('.rf-sources').innerText(), /24 February 2026/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow');
    const controls = await exhibit.locator('button,summary,a').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => ({ text: node.textContent, height: node.getBoundingClientRect().height })));
    assert.ok(controls.every(control => control.height >= 43.5), JSON.stringify(controls));
    const working = await exhibit.locator('.rf-working').boundingBox(); assert.ok(working && working.height < 1000);
    const reduced = await exhibit.locator('.rf-return-cartridge').evaluate(node => getComputedStyle(node).animationName); assert.equal(reduced, 'none');
    checks.push({ width, workingHeight: working.height, branches: ['24→9→6 actual next research round', 'incorrect shortcut rejected', 'finite saturation', 'one-off unchanged', 'fixed222 checking bottleneck', 'immutable receipts', 'keyboard and reduced motion'], controls: controls.length });
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  await context.route('**/*', route => { const request = route.request(), url = new URL(request.url()); return request.method() === 'GET' && url.origin === new URL(base).origin && !url.pathname.startsWith('/api/') ? route.continue() : route.abort(); });
  const page = await context.newPage(); await page.goto(`${base}#/objections/slow-feedback`);
  const exhibit = page.locator('.rf-exhibit'), button = exhibit.locator('.rf-primary'); await exhibit.waitFor();
  await button.click(); await button.click(); await button.click();
  const motion = await exhibit.locator('.rf-return-cartridge').evaluate(node => ({ duration: getComputedStyle(node).animationDuration, iterations: getComputedStyle(node).animationIterationCount }));
  assert.equal(motion.iterations, '1'); assert.ok(parseFloat(motion.duration) <= .9);
  await exhibit.locator('.rf-return-cartridge').evaluate(async node => { await Promise.all(node.getAnimations().map(animation => animation.finished)); });
  const positions = await exhibit.locator('.rf-return-cartridge').evaluate(node => ({ cartridge: node.getBoundingClientRect().left, track: node.parentElement!.getBoundingClientRect().left }));
  assert.ok(positions.cartridge < positions.track + 8, 'The accepted cartridge ends at the research tool side of the actual return wire');
  checks.push({ finiteReturnMotion: motion, endpoint: positions });
  await context.close();
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/browser-report.json`, JSON.stringify({ base, checks, errors, blocked, evidence: 'Local browser interactions only, not real AI research or participant comprehension.' }, null, 2));
  console.log(JSON.stringify({ passed: true, checks, errors, blocked }, null, 2));
} finally { await browser.close(); }
