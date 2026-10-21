/** Local journey checks. Isolated data, no paid guide calls, no production writes. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { journeyHref } from '../../src/observatory/routing.ts';
import { JOURNEYS } from '../../src/observatory/journey-model.ts';
import { LEARNING_KEY } from '../../src/observatory/learning-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = new URL('../../out/observatory-qa/journey/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'reduce' });
await context.route('**/api/**', route => route.request().method() === 'GET' && new URL(route.request().url()).pathname === '/api/observatory'
  ? route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' }) : route.abort('blockedbyclient'));
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', error => errors.push(error.message));
const checks: string[] = [];
async function fits(width: number) {
  const size = await page.evaluate(() => ({ body: document.body.scrollWidth, doc: document.documentElement.scrollWidth }));
  assert.ok(size.body <= width + 1 && size.doc <= width + 1, `${width}px document fits: ${JSON.stringify(size)}`);
}

try {
  for (const width of [1440, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto(`${base}#/journey`);
    await page.locator('.jy-journey').waitFor();
    assert.equal(await page.locator('.jy-stop').count(), 5);
    assert.equal(await page.locator('.jy-count').innerText(), '0 / 5 with local activity');
    const quickStart = page.locator('.jy-quick-start');
    assert.equal(await quickStart.getAttribute('href'), journeyHref('#/wish','first-steps','wish'));
    assert.ok((await quickStart.boundingBox())!.y < 1000, `${width}px first room action is within the introductory screen`);
    await fits(width);
    await page.locator('.jy-route-panel').screenshot({ path: `${output}/trail-${width}.png` });
    const mapFits = await page.evaluate(() => {
      const legend = document.querySelector('.jy-legend')!.getBoundingClientRect();
      return [...document.querySelectorAll('.jy-stop')].every(stop => stop.getBoundingClientRect().bottom <= legend.top);
    });
    assert.ok(mapFits, `${width}px all stop labels fit above the legend`);
    await page.locator('.jy-stop').nth(4).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'jy-stop-title');
    assert.equal(await page.locator('.jy-stop[aria-pressed=true]').count(), 1);
    assert.equal(await page.locator('.jy-stop[aria-pressed=true] strong').innerText(), 'Change the test');
    await page.getByRole('button', { name: 'Follow the sources', exact: true }).click();
    assert.ok(await page.locator('.jy-source-trail a[href^="https://"]').count() > 0);
    await fits(width);
    await page.locator('.jy-inspector').screenshot({ path: `${output}/sources-${width}.png` });
    checks.push(`${width}px: 5 map stops; zero visit progress; keyboard selection focuses detail; source depth fits`);
  }

  await page.setViewportSize({ width: 1440, height: 1100 });
  for (const journey of JOURNEYS) {
    await page.goto(`${base}#/journey/${journey.id}`);
    await page.locator('.jy-stop').first().waitFor();
    assert.equal(await page.locator('.jy-path-heading h2').innerText(), journey.title);
    for (let index = 0; index < journey.stops.length; index++) {
      await page.locator('.jy-stop').nth(index).click();
      assert.equal(await page.locator('#jy-stop-title').innerText(), journey.stops[index].question);
      assert.equal(await page.locator('.jy-open').getAttribute('href'), journeyHref(journey.stops[index].href,journey.id,journey.stops[index].id));
      assert.equal(await page.getByRole('button', { name: '← Previous stop', exact: true }).isDisabled(), index === 0);
      assert.equal(await page.getByRole('button', { name: 'Next stop →', exact: true }).isDisabled(), index === 4);
      await page.getByRole('button', { name: 'Connect it', exact: true }).click();
      assert.equal(await page.locator('.jy-connection>a').getAttribute('href'), journeyHref(journey.stops[index].objection.href,journey.id,journey.stops[index].id));
    }
    checks.push(`${journey.id}: every map stop, question, launch destination and objection reachable`);
  }

  await page.goto(`${base}#/journey/first-steps`);
  await page.locator('.jy-transfer summary').click();
  await page.getByText('Measure remaining dirt beneath the rug as well as exposed dirt.', { exact: true }).click();
  await page.getByRole('button', { name: 'Check my prediction', exact: false }).click();
  assert.equal(await page.locator('.jy-count').innerText(), '1 / 5 with local activity');
  assert.equal(await page.locator('.jy-stop.answered').count(), 1);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), LEARNING_KEY);
  assert.equal(saved.records.length, 1);
  assert.equal(saved.records[0].id, 'drill-proxy');
  assert.equal(await page.locator('.jy-next-question>p').innerText(), 'What is inside a neuron?');
  await page.reload();
  await page.locator('.jy-stop[aria-pressed=true]').waitFor();
  assert.equal(await page.locator('#jy-stop-title').innerText(), 'What is inside a neuron?');
  assert.equal(await page.locator('.jy-quick-start').getAttribute('href'), journeyHref('#/learn/neuron','first-steps','neuron'));
  checks.push('Real optional checkpoint logs existing drill-proxy once, marks one related stop, survives reload and recommends the next unrecorded question');
  assert.deepEqual(errors, []);
  await writeFile(`${output}/result.json`, JSON.stringify({ checks, errors, base }, null, 2));
  console.log(JSON.stringify({ checks, errors, output }, null, 2));
} finally {
  await context.close();
  await browser.close();
}
