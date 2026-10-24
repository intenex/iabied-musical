/** Actual atlas integration; isolated local browser, no provider calls or persistence writes. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { RESEARCH_CONNECTION_GRAPH as graph, type ResearchConnection } from '../../src/observatory/research-connections-model.ts';
import { getResearchBridge, BRIDGE_INFERENCE_CHECKS } from '../../src/observatory/research-bridge-content.ts';

/** Exercise the native disclosure before interacting with its optional controls. */
async function openAtlasChooser(page: import('playwright-core').Page) {
  if (await page.locator('.rc-chooser').getAttribute('open') === null) {
    await page.locator('.rc-chooser > summary').click();
  }
}

const base = process.env.OBSERVATORY_BRIDGES_QA_URL ?? process.env.OBSERVATORY_CONNECTIONS_QA_URL ?? `${process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/'}#/research/connections`;
const output = process.env.OBSERVATORY_QA_OUT ?? new URL('../../out/observatory-bridges-qa/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const errors: string[] = [], checks: string[] = [];
const requests: string[] = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('**/api/**', route => { requests.push(route.request().url()); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":false,"requiresAccessCode":true,"availableProviders":[]}' }); });
await page.route('https://**/*', route => route.abort());
await page.addInitScript(`(() => {
  window.__bridgeStorageWrites = 0;
  const original = Storage.prototype.setItem;
  Storage.prototype.setItem = function () {
    window.__bridgeStorageWrites += 1;
    return original.apply(this, arguments);
  };
})();`);
page.setDefaultTimeout(12_000);
async function check(name: string, action: () => Promise<void>) { await action(); checks.push(name); console.log(`PASS: ${name}`); }
async function openEdge(edge: ResearchConnection) {
  const anchor = edge.kind === 'premise-relevance' ? edge.studyId : edge.studyIds[0];
  const target = edge.kind === 'premise-relevance' ? `[data-claim-id="${edge.claimId}"]` : `[data-study-id="${edge.studyIds[1]}"]`;
  await openAtlasChooser(page);
  await page.getByLabel('Inspect a study').selectOption(anchor);
  let card = page.locator('.rc-node-with-bridge').filter({ has: page.locator(target) });
  for (let index = 0; !(await card.count()) && index < 15; index++) {
    const next = page.getByRole('button', { name: edge.kind === 'premise-relevance' ? 'Next premises' : 'Next related studies', exact: true });
    assert.ok(await next.count() && await next.isEnabled(), `unreachable ${target}`);
    await next.click();
    card = page.locator('.rc-node-with-bridge').filter({ has: page.locator(target) });
  }
  await card.locator('.rc-explain-edge').click();
  const bridge = getResearchBridge(edge)!;
  await page.locator(`[data-rb-id="${bridge.id}"]`).waitFor();
  return bridge;
}
async function assertLayout() {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow');
  const clipped = await page.locator('.rb-room p,.rb-room h3,.rb-room h4,.rb-room button,.rb-room summary,.rb-room label').evaluateAll(elements => elements.filter(element => element.getClientRects().length && element.scrollWidth > element.clientWidth + 2).map(element => element.textContent));
  assert.deepEqual(clipped, [], 'clipped bridge text');
  const smallControls = await page.locator('.rb-room button,.rb-room summary,.rb-room .rb-choice label,.rb-room .rb-explore').evaluateAll(elements => elements.filter(element => element.getClientRects().length && element.getBoundingClientRect().height < 43.8).map(element => ({ text: element.textContent, height: element.getBoundingClientRect().height })));
  assert.deepEqual(smallControls, [], 'controls below 44px');
  const smallText = await page.locator('.rb-room p,.rb-room h4,.rb-room button,.rb-room summary,.rb-room label,.rb-room figcaption,.rb-room .rv-legend>span').evaluateAll(elements => elements.filter(element => element.getClientRects().length && Number.parseFloat(getComputedStyle(element).fontSize) < 12).map(element => ({ text: element.textContent, size: getComputedStyle(element).fontSize })));
  assert.deepEqual(smallText, [], 'essential bridge text below 12px');
}
try {
  await page.goto(base);
  await page.locator('.rc-room').waitFor();
  await check('all 182 actual atlas connections open their exact authored rationale and boundary', async () => {
    for (const edge of graph.connections) {
      const bridge = await openEdge(edge);
      assert.equal(await page.locator('.rb-room h3').innerText(), bridge.relation);
      assert.deepEqual(await page.locator('.rb-endpoint h4').allTextContents(), bridge.endpoints.map(endpoint => endpoint.label));
      if (bridge.id === 'premise:hugging-face-agent-intrusion:agency') {
        const lab = page.locator('[data-incident-inference]');
        await lab.getByRole('button', { name: /An enduring independent goal/ }).click();
        await lab.getByRole('button', { name: /03 Change the route/ }).click();
        await lab.getByRole('button', { name: 'Fits both explanations', exact: true }).click();
        assert.equal(await lab.getAttribute('data-inference'), 'enduring');
        assert.equal(await lab.getAttribute('data-evidence'), 'adaptation');
        assert.match(await lab.locator('.ii-reading').innerText(), /Changing methods.*both explanations/);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await lab.getByRole('button', { name: /Pursuit of the supplied task/ }).click();
        await lab.getByRole('button', { name: /Reach a launchpad/ }).click();
        await lab.getByRole('button', { name: 'Supports this claim', exact: true }).click();
        assert.equal(await lab.locator('.ii-mechanism').getAttribute('data-mechanism'), 'access');
        assert.match(await lab.locator('.ii-mechanism').innerText(), /Surrounding pattern/);
        assert.equal(await lab.locator('.ii-visual-verdict').getAttribute('data-editorial-role'), 'insufficient', 'editorial evidence does not follow an invalid Supports placement');
        await lab.getByRole('button', { name: /03 Change the route/ }).click();
        await lab.getByRole('button', { name: 'Supports this claim', exact: true }).click();
        assert.equal(await lab.locator('.ii-mechanism').getAttribute('data-mechanism'), 'adaptation');
        assert.match(await lab.locator('.ii-mechanism').innerText(), /Remote request.*Blocked.*Local file read.*Files returned.*No code ran.*Template flaw.*Commands ran/s);
        assert.equal(await lab.locator('.ii-visual-verdict').getAttribute('data-editorial-role'), 'supports');
        const fixedMechanism = await lab.locator('.ii-mechanism').innerHTML();
        assert.equal(await lab.locator('.ii-graph-trace').evaluate(el => getComputedStyle(el).animationName), 'ii-selection-trace');
        assert.match(await lab.locator('.ii-graph-trace').getAttribute('d') ?? '', /H404$/);
        await lab.getByRole('button', { name: /An enduring independent goal/ }).click();
        assert.equal(await lab.locator('.ii-mechanism').innerHTML(), fixedMechanism, 'claim changes leave the historical mechanism fixed');
        assert.match(await lab.locator('.ii-graph-trace').getAttribute('d') ?? '', /H324$/, 'stronger inference trace stops before the untested gap');
        await page.waitForFunction(() => document.querySelector('.ii-drawing')?.getAnimations({ subtree: true }).every(animation => animation.playState === 'finished'));
        await page.emulateMedia({ reducedMotion: 'reduce' });
        assert.equal(await lab.locator('.ii-graph-trace').evaluate(el => getComputedStyle(el).display), 'none');
        assert.equal(await lab.getAttribute('data-inference'), 'enduring');
        for (const width of [1440, 390, 320]) {
          await page.setViewportSize({ width, height: 844 });
          await assertLayout();
          assert.equal(await lab.locator('.ii-depth[open]').count(), 0, 'depth starts optional');
          await lab.locator('.ii-connection').screenshot({ path: `${output}/incident-inference-${width}.png` });
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
        await lab.locator('.ii-source-depth>summary').click();
        await lab.getByRole('button', { name: 'METR / Redwood Agent behavior', exact: true }).click();
        assert.match(await lab.locator('.ii-source-selector').innerText(), /fool the automated scorer/);
        assert.equal(await lab.locator('.ii-action-chain').getAttribute('data-lens'), 'behavior');
        await lab.locator('.ii-record-source>summary').click();
        assert.match(await lab.locator('.ii-record-source').innerText(), /Hugging Face security team/i);
        assert.ok(await lab.locator('a[href*="#vector-1-hdf5-external-raw-storage-file-read"]').count());
        assert.ok(await lab.locator('a[href*="#vector-2-jinja2-template-injection"]').count());
        assert.match(await page.locator('.rb-endpoint-1 .rb-explore').getAttribute('href') ?? '', /inference=enduring&evidence=adaptation/);
      } else {
        assert.ok((await page.locator('.rb-panel').innerText()).includes(bridge.connection));
        await page.locator('.rb-lenses').getByRole('button', { name: 'Where it stops' }).click();
        assert.ok((await page.locator('.rb-panel').innerText()).includes(bridge.inference));
      }
      await page.getByRole('button', { name: 'Back to this connection' }).click();
      assert.equal(await page.locator('.rb-room').count(), 0);
    }
  });
  const premise = graph.connections.find(edge => edge.kind === 'premise-relevance' && edge.studyId === 'emergent-misalignment' && edge.claimId === 'generalization')!;
  await check('source destinations and reading depth retain original corpus metadata', async () => {
    const bridge = await openEdge(premise);
    await page.locator('.rb-provenance>summary').click();
    for (const endpoint of bridge.endpoints) for (const source of endpoint.sources) assert.ok(await page.locator(`.rb-provenance a[href="${source.url}"]`).count());
    assert.ok((await page.locator('.rb-provenance').innerText()).includes('Selected paper sections'));
    assert.ok((await page.locator('.rb-provenance').innerText()).includes('not an empirical result'));
    await page.locator('.rb-provenance>summary').click();
  });
  await check('a selected inference choice reveals a bounded explanation without saving progress', async () => {
    const before = await page.evaluate(() => (window as unknown as { __bridgeStorageWrites?: number }).__bridgeStorageWrites ?? 0);
    const id = await page.locator('.rb-room').getAttribute('data-rb-id');
    const puzzle = BRIDGE_INFERENCE_CHECKS[id!];
    await page.locator('.rb-try>summary').click();
    assert.ok(await page.locator('.rb-reveal').isDisabled());
    await page.getByLabel(puzzle.choices[1 - puzzle.warranted], { exact: true }).check();
    await page.locator('.rb-reveal').click();
    assert.equal(await page.locator('.rb-revealed>strong').innerText(), 'That takes an untested step');
    assert.ok((await page.locator('.rb-revealed').innerText()).includes(getResearchBridge(premise)!.inference));
    await page.getByLabel(puzzle.choices[puzzle.warranted], { exact: true }).check();
    assert.ok(await page.locator('.rb-revealed').isHidden());
    await page.locator('.rb-reveal').click();
    assert.equal(await page.locator('.rb-revealed>strong').innerText(), 'This keeps the inference bounded');
    assert.equal(await page.evaluate(() => (window as unknown as { __bridgeStorageWrites?: number }).__bridgeStorageWrites ?? 0), before);
    await page.locator('.rb-try>summary').click();
  });
  await check('method lens operates the actual study illustration alongside premise assumptions', async () => {
    await page.locator('.rb-lenses').getByRole('button', { name: 'Methods', exact: true }).click();
    const mechanism = page.locator('.rb-room .rv-mechanism');
    assert.equal(await mechanism.count(), 1);
    assert.equal(await mechanism.getAttribute('data-study'), 'emergent-misalignment');
    assert.equal(await mechanism.getAttribute('data-state'), '0');
    await mechanism.locator('.rv-advance').click();
    assert.equal(await mechanism.getAttribute('data-state'), '1');
    assert.ok(await page.getByRole('heading', { name: 'What the premise needs' }).isVisible());
    assert.ok(await page.locator('.rb-assumptions li').count() > 0);
    await page.locator('.rb-method-note>summary').first().click();
    assert.ok((await page.locator('.rb-method-note').first().innerText()).includes(getResearchBridge(premise)!.endpoints[0].method));
    await page.locator('.rb-method-note>summary').first().click();
  });
  await check('lenses, method mechanisms and inference choices stay readable at 1440, 1024, 768, 390 and 320px', async () => {
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const lens of ['Questions', 'Methods', 'What follows', 'Where it stops']) {
        await page.locator('.rb-lenses').getByRole('button', { name: lens, exact: true }).click();
        await assertLayout();
        if (lens === 'Methods' && (width === 1440 || width === 320)) await page.locator('.rb-room').screenshot({ path: `${output}/bridge-method-${width}.png` });
      }
      await page.locator('.rb-try>summary').click();
      await assertLayout();
      if (width === 320) await page.locator('.rb-room').screenshot({ path: `${output}/bridge-inference-320.png` });
      await page.locator('.rb-try>summary').click();
    }
  });
  const pair = graph.connections.find(edge => edge.kind === 'related-reading' && edge.studyIds.includes('ai-control') && edge.studyIds.includes('shutdown-resistance'))!;
  await check('related-reading comparison operates both source mechanisms independently', async () => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const bridge = await openEdge(pair);
    await page.locator('.rb-lenses').getByRole('button', { name: 'Methods', exact: true }).click();
    const mechanisms = page.locator('.rb-room .rv-mechanism');
    assert.equal(await mechanisms.count(), 2);
    assert.deepEqual(await mechanisms.evaluateAll(elements => elements.map(element => element.getAttribute('data-study'))), bridge.endpoints.map(endpoint => endpoint.id));
    await mechanisms.first().locator('.rv-advance').click();
    assert.equal(await mechanisms.first().getAttribute('data-state'), '1');
    assert.equal(await mechanisms.last().getAttribute('data-state'), '0');
    await assertLayout();
    await page.locator('.rb-room').screenshot({ path: `${output}/bridge-pair-method-desktop.png` });
    await page.setViewportSize({ width: 320, height: 844 });
    await assertLayout();
    await page.locator('.rb-room').screenshot({ path: `${output}/bridge-pair-method-320.png` });
  });
  await check('keyboard lens use, return focus, per-edge reset and atlas navigation work', async () => {
    const questions = page.locator('.rb-lenses').getByRole('button', { name: 'Questions', exact: true });
    await questions.focus(); await page.keyboard.press('Enter');
    assert.equal(await questions.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Back to this connection' }).click();
    await page.waitForFunction(() => document.activeElement?.matches('.rc-explain-edge'));
    await page.keyboard.press('Enter');
    await page.locator('.rb-room').waitFor();
    assert.equal(await page.locator('.rb-lenses').getByRole('button', { name: 'Questions', exact: true }).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.rb-try').getAttribute('open'), null);
    await page.locator('.rb-explore').first().click();
    assert.equal(await page.locator('.rb-room').count(), 0);
    await page.waitForFunction(() => document.activeElement?.matches('.rc-focus h2'));
  });
  assert.deepEqual(errors, []);
  // App configuration may be requested, but no bridge interaction creates API requests.
  assert.ok(requests.every(url => /\/api\/observatory\//.test(url)), `unexpected API request ${requests.join(', ')}`);
  await writeFile(`${output}/research-bridge-results.json`, JSON.stringify({ url: base, checks, errors, blockedAPIRequests: requests }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, errors, output }, null, 2));
} finally { await browser.close(); }
