/** Manual local regression for objection scenes. No external traffic or writes. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const out = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/twentyfirst-argument-independent';
const origin = new URL(base).origin;
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: string[] = [], errors: string[] = [], blocked: string[] = [];
const geometry: unknown[] = [];
const sourceFiles = ['src/observatory/ObjectionScenes.tsx', 'src/observatory/objection-scene-model.ts', 'src/observatory/objection-scenes.css', 'src/observatory/ArgumentAtlas.tsx'];
const fingerprint = async () => Object.fromEntries(await Promise.all(sourceFiles.map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const sourceBefore = await fingerprint();

async function isolate(context: BrowserContext) {
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || request.method() !== 'GET' || /(^|\/)api(\/|$)/.test(url.pathname)) {
      blocked.push(`${request.method()} ${url.origin}${url.pathname}`);
      return route.abort();
    }
    return route.continue();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
}

async function settledPaint(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

async function noOverflow(page: Page, selector: string, label: string) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: page overflow`);
  const overflow = await page.locator(selector).evaluate(root => {
    const bounds = root.getBoundingClientRect();
    return Array.from(root.querySelectorAll('*')).filter(child => {
      const r = child.getBoundingClientRect();
      return r.width > 0 && (r.left < bounds.left - 13 || r.right > bounds.right + 13);
    }).map(child => child.getAttribute('class'));
  });
  assert.deepEqual(overflow, [], `${label}: scene content overflow`);
}

async function optionalDepth(page: Page, selector: string) {
  const scene = page.locator(selector);
  const limits = scene.locator('.os-limits');
  assert.equal(await limits.getAttribute('open'), null);
  await limits.locator('summary').press('Enter');
  assert.notEqual(await limits.getAttribute('open'), null);
  const text = await limits.innerText();
  assert.match(text, /not a safety certification|not an hour, a measured speedup, or a forecast/);
  await limits.locator('summary').press('Enter');
  const discussion = page.locator('.os-discussion');
  assert.equal(await discussion.getAttribute('open'), null);
  await discussion.locator(':scope > summary').press('Enter');
  for (const text of ['The strongest skeptical case', 'The book’s answer', 'What remains unresolved', 'What could change the picture']) {
    assert(await discussion.getByText(text, { exact: true }).isVisible());
  }
  assert(await discussion.locator('a[href]').count() > 0, 'Evidence retains links');
  await discussion.locator(':scope > summary').press('Enter');
}

if (process.env.OBSERVATORY_QA_FOCUS === 'overlap') {
  try {
    const overlaps = [];
    for (const width of [390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
      await isolate(context);
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '#/objections/bounded-agency');
      const bounded = page.locator('.os-bounded');
      for (const name of ['Send one request →', 'See the suggestion →', 'Follow the action route →']) await bounded.getByRole('button', { name, exact: true }).click();
      await settledPaint(page);
      await page.waitForTimeout(1000);
      const rects = await bounded.evaluate(root => {
        const gate = root.querySelector('.os-gate > span')!.getBoundingClientRect();
        const token = root.querySelector('.os-travel')!.getBoundingClientRect();
        return { gate: { top: gate.top, bottom: gate.bottom, left: gate.left, right: gate.right }, token: { top: token.top, bottom: token.bottom, left: token.left, right: token.right } };
      });
      assert(rects.token.bottom <= rects.gate.top || rects.token.top >= rects.gate.bottom || rects.token.right <= rects.gate.left || rects.token.left >= rects.gate.right, `${width}px: plan does not obscure Person decides`);
      await noOverflow(page, '.os-bounded', `${width}/bounded-overlap`);
      await page.screenshot({ path: `${out}/bounded-review-${width}.jpg`, type: 'jpeg', quality: 78 });
      overlaps.push({ width, ...rects });
      await bounded.getByRole('checkbox', { name: /Allow automatic orders/ }).check();
      assert.equal(await bounded.locator('.os-locked').count(), 0, 'Open permission does not show a blocked marker');
      await context.close();
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(await fingerprint(), sourceBefore);
    await writeFile(`${out}/overlap-receipt.json`, JSON.stringify({ base, checks: ['390px and 320px final plan token does not obscure the human decision label; open tool permission has no blocked marker; no overflow or page errors'], errors, sourceSha256: sourceBefore, overlaps }, null, 2));
    console.log('390px and 320px: final plan clears the decision label; permission marker and overflow checks pass');
  } finally {
    await browser.close();
  }
  process.exit(0);
}

try {
  for (const width of [1440, 390, 320]) {
    console.log(`Checking objection scenes at ${width}px`);
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await isolate(context);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '#/objections/bounded-agency');
    const bounded = page.locator('.os-bounded');
    await bounded.waitFor();
    for (const ongoing of [false, true]) for (const automatic of [false, true]) {
      await bounded.getByRole('checkbox', { name: /Keep an ongoing task/ }).setChecked(ongoing);
      await bounded.getByRole('checkbox', { name: /Allow automatic orders/ }).setChecked(automatic);
      await bounded.getByRole('button', { name: 'Reset route', exact: true }).click();
      assert.equal(await bounded.getAttribute('data-route'), 'ready');
      await bounded.getByRole('button', { name: 'Send one request →', exact: true }).press('Enter');
      assert.equal(await bounded.getAttribute('data-route'), 'thinking');
      await bounded.getByRole('button', { name: 'See the suggestion →', exact: true }).press('Space');
      assert.equal(await bounded.getAttribute('data-route'), 'proposal');
      await bounded.getByRole('button', { name: 'Follow the action route →', exact: true }).click();
      await settledPaint(page);
      assert.equal(await bounded.getAttribute('data-route'), automatic ? 'acted' : 'review');
      await noOverflow(page, '.os-bounded', `${width}/bounded/${ongoing}/${automatic}`);
      assert.equal(await bounded.locator('.os-travel').evaluate(el => el.getAnimations().length), 0, 'Reduced motion has no moving parcel');
      if (ongoing) {
        await bounded.getByRole('button', { name: 'Start the next check ↶', exact: true }).press('Enter');
        assert.equal(await bounded.getAttribute('data-route'), 'thinking');
        assert.match(await bounded.locator('.os-status').innerText(), /Request 2/);
        await bounded.getByRole('button', { name: 'See the suggestion →', exact: true }).click();
        await bounded.getByRole('button', { name: 'Follow the action route →', exact: true }).click();
        assert.equal(await bounded.getAttribute('data-route'), automatic ? 'acted' : 'review');
      } else assert.equal(await bounded.locator('.os-actions .ob-button').isEnabled(), false);
    }
    await optionalDepth(page, '.os-bounded');
    await bounded.getByRole('button', { name: 'Reset route', exact: true }).click();
    await bounded.screenshot({ path: `${out}/bounded-${width}.jpg`, type: 'jpeg', quality: 75 });
    checks.push(`${width}px: all four independent memory/action settings, keyboard progression, repeated checks, reset, optional limits and sources; no overflow or reduced-motion parcel animation`);

    await page.goto(base + '#/objections/physical-friction');
    const lab = page.locator('.os-material');
    await lab.waitFor();
    for (const quick of [false, true]) for (const two of [false, true]) {
      await lab.getByRole('checkbox', { name: /Prepare all designs together/ }).setChecked(quick);
      await lab.getByRole('checkbox', { name: /Add a second test bench/ }).setChecked(two);
      await lab.getByRole('button', { name: 'Reset lab', exact: true }).click();
      const histories = new Map(['A', 'B', 'C'].map(id => [id, ['needs a design']]));
      const benchBySpecimen = new Map<string, string>();
      let turn = 0;
      while (await lab.locator('.os-actions .ob-button').isEnabled()) {
        assert(++turn < 16, 'Lab must finish');
        await lab.locator('.os-actions .ob-button').press(turn % 2 ? 'Enter' : 'Space');
        await settledPaint(page);
        assert.equal(await lab.locator('[data-sample]').count(), 3, 'Every candidate remains identifiable');
        const stages = await lab.locator('[data-sample]').evaluateAll(nodes => nodes.map(el => ({ id: (el as HTMLElement).dataset.sample!, stage: el.querySelector('small')!.textContent!, animation: el.getAnimations({ subtree: true }).length, bench: el.closest('[data-bench]')?.getAttribute('data-bench') ?? null })));
        for (const sample of stages) {
          const history = histories.get(sample.id)!;
          if (history.at(-1) !== sample.stage) history.push(sample.stage);
          assert.equal(sample.animation, 0, 'Reduced motion skips specimen movement');
          if (sample.bench) {
            const priorBench = benchBySpecimen.get(sample.id);
            assert(!priorBench || priorBench === sample.bench, `Material ${sample.id} stays in the same bench through setup and observation`);
            benchBySpecimen.set(sample.id, sample.bench);
          }
        }
        assert.equal(await lab.locator('[data-bench]').count(), two ? 2 : 1, 'Capacity is shown by physical bench sockets');
        assert(stages.filter(s => s.stage === 'making a specimen').length <= 1);
        assert(stages.filter(s => ['setting up the test', 'observing the test'].includes(s.stage)).length <= (two ? 2 : 1));
        await noOverflow(page, '.os-material', `${width}/lab/${quick}/${two}/${turn}`);
        const view = await lab.evaluate(root => {
          const floor = root.querySelector('.os-lab-floor')!.getBoundingClientRect();
          const action = root.querySelector('.os-actions')!.getBoundingClientRect();
          return { floorTop: floor.top, floorBottom: floor.bottom, actionTop: action.top, actionBottom: action.bottom, viewport: innerHeight };
        });
        geometry.push({ width, quick, two, turn, ...view });
        if (view.actionTop < 0 || view.actionBottom > view.viewport + 1) {
          await page.screenshot({ path: `${out}/transport-clipped-${width}.jpg`, type: 'jpeg', quality: 78 });
          assert.fail(`Step action remains visible after progression: ${JSON.stringify({ width, quick, two, turn, ...view })}`);
        }
        if (turn === 4 && quick && !two && width !== 390) await lab.locator('.os-lab-floor').screenshot({ path: `${out}/lab-queue-${width}.jpg`, type: 'jpeg', quality: 78 });
      }
      for (const history of histories.values()) assert.deepEqual(history.filter(stage => stage !== 'waiting for a bench'), ['needs a design', 'design ready', 'making a specimen', 'setting up the test', 'observing the test', 'test recorded']);
      assert.equal(await lab.locator('.is-result').count(), 3);
      assert.match(await lab.locator('.os-status').innerText(), /required a specimen and an observation/);
    }
    await optionalDepth(page, '.os-material');
    checks.push(`${width}px: all four design/capacity settings keep exactly three candidates, one maker, explicit bounded benches with stable specimen occupancy, distinct design/making/setup/observation/result, stable final state, keyboard/reset, honest limits and optional counterargument`);
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  await isolate(context);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '#/objections/bounded-agency');
  const bounded = page.locator('.os-bounded');
  await bounded.getByRole('button', { name: 'Send one request →', exact: true }).click();
  await page.waitForTimeout(1000);
  await bounded.getByRole('button', { name: 'See the suggestion →', exact: true }).click();
  assert(await bounded.locator('.os-travel').evaluate(el => el.getAnimations().length > 0), 'Normal motion moves the plan between objects');
  await page.waitForTimeout(1000);
  const paused = await bounded.getAttribute('data-route');
  await page.waitForTimeout(1000);
  assert.equal(await bounded.getAttribute('data-route'), paused, 'Scene never advances without an action');
  await page.goto(base + '#/objections/physical-friction');
  const lab = page.locator('.os-material');
  await lab.getByRole('button', { name: 'Start the lab work →', exact: true }).click();
  await page.waitForTimeout(1000);
  const before = await lab.locator('[data-sample=A]').boundingBox();
  await lab.getByRole('button', { name: 'Advance the work →', exact: true }).click();
  const moving = await lab.locator('[data-sample=A]').evaluate(el => ({ count: el.getAnimations().length, transform: getComputedStyle(el).transform }));
  assert(moving.count > 0 && moving.transform !== 'none', 'Normal motion moves identified specimen to another station');
  await page.waitForTimeout(1000);
  const after = await lab.locator('[data-sample=A]').boundingBox();
  assert(before && after && after.x > before.x + 100, 'Material A physically travels from design to making');
  await lab.locator('.os-lab-floor').screenshot({ path: `${out}/lab-moved-1440.jpg`, type: 'jpeg', quality: 78 });
  await context.close();
  checks.push('Normal motion: plan and identified specimen actually move; advancing is manual; no phantom progress after one second');
  assert.deepEqual(errors, []);
  assert.deepEqual(await fingerprint(), sourceBefore, 'Scene sources remain unchanged throughout the sweep');
  await writeFile(`${out}/receipt.json`, JSON.stringify({ base, checks, errors, blocked: [...new Set(blocked)], sourceSha256: sourceBefore, geometry }, null, 2));
  console.log(JSON.stringify({ checks, errors, blocked: [...new Set(blocked)] }, null, 2));
} catch (error) {
  await writeFile(`${out}/failure.json`, JSON.stringify({ base, checks, errors, blocked: [...new Set(blocked)], geometry, failure: String(error) }, null, 2));
  throw error;
} finally {
  await browser.close();
}
