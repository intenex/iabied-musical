/**
 * Manual, local experience regression test. No AI/API requests are allowed.
 * Run: ./node_modules/.bin/tsx tools/observatory/experience-gauntlet-browser-test.ts
 * OBSERVATORY_QA_URL defaults to http://127.0.0.1:5188/explore/.
 * OBSERVATORY_SITE_QA_URL defaults to http://127.0.0.1:5193/; set to "skip" to omit.
 * Screenshots and a machine-readable report go to out/observatory-qa/next-gauntlet/.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Locator, type Page } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = (process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/').split('#')[0];
const site = process.env.OBSERVATORY_SITE_QA_URL === 'skip' ? undefined
  : process.env.OBSERVATORY_SITE_QA_URL ?? 'http://127.0.0.1:5193/';
const out = process.env.EXPERIENCE_QA_OUT ?? 'out/observatory-qa/next-gauntlet';
type Receipt = { name: string; width: number; status: 'passed' | 'failed'; evidence?: unknown; error?: string };
const receipts: Receipt[] = [];
const blockedRequests: { method: string; pathname: string }[] = [];
const pageErrors: string[] = [];
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chromium', headless: true,
  args: [NO_APP_COPY, '--force-color-profile=srgb'] });

async function paint(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function room(page: Page, section: string) {
  await page.goto(`${base}#/${section}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!document.querySelector('main h1') && !document.querySelector('.ob-loading'), undefined, { timeout: 90_000 });
  await paint(page);
}
async function rect(locator: Locator) {
  const box = await locator.boundingBox();
  assert(box && box.width > 0 && box.height > 0, 'Expected a rendered element');
  return box;
}
async function visible(page: Page, locator: Locator) {
  const box = await rect(locator), viewport = page.viewportSize()!;
  assert(box.y >= -1 && box.y + box.height <= viewport.height + 1, `Element is outside viewport: ${JSON.stringify(box)}`);
  return box;
}
async function focused(page: Page, selector: string) {
  assert(await page.locator(selector).evaluate(el => el === document.activeElement), `Expected focus on ${selector}`);
}
async function check(page: Page, name: string, width: number, work: () => Promise<unknown>) {
  try {
    const evidence = await work();
    await paint(page);
    await page.screenshot({ path: `${out}/suite-${name}-${width}.png` });
    receipts.push({ name, width, status: 'passed', evidence });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    receipts.push({ name, width, status: 'failed', error: message });
    await page.screenshot({ path: `${out}/suite-${name}-${width}-failed.png` }).catch(() => {});
  }
}

try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 },
      deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await context.route('**/*', async route => {
      const request = route.request(), pathname = new URL(request.url()).pathname;
      const allowedOrigin = new URL(request.url()).origin === new URL(base).origin
        || (site && new URL(request.url()).origin === new URL(site).origin);
      if (!allowedOrigin || /^\/api(?:\/|$)/.test(pathname) || request.method() !== 'GET') {
        blockedRequests.push({ method: request.method(), pathname });
        await route.abort();
      } else await route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', error => pageErrors.push(error.message));

    await check(page, 'neuron-local-calculation', width, async () => {
      await room(page, 'learn');
      const diagram = await visible(page, page.locator('.nn-world'));
      assert.match(await page.locator('.nn-lamp-command>output').innerText(), /^72%$/);
      const daylight = page.getByRole('slider', { name: 'Daylight', exact: true });
      await visible(page, daylight);
      await daylight.press('Home');
      assert.equal(await page.locator('.nn-lamp-command>output').innerText(), '88%', 'Darkening the room must raise the actual lamp command with the starting weights');
      await daylight.press('End');
      assert.equal(await page.locator('.nn-lamp-command>output').innerText(), '27%', 'More daylight must lower the actual lamp command');
      await page.locator('.nn-math>summary').click();
      await page.getByRole('combobox', { name: 'Choose a neuron control' }).selectOption('3');
      const slider = page.getByRole('slider', { name: 'Daylight weight', exact: true });
      await slider.focus(); await slider.press('End'); await paint(page);
      const values = JSON.parse(await page.locator('.nn-workbench').getAttribute('data-values') ?? '[]') as number[];
      const [x1, x2, w1, w2, bias] = values;
      const sum = x1 * w1 + x2 * w2 + bias, expected = Math.round(100 / (1 + Math.exp(-sum)));
      assert.equal(await page.locator('.nn-output-lens>output').innerText(), `${expected}%`);
      assert.equal(await page.locator('.nn-lamp-command>output').innerText(), `${expected}%`, 'The room and optional calculation must use the same output');
      assert.equal(await page.locator('.nn-soma>output').innerText(), sum.toFixed(3).replace('-', '−'), 'The local readout must show the actual weighted sum');
      const monitor = await visible(page, page.locator('.nn-output-stage'));
      const control = await visible(page, slider);
      return { values, sum, expected, diagram, monitor, control };
    });

    await check(page, 'training-visible-and-pausable', width, async () => {
      await room(page, 'learn/training');
      assert.equal(await page.locator('.nt-training').getAttribute('data-step'), '0');
      const startingWeights = await page.locator('.tj-job').getAttribute('data-network');
      await page.getByRole('button', { name: /Train the network/ }).click();
      await page.getByRole('button', { name: /Pause training/ }).waitFor();
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: /Pause training/ }).click(); await paint(page);
      const stopped = await page.locator('.nt-training').getAttribute('data-step');
      assert(Number(stopped) > 0, 'Training did not advance');
      assert.notEqual(await page.locator('.tj-job').getAttribute('data-network'), startingWeights, 'Training changes the weights in the visible machine');
      await page.waitForTimeout(250);
      assert.equal(await page.locator('.nt-training').getAttribute('data-step'), stopped, 'Pause must stop weight updates');
      const button = await visible(page, page.getByRole('button', { name: /Train the network/ }));
      await page.locator('.tj-machine').evaluate(el => el.scrollIntoView({ block: 'start' }));
      const machine = await visible(page, page.locator('.tj-machine'));
      const destinations = await visible(page, page.locator('.tj-destinations'));
      const verdict = await visible(page, page.locator('.tj-verdict'));
      const route = await visible(page, page.locator('.tj-route-controls'));
      assert(machine.y + machine.height <= destinations.y && destinations.y + destinations.height <= verdict.y, 'The visible machine leads into its destinations and measured answer');
      return { stopped, button, machine, destinations, verdict, route };
    });

    await check(page, 'treaty-local-payoff', width, async () => {
      await room(page, 'treaty');
      await page.locator('.tt-terms > summary').click(); await paint(page);
      const detection = page.getByRole('slider', { name: /Chance a breach is detected/ });
      await detection.focus(); await detection.press('Home'); await paint(page);
      const before = await page.locator('.fr-live-lens').innerText();
      assert.match(before, /0 × 6 = 0/); assert.match(before, /\+6 credits/); assert.match(before, /\+9 credits/);
      await detection.press('End'); await paint(page);
      const after = await page.locator('.fr-live-lens').innerText();
      assert.match(after, /1 × 6 = 6/); assert.match(after, /\+4 credits/); assert.match(after, /\+1 credits/);
      assert.match(after, /−16[\s\S]*\+16/);
      return { before, after, lens: await visible(page, page.locator('.fr-live-lens')), control: await visible(page, detection) };
    });

    await check(page, 'court-inspect-and-return', width, async () => {
      await room(page, 'court');
      const card = page.getByRole('button', { name: /EXHIBIT 08/ });
      await card.click(); await paint(page);
      await focused(page, '.ob-court-inspector');
      const inspector = await rect(page.locator('.ob-court-inspector'));
      assert(inspector.y >= -1 && inspector.y < 80, 'Selected premise did not come into view');
      assert.match(await page.locator('.ob-court-inspector h2').innerText(), /alternatives/);
      await page.getByRole('button', { name: /Choose another claim/ }).click(); await paint(page);
      assert(await card.evaluate(el => el === document.activeElement), 'Returning must focus the selected shelf card');
      return { inspector, card: await visible(page, card) };
    });

    await check(page, 'wish-predict-run-revise', width, async () => {
      await room(page, 'wish');
      assert.match(await page.locator('.ob-wish-start').innerText(), /40 camera-counted blooms[\s\S]*88 \/ 100/);
      const run = page.getByRole('button', { name: /Run the wish/ });
      assert(await run.isDisabled(), 'A prediction is required before running');
      assert(await run.evaluate(el => !!el.closest('.ob-exp-controls')), 'Run must be with the settings');
      await page.getByRole('radio', { name: /No, something gives/ }).check();
      await run.click(); await paint(page);
      await focused(page, '.ob-exp-display');
      assert.equal(await page.getByRole('region', { name: 'Your garden result' }).count(), 1);
      const result = await page.locator('.ob-exp-result').innerText();
      const scoreboard = await page.locator('.ob-wish-scoreboard').innerText();
      const scores = (scoreboard.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      for (const value of [40, 64, 88, 58]) assert(scores.includes(value), `Missing observed score ${value}`);
      assert.match(result, /28 living-flower/);
      const display = await rect(page.locator('.ob-exp-display'));
      assert(display.y >= -1 && display.y < 80, 'Run must bring the garden result into view');
      await visible(page, page.locator('.ob-wish-scoreboard'));
      await page.screenshot({ path: `${out}/suite-wish-outcome-${width}.png` });
      await page.getByRole('button', { name: /Revise the wish/ }).click(); await paint(page);
      await focused(page, '.ob-exp-controls');
      assert.equal(await page.locator('.ob-exp-result').count(), 0);
      return { scoreboard, result, display, revisedSettings: await rect(page.locator('.ob-exp-controls')) };
    });

    await check(page, 'research-paired-dimensions', width, async () => {
      await room(page, 'research');
      await page.getByRole('button', { name: /^Compare / }).first().click();
      await page.getByRole('button', { name: /^Compare / }).first().click();
      await page.getByRole('button', { name: /Compare studies/ }).click(); await paint(page);
      await page.locator('.rcomp-depth > summary').click(); await paint(page);
      const lenses = page.getByRole('group', { name: 'Compare one research dimension at a time' });
      const pairs: Record<string, string[]> = {};
      for (const label of ['Question', 'Method', 'Finding', 'Limit']) {
        const button = lenses.getByRole('button', { name: new RegExp(label) });
        await button.click(); await paint(page);
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        assert.deepEqual(await page.locator('.ob-comparison-columns dt').allTextContents(), [label, label]);
        pairs[label] = await page.locator('.ob-comparison-columns dd').allTextContents();
        assert(pairs[label].every(text => text.length > 30), 'Both studies need substantive text for the selected dimension');
      }
      assert.notEqual(pairs.Question.join(), pairs.Method.join());
      assert.equal(await page.locator('.ob-comparison-sources a').count(), 4);
      const mechanisms = page.locator('.ob-comparison-mechanisms');
      assert.equal(await mechanisms.getAttribute('open'), null, 'Optional diagrams must not bury the paired findings');
      await mechanisms.locator(':scope > summary').click(); await paint(page);
      assert.equal(await mechanisms.locator('.rv-scene,.is-mechanism').count(), 2);
      return { pairs };
    });

    await check(page, 'progress-question-first', width, async () => {
      await room(page, 'progress');
      const invitation = page.getByRole('button', { name: /Try next:/ });
      const returning = await invitation.count() > 0;
      if (returning) { await invitation.click(); await paint(page); await focused(page, '#learning-drills-title'); }
      else { await visible(page, page.locator('.ob-checkpoint-options>label').first()); }
      const question = await rect(page.locator('.ob-learning-current .ob-checkpoint'));
      const filters = await rect(page.locator('.ob-learning-topic-filter'));
      assert(question.y > 0 && question.y < (returning ? 450 : page.viewportSize()!.height), 'The current question is visible before optional filters; returning visitors are brought directly to it');
      if(width<=900) assert(filters.y > question.y + question.height, 'At compact widths the full topic atlas must follow the current question');
      else assert(filters.x+filters.width<=question.x+1, 'On desktop the topic atlas must sit beside the current question');
      return { question, filters };
    });

    if (site) await check(page, 'main-entrance-direct-paths', width, async () => {
      await page.goto(site, { waitUntil: 'networkidle' }); await paint(page);
      const watch = page.getByRole('link', { name: 'Watch the musical', exact: true });
      assert.equal(await watch.count(), 1);
      assert.equal(await watch.getAttribute('href'), '#/show');
      await visible(page, watch);
      const navigation = page.getByRole('navigation', {name:'Explore the ideas behind the musical'});
      const quick = navigation.getByRole('link');
      assert.equal(await quick.count(), 2);
      const early = await quick.evaluateAll(es => es.map(el => ({ text: el.textContent, href: el.getAttribute('href'), top: el.getBoundingClientRect().top })));
      assert.deepEqual(early.map(link=>link.href), ['/explore/#/wish','/explore/#/home/try']);
      const wish = quick.first();
      await wish.focus();
      assert(await wish.evaluate(el=>el===document.activeElement), 'The direct experiment path accepts keyboard focus');
      await wish.click();
      await page.waitForFunction(() => location.hash === '#/wish' && !!document.querySelector('main h1') && !document.querySelector('.ob-loading'), undefined, { timeout: 90_000 });
      assert.match(await page.locator('main h1').innerText(), /Be careful what/);
      return { early, destination: page.url() };
    });
    await context.close();
  }
} finally {
  await browser.close();
  const report = { generatedAt: new Date().toISOString(), base, site, receipts, blockedRequests, pageErrors };
  await writeFile(`${out}/experience-gauntlet-browser-report.json`, JSON.stringify(report, null, 2));
}
const failures = receipts.filter(item => item.status === 'failed');
console.log(`${receipts.length - failures.length}/${receipts.length} experience checks passed; ${blockedRequests.length} external/API/non-GET requests blocked.`);
for (const failure of failures) console.error(`${failure.width} ${failure.name}: ${failure.error}`);
if (failures.length || pageErrors.length) process.exitCode = 1;
