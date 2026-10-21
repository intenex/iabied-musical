/** Manual, local-only QA. Default: an isolated bundled harness; no app/provider calls. */
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { INFERENCE_BRIDGE_CASES, inferenceBridgeState, interventionRouteOutputs } from '../../src/observatory/inference-bridge-model.ts';

const root = new URL('../../', import.meta.url).pathname;
const output = new URL('../../out/observatory-qa/inference-bridge/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
let server: Server | undefined;
let base = process.env.INFERENCE_BRIDGE_QA_URL;
const harness = !base;
const checks: string[] = [], errors: string[] = [], apiRequests: string[] = [], externalRequests: string[] = [];

assert.deepEqual(interventionRouteOutputs(false), { normal: 'B', alternate: 'B' }, 'Output-only evidence leaves the two teaching mechanisms indistinguishable');
assert.deepEqual(interventionRouteOutputs(true), { normal: 'B', alternate: 'A' }, 'The added control separates the two mechanisms');
for (const item of INFERENCE_BRIDGE_CASES) {
  assert.equal(item.choices.filter(choice => choice.id === 'bounded').length, 1);
  const before = inferenceBridgeState(item.id, 'bounded', false);
  const after = inferenceBridgeState(item.id, 'bounded', true);
  assert.equal(before.survives, after.survives, 'Changing a future condition does not erase the measured finding');
  assert.notEqual(before.gap, after.gap, 'The new condition identifies its particular untested span');
}
checks.push('Pure scope invariants and hand-specified intervention outputs');

if (!base) {
  const bundled = await build({
    absWorkingDir: root,
    stdin: { resolveDir: root, sourcefile: 'inference-bridge-harness.tsx', loader: 'tsx', contents: `
      import './src/observatory/observatory.css';
      import { createRoot } from 'react-dom/client';
      import { InferenceBridge } from './src/observatory/InferenceBridge.tsx';
      window.__bridgeNavigation = [];
      createRoot(document.getElementById('bridge-root')).render(<InferenceBridge onInspect={(section, id) => {
        window.__bridgeNavigation.push({section,id});
        document.getElementById('bridge-navigation').textContent = section + '/' + id;
      }} />);
    ` },
    bundle: true, format: 'esm', platform: 'browser', jsx: 'automatic', write: false, outfile: '/inference-bridge-harness.js', external: ['/fonts/*'],
  });
  const assets = new Map(bundled.outputFiles.map(file => [`/${basename(file.path)}`, file.text]));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Inference Bridge · isolated QA</title><link rel="stylesheet" href="/inference-bridge-harness.css"></head><body><main class="ob-main ob-room"><div id="bridge-root"></div><output id="bridge-navigation" aria-label="Navigation requested" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></output></main><script type="module" src="/inference-bridge-harness.js"></script></body></html>`;
  server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname;
      if (path === '/' || path === '/index.html') { response.setHeader('Content-Type', 'text/html'); response.end(html); return; }
      const asset = assets.get(path);
      if (asset !== undefined) { response.setHeader('Content-Type', path.endsWith('.css') ? 'text/css' : 'text/javascript'); response.end(asset); return; }
      if (/^\/fonts\/[A-Za-z0-9-]+\.woff2$/.test(path)) { response.setHeader('Content-Type', 'font/woff2'); response.end(await readFile(`${root}public${path}`)); return; }
      response.statusCode = 404; response.end('Not found');
    } catch { response.statusCode = 500; response.end('Harness asset unavailable'); }
  });
  await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  base = `http://127.0.0.1:${address.port}/`;
}

const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
try {
  const context = await browser.newContext({ reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const origin = new URL(base!).origin;
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/api/')) { apiRequests.push(url.href); return route.abort('blockedbyclient'); }
    if (url.origin !== origin) { externalRequests.push(url.href); return route.abort('blockedbyclient'); }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base!, { waitUntil: 'networkidle' });
  await page.locator('.ib-bridge').waitFor();
  const initialStorage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const exercise of INFERENCE_BRIDGE_CASES) {
      await page.getByRole('button', { name: exercise.tab, exact: true }).click();
      await page.locator('.ib-bridge').evaluate(element => element.scrollIntoView({ block: 'start' }));
      assert.equal(await page.locator('.ib-bridge').getAttribute('data-verdict'), 'pending');
      assert.equal(await page.locator('.ib-condition').count(), 0, 'A prediction precedes the condition experiment');
      await page.screenshot({ path: `${output}${width}-${exercise.id}-entry.png` });
      for (const choice of exercise.choices) {
        const button = page.getByRole('button', { name: choice.text, exact: true });
        await button.click();
        await page.waitForFunction(() => document.activeElement === document.querySelector('.ib-scene'));
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('.ib-bridge').getAttribute('data-verdict'), choice.id);
        assert.ok((await page.locator('.ib-feedback').innerText()).includes(choice.feedback), 'Case-specific feedback follows the prediction');
        const geometry = page.locator(width <= 1000 ? '.ib-map-compact' : '.ib-map-wide');
        assert.equal(await geometry.locator('[data-span="bounded"]').count(), choice.id === 'dismissal' ? 0 : 1);
        assert.equal(await geometry.locator('[data-span="unsupported"]').count(), choice.id === 'overreach' ? 1 : 0);
        assert.equal(await geometry.locator('[data-span="discarded"]').count(), choice.id === 'dismissal' ? 1 : 0);
      }
      await page.getByRole('button', { name: 'Try another inference', exact: false }).click();
      assert.equal(await page.getByRole('button', { name: exercise.choices.at(-1)!.text, exact: true }).evaluate(element => element === document.activeElement), true, 'Return restores the chosen inference');
      const supported = exercise.choices.find(choice => choice.id === 'bounded')!;
      await page.getByRole('button', { name: supported.text, exact: true }).click();
      await page.waitForFunction(() => document.activeElement === document.querySelector('.ib-scene'));
      const condition = page.getByRole('button', { name: exercise.condition.changed, exact: false });
      await condition.focus(); await page.keyboard.press('Space');
      assert.equal(await condition.getAttribute('aria-pressed'), 'true', 'Condition works by keyboard');
      assert.equal(await page.locator('.ib-bridge').getAttribute('data-condition'), 'new-condition');
      assert.ok((await page.locator('.ib-feedback').innerText()).includes(exercise.condition.gap));
      assert.ok((await page.locator('.ib-scene-caption').innerText()).includes(exercise.sceneObservation), 'The observed result remains next to its changed condition');
      assert.equal(await page.locator(width <= 1000 ? '.ib-map-compact [data-span="new-condition"]' : '.ib-map-wide [data-span="new-condition"]').count(), 1, 'Changed setting adds an explicit untested route');
      if (exercise.id === 'intervention') {
        assert.equal(await page.locator('.ib-circuit').getAttribute('data-alternate-output'), 'A');
        await page.getByRole('button', { name: 'Patch alone', exact: true }).click();
        assert.equal(await page.locator('.ib-circuit').getAttribute('data-alternate-output'), 'B');
        await condition.click();
      }
      await page.waitForFunction(() => { const element = document.querySelector('.ib-condition button[aria-pressed=true]'); if (!element) return false; const box = element.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; });
      await page.screenshot({ path: `${output}${width}-${exercise.id}-changed.png` });
      await page.locator('.ib-depth>summary').click();
      for (const source of exercise.sources) assert.equal(await page.locator(`.ib-depth a[href="${source.url}"]`).count(), 1, 'Direct primary source stays available');
      const dimensions = await page.evaluate(() => ({ body: document.body.scrollWidth, document: document.documentElement.scrollWidth, bridge: document.querySelector('.ib-bridge')!.getBoundingClientRect().width }));
      assert.ok(dimensions.body <= width && dimensions.document <= width, `No ${width}px overflow: ${JSON.stringify(dimensions)}`);
      const buttons = await page.locator('.ib-bridge button').evaluateAll(elements => elements.map(element => { const bounds = element.getBoundingClientRect(); return { text: element.textContent, height: bounds.height, width: bounds.width }; }));
      for (const button of buttons) assert.ok(button.height >= 44, `Touch target height: ${JSON.stringify(button)}`);
      await page.locator('.ib-bridge').screenshot({ path: `${output}${width}-${exercise.id}-full.png` });
      if (harness && width === 1440) {
        await page.getByRole('button', { name: 'Inspect the research dossier', exact: false }).click();
        assert.equal(await page.locator('#bridge-navigation').innerText(), `research/${exercise.nextStudy}`);
        await page.getByRole('button', { name: 'Find this premise in the atlas', exact: false }).click();
        assert.equal(await page.locator('#bridge-navigation').innerText(), `map/${exercise.claimId}`);
      }
      await page.locator('.ib-depth>summary').click();
      await page.getByRole('button', { name: 'Reset this case', exact: false }).focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('.ib-bridge').getAttribute('data-verdict'), 'pending');
      assert.equal(await page.locator('.ib-bridge').getAttribute('data-condition'), 'tested-setting');
      assert.equal(await page.locator('.ib-circuit').count(), 0);
      checks.push(`${width}px ${exercise.id}: three planks, changed condition, source links, native keyboard, reset, fit, target sizes`);
    }
  }
  assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))), initialStorage, 'The isolated component writes no storage');
  assert.deepEqual(apiRequests, [], 'No provider/API requests');
  assert.deepEqual(externalRequests, [], 'No external requests');
  assert.deepEqual(errors, [], 'No runtime errors');
  await context.close();
  await writeFile(`${output}verification.json`, JSON.stringify({ harness, checks, errors, apiRequests, externalRequests, storageUnchanged: true }, null, 2));
  console.log(JSON.stringify({ harness, passed: checks.length, output }, null, 2));
} finally {
  if (errors.length) console.error(JSON.stringify({ errors }));
  await browser.close();
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
}
