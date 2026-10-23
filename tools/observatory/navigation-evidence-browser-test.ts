/** Manual local regression: learned navigation and the evidence filing desk. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {GOAL_NAVIGATION_SEEDS, GOAL_NAVIGATION_DEFAULT_SEED, runGoalNavigationExperiment, rolloutGoalNavigation, type GoalNavigationExperiment} from '../../src/observatory/neural/goal-navigation-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5195/explore/';
const out = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/navigation-evidence';
await mkdir(out, {recursive: true});
const browser = await chromium.launch({channel: 'chromium', headless: true, args: [NO_APP_COPY]});
const errors: string[] = [], blocked: string[] = [], checks: string[] = [];
const experiments = new Map<number, GoalNavigationExperiment>();
for (const seed of GOAL_NAVIGATION_SEEDS) experiments.set(seed, runGoalNavigationExperiment(seed));
async function paint(page: Page) { await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))); }
async function noOverflow(page: Page) { assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal page overflow'); }
async function storage(page: Page) { return page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())); }
async function trainAndReveal(page: Page) {
  const lab = page.getByTestId('goal-navigation');
  await lab.getByRole('button', {name: 'Train the robot', exact: true}).click();
  await page.waitForFunction(() => document.querySelector('.gn-lab')?.getAttribute('data-phase') === 'trained');
  assert.equal(await lab.locator('caption').filter({hasText: 'Actual evaluation results'}).count(), 0, 'Shifted evaluation table must remain concealed after training');
  await lab.getByRole('button', {name: /Move only the beacon/}).click();
  assert.equal(await lab.locator('.gn-route').count(), 0, 'Prediction must not reveal a route');
  assert.equal(await lab.getAttribute('data-path'), '[]');
  assert.doesNotMatch(await lab.locator('.gn-ledger').innerText(), /Shifted dock arrivals/, 'Do not reveal shifted suite results during prediction');
  assert.equal(await lab.locator('caption').filter({hasText: 'Actual evaluation results'}).count(), 0, 'An expanded method disclosure must not reveal shifted results before prediction');
  assert(await lab.getByRole('button', {name: /Reveal the learned route/}).isDisabled());
  await lab.getByRole('button', {name: 'The moved beacon', exact: true}).click();
  await lab.getByRole('button', {name: /Reveal the learned route/}).click();
  await page.waitForFunction(() => document.querySelector('.gn-lab')?.getAttribute('data-phase') === 'revealed');
}
async function pathMatches(page: Page, experiment: GoalNavigationExperiment, arena: number, view: string) {
  const condition = view === 'diversified' ? experiment.diversified : view === 'damaged' ? experiment.damaged : experiment.correlated;
  const world = experiment.worlds[arena];
  const expected = rolloutGoalNavigation(condition.policy, world, view === 'capability' ? {waypoint: world.destination} : {});
  await paint(page);
  const actual = JSON.parse(await page.getByTestId('goal-navigation').getAttribute('data-path') ?? 'null');
  assert.deepEqual(actual, expected.path, `Rendered route mismatch: seed ${experiment.seed}, arena ${arena}, ${view}`);
  const result = await page.locator('.gn-side>div>h3').innerText();
  if (expected.reachedDestination) assert.match(result, /Reached the real destination/);
  else if (expected.reachedBeacon) assert.match(result, /Reached the moved beacon/);
}

try {
  for (const width of [1440, 768, 390, 320]) {
    const context = await browser.newContext({viewport: {width, height: width === 1440 ? 1000 : 844}, reducedMotion: 'reduce'});
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== new URL(base).origin || request.method() !== 'GET' || url.pathname.startsWith('/api/')) {
        blocked.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/learn/generalization`);
    const bridge = page.locator('.gn-bridge');
    await bridge.locator(':scope > summary').waitFor();
    assert.equal(await page.getByTestId('goal-navigation').count(), 0, 'Lab should load on request');
    const priorStorage = await storage(page);
    await bridge.locator(':scope > summary').focus(); await page.keyboard.press('Enter');
    const lab = page.getByTestId('goal-navigation'); await lab.waitFor();
    await trainAndReveal(page);
    const views = [['correlated', 'Original'], ['capability', 'Navigation control'], ['diversified', 'Diversified'], ['damaged', 'Damaged']] as const;
    for (const [view, label] of views) {
      await lab.getByRole('group', {name: 'Policy shown in the arena'}).getByRole('button', {name: label, exact: true}).click();
      for (const arena of [0, 31]) {
        await lab.getByRole('combobox', {name: 'Held-out arena'}).selectOption(String(arena));
        await pathMatches(page, experiments.get(GOAL_NAVIGATION_DEFAULT_SEED)!, arena, view);
      }
    }
    await lab.getByRole('group', {name: 'Policy shown in the arena'}).getByRole('button', {name: 'Original', exact: true}).click();
    await lab.getByRole('combobox', {name: 'Held-out arena'}).selectOption('0');
    const slider = lab.getByRole('slider', {name: 'Inspect route move'});
    await slider.focus(); await slider.press('Home'); assert.equal(await slider.inputValue(), '0');
    await lab.getByRole('button', {name: 'Replay actual learned route'}).click();
    assert.equal(await slider.inputValue(), await slider.getAttribute('max'), 'Reduced motion should reveal the full route immediately');
    await noOverflow(page);
    await lab.screenshot({path: `${out}/navigation-${width}.png`});
    await bridge.locator(':scope > summary').click(); assert(await lab.isHidden());
    await bridge.locator(':scope > summary').click(); assert.equal(await lab.getAttribute('data-phase'), 'revealed', 'Closing preserves the learned run');
    assert.equal(await storage(page), priorStorage, 'Local experiment must not create learning credit or persistent records');
    checks.push(`${width}: lazy lab, hidden prediction, four policy/control views, actual paths, keyboard slider, reduced replay, close/reopen, no storage or overflow`);

    if (width === 1440) {
      await lab.locator('.gn-method>summary').click();
      for (const seed of GOAL_NAVIGATION_SEEDS) {
        await lab.getByRole('combobox', {name: 'Starting seed'}).selectOption(String(seed));
        await trainAndReveal(page);
        for (let arena = 0; arena < 32; arena++) {
          await lab.getByRole('combobox', {name: 'Held-out arena'}).selectOption(String(arena));
          await pathMatches(page, experiments.get(seed)!, arena, 'correlated');
        }
      }
      checks.push('All four fixed seeds × all 32 held-out arenas: actual displayed original-policy paths and truthful success/failure text');
    }

    await page.goto(`${base}#/sources`);
    await page.locator('.rr-optional-desk > summary').click();
    await page.locator('.rr-workbench').waitFor();
    const sourceStorage = await storage(page);
    const buttonNames = ['File as an observed finding', 'File as an argument or inference', 'File as an analogy or scenario', 'File as an authored toy model', 'File as an observed finding', 'File as an analogy or scenario'];
    await page.getByRole('button', {name: 'File as an argument or inference', exact: true}).focus(); await page.keyboard.press('Enter');
    assert.match(await page.locator('.rr-response').innerText(), /You chose/);
    await page.getByRole('button', {name: 'How it was made', exact: true}).click();
    assert((await page.locator('.rr-source-links a').count()) >= 2, 'Research case needs sources');
    await page.getByRole('button', {name: 'Try this one again', exact: true}).click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'File as an observed finding');
    for (let index = 0; index < buttonNames.length; index++) {
      await page.getByRole('button', {name: buttonNames[index], exact: true}).click();
      assert.match(await page.locator('.rr-response').innerText(), /That distinction holds/);
      if (index < buttonNames.length - 1) await page.getByRole('button', {name: 'Next case', exact: true}).click();
    }
    assert.match(await page.locator('.rr-bench-footer>span').innerText(), /6 of 6/);
    assert.equal(await page.locator('.rr-drawer-slot>span:not(.rr-slot-line)').count(), 6, 'Every examined case has an actual filed marker');
    await page.locator('.rr-method-details summary').filter({hasText: 'Chapter & section locators'}).click();
    assert((await page.locator('.rr-all-locators li').count()) >= 20, 'Preserve chapter locators');
    assert.equal(await storage(page), sourceStorage, 'Filing claims must not write storage');
    await noOverflow(page);
    await page.screenshot({path: `${out}/evidence-${width}.png`, fullPage: true});
    await page.reload(); await page.locator('.rr-bench-footer>span').waitFor();
    assert.match(await page.locator('.rr-bench-footer>span').innerText(), /0 of 6/, 'Filing state is ephemeral');
    checks.push(`${width}: keyboard wrong answer, retry, six categories/feedback/source links, filed markers, locators, ephemeral state, no overflow`);
    await context.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
} finally {
  await browser.close();
  await writeFile(`${out}/result.json`, JSON.stringify({base, checks, errors, blocked, scope: 'Local Chromium; route rendering compared with model outputs, with independent numerical review separate.'}, null, 2) + '\n');
}
console.log(JSON.stringify({checks: checks.length, errors, blocked}));
