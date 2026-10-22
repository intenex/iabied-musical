/** Local causal-scene regression. Blocks external traffic, APIs and non-GETs. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, type BrowserContext} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {INCIDENT_STUDIES} from '../../src/observatory/research/incidents.ts';

const out = process.env.INCIDENT_SCENES_QA_OUT ?? 'out/observatory-qa/incident-scenes';
const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5195/explore/';
const origin = new URL(base).origin;
assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Scene QA must use a local server');
await mkdir(out, {recursive: true});
const browser = await chromium.launch({channel: 'chromium', headless: true, args: [NO_APP_COPY]});
const checks: string[] = [], errors: string[] = [];

async function isolate(context: BrowserContext) {
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    return url.origin !== origin || request.method() !== 'GET' || /(^|\/)api(\/|$)/.test(url.pathname)
      ? route.abort()
      : route.continue();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
}

try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({
      viewport: {width, height: width === 1440 ? 1000 : 844},
      reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await isolate(context);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    for (const study of INCIDENT_STUDIES) {
      await page.goto(base + '#/research/' + study.id);
      const replay = page.locator('.ir-replay');
      await replay.waitFor();
      assert.equal(await replay.locator('.is-mechanism').getAttribute('data-case'), study.id);
      assert.equal(await replay.locator('.ir-steps>button').count(), study.incident!.sequence.length);
      let previousAction = '';
      for (let step = 0; step < study.incident!.sequence.length; step++) {
        await replay.locator('.ir-steps>button').nth(step).click();
        assert.equal(await replay.getAttribute('data-step'), String(step));
        assert.equal(await replay.locator('.ir-current p').innerText(), study.incident!.sequence[step].detail);
        const action = await replay.locator('.is-action strong').innerText();
        assert.notEqual(action, previousAction, 'Each step must explain a changed causal state');
        previousAction = action;
        assert.equal(await replay.locator('.is-mechanism').getAttribute('data-phase'), String(step));
        if (width < 600) {
          await replay.locator('.ir-controls').scrollIntoViewIfNeeded();
          const proximity = await replay.locator('.is-zone[data-active=true]').evaluate(element => {
            const bounds = element.getBoundingClientRect();
            return {
              visible: Math.max(0, Math.min(innerHeight, bounds.bottom) - Math.max(0, bounds.top)),
              height: bounds.height,
            };
          });
          assert(proximity.visible >= Math.min(proximity.height * .5, 150),
            `Active causal object stays with transport: ${width}px / ${study.id} / step ${step + 1}: ${JSON.stringify(proximity)}`);
          const controls = await replay.locator('.ir-controls').boundingBox();
          assert(controls && controls.y >= 0 && controls.y + controls.height <= 845,
            `Transport is fully visible: ${width}px / ${study.id} / step ${step + 1}`);
        }
      }
      await replay.getByRole('button', {name: 'Inspect the access boundary'}).click();
      assert(await replay.locator('.is-boundary-explanation').isVisible());
      await replay.getByRole('button', {name: 'Hide access explanation'}).click();
      assert.equal(await replay.locator('.is-boundary-explanation').count(), 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `No page overflow: ${width}px / ${study.id}`);
      const overflowing = await replay.locator('.is-mechanism').evaluate(element => {
        const sceneBounds = element.getBoundingClientRect();
        return Array.from(element.querySelectorAll('*')).filter(child => {
          const bounds = child.getBoundingClientRect();
          return bounds.width > 0 && (bounds.left < sceneBounds.left - 2 || bounds.right > sceneBounds.right + 2);
        }).map(child => child.className);
      });
      assert.deepEqual(overflowing, [], `No diagram overflow: ${width}px / ${study.id}`);
      assert.equal(await page.locator('.ob-original a.ob-button').getAttribute('href'), study.source.url);
      if (width === 1440 || width === 320 && ['hugging-face-agent-intrusion', 'github-mcp-injection', 'claude-evaluation-incursions'].includes(study.id)) {
        await replay.locator('.is-mechanism').screenshot({path: `${out}/${study.id}-${width}.jpg`, type: 'jpeg', quality: 77});
      }
    }
    checks.push(`${width}px: all ${INCIDENT_STUDIES.length} cases and all steps change explanatory state; inspector, source text and primary links retained; no page/diagram overflow`);
    if (width < 600) checks.push(`${width}×844: every step keeps at least half the active causal object or 150px visible with the full transport`);
    await context.close();
  }

  const context = await browser.newContext({viewport: {width: 1440, height: 1100}, reducedMotion: 'no-preference', serviceWorkers: 'block'});
  await isolate(context);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '#/research/hugging-face-agent-intrusion');
  const replay = page.locator('.ir-replay');
  await replay.waitFor();
  await replay.getByRole('button', {name: 'Play the sequence', exact: true}).click();
  await page.waitForFunction(() => document.querySelector('.ir-replay')?.getAttribute('data-step') === '1', {}, {timeout: 12000});
  await replay.getByRole('button', {name: 'Pause replay', exact: true}).click();
  const pausedStep = await replay.getAttribute('data-step');
  await page.waitForTimeout(6200);
  assert.equal(await replay.getAttribute('data-step'), pausedStep);
  checks.push('Playback advances; explicit pause holds the causal state');

  await replay.locator('.ir-steps>button').first().click();
  await replay.getByRole('button', {name: 'Play the sequence', exact: true}).click();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(400);
  assert.equal(await replay.getAttribute('data-moving'), 'false');
  await page.waitForTimeout(6200);
  assert.equal(await replay.getAttribute('data-step'), '0');
  checks.push('Offscreen replay pauses without advancing');
  await context.close();
  assert.deepEqual(errors, []);
  await writeFile(`${out}/receipt.json`, JSON.stringify({base, checks, errors}, null, 2));
  console.log({checks, errors});
} finally {
  await browser.close();
}
