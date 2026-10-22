/** Manual local-only exhibit verification. No model/provider calls or external requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.DEFENSE_OUT ?? 'out/observatory-qa/thirtyfifth-defense-build';
const focused = process.env.DEFENSE_FOCUS === 'alternate-key';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: unknown[] = [], errors: string[] = [], blocked: string[] = [];
try {
  for (const width of focused ? [320] : [1440, 390, 320]) {
    console.log(`Checking defender responses at ${width}px`);
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/') || !['GET', 'HEAD'].includes(request.method())) {
        blocked.push(`${request.method()} ${url.pathname}`); return route.abort();
      }
      return route.continue();
    });
    await page.goto(`${base}#/objections/distributed-defense`);
    const exhibit = page.locator('.dd-exhibit'); await exhibit.waitFor();
    const affected = () => exhibit.locator('.dd-service[data-affected=true]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-service')));
    const key = (name: string) => exhibit.locator(`.dd-key[data-key=${name}]`);
    const replay = () => exhibit.getByRole('button', { name: 'Replay', exact: true }).click();
    const next = async () => {
      await exhibit.locator('.dd-advance').click();
      await page.waitForFunction(() => {
        const action = document.querySelector('.dd-advance')?.getBoundingClientRect(), network = document.querySelector('.dd-network')?.getBoundingClientRect();
        return action && network && action.bottom <= innerHeight + 1 && network.top >= -1;
      });
      assert.equal(await page.evaluate(() => document.activeElement?.className), 'dd-advance', 'A handoff preserves focus on its native button');
    };
    if (focused) {
      await exhibit.getByRole('checkbox').check();
      await exhibit.getByRole('button', { name: /^Disconnect Inbox/ }).click();
      await next();
      assert.equal(await key('sync').getAttribute('data-gate'), 'isolated');
      assert.equal(await key('relay').getAttribute('data-gate'), 'waiting');
      await exhibit.getByRole('button', { name: /^Record only/ }).click(); await next();
      assert.deepEqual(await affected(), ['inbox', 'dispatch']);
      assert.equal(await key('contractor').getAttribute('data-gate'), 'used');
      assert.match(await key('contractor').innerText(), /Accepted/);
      assert.equal(await key('relay').getAttribute('data-gate'), 'waiting');
      assert.match(await key('relay').innerText(), /Waiting/);
      assert.doesNotMatch(await key('relay').innerText(), /Accepted/);
      await exhibit.locator('.dd-working').screenshot({ path: `${output}/alternate-key-320.png` });
      await replay(); await next();
      assert.equal(await key('sync').getAttribute('data-gate'), 'used');
      assert.equal(await key('contractor').getAttribute('data-gate'), 'open');
      await exhibit.getByRole('button', { name: /^Share \+ revoke/ }).click();
      for (const token of ['sync', 'relay', 'contractor']) assert.equal(await key(token).getAttribute('data-gate'), 'revoked');
      checks.push({ width, regression: 'Only the actually accepted Separate key is used; unused Relay remains Waiting', laterRevocation: 'Previously used Sync and unused Separate both show Revoked' });
      await context.close(); continue;
    }
    assert.deepEqual(await affected(), ['inbox']);
    assert.equal(await key('sync').getAttribute('data-gate'), 'open');
    assert.equal(await key('relay').getAttribute('data-gate'), 'waiting');
    await exhibit.getByRole('button', { name: /Record only/ }).focus(); await page.keyboard.press('Space');
    assert.equal(await key('sync').getAttribute('data-gate'), 'open');
    await next(); assert.deepEqual(await affected(), ['inbox', 'records']);
    const passedPacket = await key('sync').locator('.dd-request').boundingBox(), passedGate = await key('sync').locator('.dd-gate-bar').boundingBox();
    assert.ok(passedPacket && passedGate && passedPacket.x > passedGate.x, 'Accepted request crosses its actual permission gate');
    await next(); assert.deepEqual(await affected(), ['inbox', 'records', 'dispatch']);
    assert.equal(await exhibit.getAttribute('data-complete'), 'true');
    await replay(); assert.deepEqual(await affected(), ['inbox']);
    assert.match(await exhibit.locator('.dd-comparison').innerText(), /Inbox \+ Records \+ Dispatch affected/);
    await exhibit.getByRole('button', { name: /^Revoke Sync key/ }).click();
    assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ''), /^Revoke Sync key/, 'Revoking permission retains button focus');
    assert.equal(await key('sync').getAttribute('data-gate'), 'revoked');
    await next(); assert.deepEqual(await affected(), ['inbox']);
    const stoppedPacket = await key('sync').locator('.dd-request').boundingBox(), closedGate = await key('sync').locator('.dd-gate-bar').boundingBox();
    assert.ok(stoppedPacket && closedGate && stoppedPacket.x + stoppedPacket.width < closedGate.x, 'Refused request stops before its actual gate');
    if (width === 320) await exhibit.locator('.dd-working').screenshot({ path: `${output}/refused-320.png` });
    assert.equal(await exhibit.getAttribute('data-complete'), 'true');
    assert.match(await exhibit.locator('.dd-outcome').innerText(), /Records and Dispatch remain intact/);
    await exhibit.getByRole('button', { name: 'What must happen on every route', exact: true }).click();
    assert.match(await exhibit.locator('.dd-reading-reply').innerText(), /cannot establish/);
    await replay(); await next();
    await exhibit.getByRole('button', { name: /^Revoke Relay key/ }).click(); await next();
    assert.deepEqual(await affected(), ['inbox', 'records']);
    assert.match(await exhibit.locator('.dd-outcome').innerText(), /Inbox and Records remain affected/);
    await exhibit.getByRole('checkbox').check();
    assert.deepEqual(await affected(), ['inbox']); assert.equal(await key('contractor').count(), 1);
    await exhibit.getByRole('button', { name: /^Disconnect Inbox/ }).click();
    assert.equal(await key('sync').getAttribute('data-gate'), 'isolated');
    assert.equal(await key('contractor').getAttribute('data-gate'), 'open');
    await next(); assert.deepEqual(await affected(), ['inbox']);
    assert.equal(await key('contractor').getAttribute('data-next'), 'true');
    await exhibit.getByRole('button', { name: /^Record only/ }).click(); await next();
    assert.deepEqual(await affected(), ['inbox', 'dispatch']);
    assert.equal(await key('relay').getAttribute('data-gate'), 'waiting', 'Unused Relay must not be credited for Separate access');
    assert.equal(await key('contractor').getAttribute('data-gate'), 'used');
    assert.match(await exhibit.locator('.dd-outcome').innerText(), /Records remains intact/);
    await replay(); await exhibit.getByRole('button', { name: /^Share \+ revoke/ }).click();
    for (const token of ['sync', 'relay', 'contractor']) assert.equal(await key(token).getAttribute('data-gate'), 'revoked');
    await next(); await next(); assert.deepEqual(await affected(), ['inbox']);
    assert.equal(await exhibit.getAttribute('data-complete'), 'true');
    assert.equal(await exhibit.locator('.dd-service[data-informed=true]').count(), 3);
    await exhibit.getByText('How this differs from the real cyber study', { exact: true }).click();
    const evidence = exhibit.locator('.dd-depth').first();
    assert.match(await evidence.innerText(), /3 of 10/); assert.match(await evidence.innerText(), /no active defenders/);
    assert.match(await evidence.innerText(), /authored responses/); assert.equal(await evidence.locator('a').count(), 2);
    await exhibit.getByText('How this differs from the real cyber study', { exact: true }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
    const controls = await exhibit.locator('button,summary,a,input').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length && node.tagName !== 'INPUT').map(node => ({ text: node.textContent, height: node.getBoundingClientRect().height })));
    assert.ok(controls.every(control => control.height >= 43.5), JSON.stringify(controls));
    await replay();
    const working = await exhibit.locator('.dd-working').boundingBox(); assert.ok(working && working.height < 850, 'Mechanism and response stay together in a bounded working view');
    await exhibit.locator('.dd-working').screenshot({ path: `${output}/working-${width}.png` });
    checks.push({ width, branches: ['passive chain', 'local revoke', 'late revoke preserves earlier loss', 'isolation plus independent key', 'coordinated containment'], controls: controls.length, workingHeight: working.height, passedPacket, passedGate, stoppedPacket, closedGate });
    await context.close();
  }
  if (!focused) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.route('**/*', route => { const u = new URL(route.request().url()); return u.origin === new URL(base).origin && !u.pathname.startsWith('/api/') && route.request().method() === 'GET' ? route.continue() : route.abort(); });
  await page.goto(`${base}#/objections/distributed-defense`); const exhibit = page.locator('.dd-exhibit'); await exhibit.waitFor();
  await exhibit.getByRole('button', { name: /^Revoke Sync key/ }).click();
  const gateMotion = await exhibit.locator('.dd-key[data-key=sync] .dd-gate-bar').evaluate(node => ({ iterations: getComputedStyle(node).animationIterationCount, duration: getComputedStyle(node).animationDuration }));
  assert.equal(gateMotion.iterations, '1'); assert.ok(parseFloat(gateMotion.duration) <= .6);
  await exhibit.locator('.dd-advance').click();
  const stoppedRevision = await exhibit.getAttribute('data-revision');
  await page.keyboard.press('Space');
  assert.equal(await exhibit.getAttribute('data-revision'), stoppedRevision, 'An ended attempt does not advance from its focusable disabled button');
  assert.equal(await page.evaluate(() => document.activeElement?.className), 'dd-advance');
  const moveMotion = await exhibit.locator('.dd-request').evaluate(node => ({ iterations: getComputedStyle(node).animationIterationCount, duration: getComputedStyle(node).animationDuration }));
  assert.equal(moveMotion.iterations, '1'); assert.ok(parseFloat(moveMotion.duration) <= .75);
  await page.emulateMedia({ reducedMotion: 'reduce' }); assert.equal(await exhibit.locator('.dd-request').evaluate(node => getComputedStyle(node).animationName), 'none');
  checks.push({ motion: 'visitor-triggered, finite under 750ms; reduced motion disabled', gateMotion, moveMotion }); await context.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/${focused ? 'alternate-key-browser-report' : 'browser-report'}.json`, JSON.stringify({ base, checks, errors, blocked }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, errors, blocked }, null, 2));
} finally { await browser.close(); }
