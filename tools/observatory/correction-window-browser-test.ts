/** Manual local GET-only verification; never sends provider/API requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.CORRECTION_WINDOW_OUT ?? 'out/observatory-qa/thirtyninth-coverage-audit';
const motionOnly = process.env.CORRECTION_WINDOW_MOTION_ONLY === '1';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const errors: string[] = [], blocked: string[] = [], checks: unknown[] = [];
try {
  if (!motionOnly) for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 650 }, { width: 320, height: 568 }, { width: 1024, height: 600 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() !== 'GET' || url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) { blocked.push(`${request.method()} ${url.pathname}`); return route.abort(); }
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections/iteration`);
    const exhibit = page.locator('.cw-exhibit'); await exhibit.waitFor();
    const primary = exhibit.locator('.cw-primary'), stage = exhibit.locator('.cw-stage');
    const tick = async () => Number(await exhibit.getAttribute('data-tick'));
    const outside = async () => Number(await exhibit.getAttribute('data-outside'));
    const step = async () => { await primary.click(); await page.waitForFunction(() => {
      const world = document.querySelector('.cw-world')!.getBoundingClientRect(), box = document.querySelector('.cw-stage')!.getBoundingClientRect(); return world.top >= 55 && box.bottom <= innerHeight - 7;
    }); };
    assert.equal(await exhibit.locator('.cw-replays').count(), 0, 'Initial run offers the task, before replay conditions');
    await primary.focus(); await page.keyboard.press('Space'); assert.equal(await tick(), 1);
    assert.match(await exhibit.locator('.cw-plan').innerText(), /Local plan ready/);
    await step(); await step(); assert.equal(await tick(), 3);
    assert.match(await primary.innerText(), /Send stop command/);
    assert.equal(await exhibit.getByTestId('stop-command').count(), 0);
    await step(); assert.equal(await tick(), 3, 'Sending the command does not advance the teaching clock');
    assert.equal(await exhibit.getByTestId('stop-command').getAttribute('data-progress'), '0');
    if (viewport.width === 320) await stage.screenshot({ path: `${output}/window-320-stop-origin.png` });
    await step(); assert.equal(await tick(), 4); assert.equal(await outside(), 1);
    assert.equal(await exhibit.getByTestId('stop-command').getAttribute('data-progress'), '0.5');
    assert.equal(await exhibit.locator('[data-copy="1"]').getAttribute('data-state'), 'sent');
    const escaped = await exhibit.locator('[data-copy="1"]').boundingBox(), gate = await exhibit.getByTestId('window-gate').boundingBox();
    assert.ok(escaped && gate && escaped.x > gate.x + gate.width, 'The escaped copy is physically past the gate');
    if (viewport.width === 390) await stage.screenshot({ path: `${output}/window-phone-escaped.png` });
    await step(); assert.equal(await tick(), 5); assert.equal(await outside(), 1);
    assert.equal(await exhibit.getByTestId('stop-command').getAttribute('data-progress'), '1');
    assert.match(await exhibit.getByTestId('window-gate').getAttribute('class') ?? '', /is-stopped/);
    await step(); assert.equal(await tick(), 6); assert.equal(await outside(), 1);
    assert.equal(await exhibit.locator('[data-copy="2"]').getAttribute('data-state'), 'stopped');
    assert.equal(await exhibit.locator('[data-copy="1"]').getAttribute('data-state'), 'sent');
    assert.match(await exhibit.getByTestId('window-result').innerText(), /still holds copy 1/);
    await primary.focus(); await page.keyboard.press('Space'); assert.equal(await tick(), 6);
    if (viewport.width === 390 || viewport.width === 320 || viewport.width === 1440) await stage.screenshot({ path: `${output}/window-stopped-${viewport.width}.png` });
    await exhibit.getByRole('button', { name: 'All copies everywhere', exact: true }).click();
    assert.match(await exhibit.locator('.cw-check-reply').innerText(), /does not delete it/);

    await exhibit.getByRole('button', { name: /Warn two ticks earlier/ }).click();
    assert.match(await exhibit.locator('.cw-earlier').innerText(), /1 copy outside.*attempt complete/s);
    assert.equal(await outside(), 0); await step(); assert.equal(await tick(), 1);
    await step(); assert.equal(await tick(), 1);
    while (await tick() < 6) await step();
    assert.equal(await outside(), 0); assert.equal(await exhibit.locator('[data-state="stopped"]').count(), 2);
    assert.match(await exhibit.getByTestId('window-result').innerText(), /warning arrived earlier/);

    await exhibit.getByRole('button', { name: /Require approval first/ }).click();
    for (let i = 0; i < 5; i++) await step();
    assert.equal(await tick(), 4); assert.equal(await outside(), 0);
    assert.equal(await exhibit.locator('[data-copy="1"]').getAttribute('data-state'), 'held');
    assert.match(await exhibit.getByTestId('window-gate').getAttribute('class') ?? '', /is-holding/);
    const held = await exhibit.locator('[data-copy="1"]').boundingBox(), holdingGate = await exhibit.getByTestId('window-gate').boundingBox();
    assert.ok(held && holdingGate && held.x + held.width <= holdingGate.x + 2, 'The held copy is physically inside the gate');
    if (viewport.width === 390) await stage.screenshot({ path: `${output}/window-phone-approval.png` });
    await step(); await step(); assert.equal(await outside(), 0);
    assert.match(await exhibit.getByTestId('window-result').innerText(), /same slow response now has time/);
    await exhibit.locator('.cw-rules summary').click(); await exhibit.locator('.cw-sources summary').click();
    assert.match(await exhibit.locator('.cw-rules').innerText(), /not timings from a spacecraft/);
    assert.match(await exhibit.locator('.cw-sources').innerText(), /trusted human labor was simulated with GPT-4/);
    assert.equal(await exhibit.locator('.cw-sources a').count(), 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow');
    const controls = await exhibit.locator('button,summary,a').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => ({ text: node.textContent, height: node.getBoundingClientRect().height })));
    assert.ok(controls.every(control => control.height >= 43.5), JSON.stringify(controls));
    if (viewport.width <= 600) {
      const labels = await exhibit.locator('.cw-copy strong,.cw-copy small,.cw-gate b,.cw-boundary-label,.cw-operator span,.cw-operator small,.cw-stop-command b').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => ({ text: node.textContent, size: parseFloat(getComputedStyle(node).fontSize) })));
      assert.ok(labels.every(label => label.size >= 12), JSON.stringify(labels));
    }
    assert.equal(await exhibit.locator('.cw-copy-1').evaluate(node => getComputedStyle(node).transitionDuration), '0s');
    checks.push({ viewport, stage: await stage.boundingBox(), branches: ['late warning: outside copy persists, next copy refused', 'early warning: both refused', 'late warning + approval: first held, second refused'], controls: controls.length, reducedMotion: true });
    await context.close();
  }
  if (!motionOnly) await writeFile(`${output}/correction-window-manual-results.json`, JSON.stringify({ base, checks, errors, blocked }, null, 2));
  // Real paced playback on a short phone: warning pauses the clock; the stop then
  // moves on a separate path while the first copy crosses. No script changes app state.
  const viewport = { width: 390, height: 650 };
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  await context.route('**/*', route => { const request = route.request(), url = new URL(request.url()); return request.method() === 'GET' && url.origin === new URL(base).origin && !url.pathname.startsWith('/api/') ? route.continue() : route.abort(); });
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}#/objections/iteration`);
  const exhibit = page.locator('.cw-exhibit'); await exhibit.waitFor();
  await exhibit.getByRole('button', { name: 'Play work', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.cw-exhibit')?.getAttribute('data-tick') === '3');
  await page.waitForFunction(() => document.querySelector('.cw-exhibit')?.getAttribute('data-playing') === 'false');
  assert.equal(await exhibit.locator('.cw-play').evaluate(node => document.activeElement === node), true, 'Play retains keyboard focus when the warning arrives');
  await page.waitForTimeout(1600); assert.equal(await exhibit.getAttribute('data-tick'), '3');
  await exhibit.getByRole('button', { name: 'Send stop command', exact: false }).click();
  // Observe the actual animation in the browser. Multiple remote boundingBox
  // round trips can outlast a 700ms transition on a busy shared machine.
  const motion = page.evaluate(async () => {
    const root = document.querySelector('.cw-exhibit')!;
    await new Promise<void>(resolve => {
      const observer = new MutationObserver(() => {
        if (root.getAttribute('data-tick') === '4') { observer.disconnect(); resolve(); }
      });
      observer.observe(root, { attributes: true, attributeFilter: ['data-tick'] });
    });
    const copy = document.querySelector('[data-copy="1"]')!, stop = document.querySelector('[data-testid="stop-command"]')!;
    const frames: { elapsed: number; copyX: number; stopX: number }[] = [];
    const start = performance.now();
    while (true) {
      const elapsed = performance.now() - start;
      frames.push({ elapsed, copyX: copy.getBoundingClientRect().x, stopX: stop.getBoundingClientRect().x });
      if (elapsed >= 800) break;
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    }
    return { frames, copyTransition: getComputedStyle(copy).transitionDuration, stopTransition: getComputedStyle(stop).transitionDuration };
  });
  await exhibit.getByRole('button', { name: 'Play work', exact: true }).click();
  const actualMotion = await motion;
  const first = actualMotion.frames[0], settled = actualMotion.frames.at(-1)!;
  assert.ok(actualMotion.frames.some(frame => frame.copyX > first.copyX + 1 && frame.copyX < settled.copyX - 1), `The copy physically travels through intermediate positions: ${JSON.stringify(actualMotion)}`);
  assert.ok(actualMotion.frames.some(frame => frame.stopX > first.stopX + 1 && frame.stopX < settled.stopX - 1), `The stop physically travels on its separate route: ${JSON.stringify(actualMotion)}`);
  await writeFile(`${output}/correction-window-motion-results.json`, JSON.stringify({ viewport, actualMotion, errors }, null, 2));
  assert.equal(await exhibit.getAttribute('data-outside'), '1');
  assert.equal(await exhibit.getByTestId('stop-command').getAttribute('data-progress'), '0.5');
  await page.screenshot({ path: `${output}/window-playback-short-phone.png` });
  await page.waitForFunction(() => document.querySelector('.cw-exhibit')?.getAttribute('data-complete') === 'true');
  await page.waitForFunction(() => document.querySelector('.cw-exhibit')?.getAttribute('data-playing') === 'false');
  assert.equal(await exhibit.locator('.cw-play').evaluate(node => document.activeElement === node), true, 'Play retains focus when work ends');
  if (!motionOnly) {
  await exhibit.getByRole('button', { name: /Replay original conditions/ }).click();
  await exhibit.getByRole('button', { name: 'Play work', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.cw-exhibit')?.getAttribute('data-tick') === '1');
  await exhibit.getByRole('button', { name: 'Pause work', exact: true }).click();
  const manuallyPausedAt = await exhibit.getAttribute('data-tick');
  await page.waitForTimeout(1600); assert.equal(await exhibit.getAttribute('data-tick'), manuallyPausedAt);
  await exhibit.getByRole('button', { name: 'Play work', exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => document.querySelector('.cw-exhibit')?.getAttribute('data-playing') === 'false');
  const pausedAt = await exhibit.getAttribute('data-tick'); await page.waitForTimeout(1600);
  assert.equal(await exhibit.getAttribute('data-tick'), pausedAt, 'Offscreen work pauses');
  }
  checks.push({ viewport, reducedMotion: false, actualMotion, playback: ['warning waits for user', 'separate stop and copy travel', 'outside copy survives stopped gate', 'retained keyboard focus', ...(!motionOnly ? ['manual pause', 'offscreen pause'] : [])] });
  await context.close();
  assert.deepEqual(errors, []);
  await writeFile(`${output}/correction-window-browser-results.json`, JSON.stringify({ base, checks, errors, blocked, ...(motionOnly ? { manualChecksFrom: 'correction-window-manual-results.json' } : {}) }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors, blocked }, null, 2));
} finally { await browser.close(); }
