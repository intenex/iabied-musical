/** Local interaction and layout checks. Isolated Chromium; provider endpoints are blocked. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { NO_APP_COPY } from '../../render/browser.ts';
import { RESEARCH_CATEGORIES, RESEARCH_STUDIES } from '../../src/observatory/research/index.ts';
import { ARGUMENT_CLAIMS } from '../../src/observatory/content.ts';
import { RESEARCH_CONNECTION_GRAPH as graph, relatedStudies, studiesForClaim } from '../../src/observatory/research-connections-model.ts';

/** Exercise the native disclosure before interacting with its optional controls. */
async function openAtlasChooser(page: import('playwright-core').Page) {
  if (await page.locator('.rc-chooser').getAttribute('open') === null) {
    await page.locator('.rc-chooser > summary').click();
  }
}

const base = process.env.OBSERVATORY_CONNECTIONS_QA_URL ?? `${process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/'}#/research/connections`;
const output = new URL('../../out/observatory-connections-qa/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, reducedMotion: 'reduce' });
const errors: string[] = [], checks: string[] = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":false,"requiresAccessCode":true,"availableProviders":[]}' }));
await page.route('https://**/*', route => route.abort());
page.setDefaultTimeout(12_000);
async function check(name: string, action: () => Promise<void> | void) { await action(); checks.push(name); }
async function noOverflow() {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal page overflow');
  const clipped = await page.locator('.rc-node,.rc-focus h2,.rc-detail p,.rc-field').evaluateAll(elements => elements.filter(element => element.scrollWidth > element.clientWidth + 2).map(element => element.textContent));
  assert.deepEqual(clipped, [], 'clipped atlas labels');
}
try {
  await page.goto(base);
  await page.locator('.rc-room').waitFor();
  await check('real corpus counts, one page heading and direct all-studies entry', async () => {
    assert.equal(await page.locator('.rc-room h1').count(), 1);
    assert.ok((await page.locator('.rc-edition').innerText()).includes(`${RESEARCH_STUDIES.length} studies · ${ARGUMENT_CLAIMS.length} premises`));
    assert.equal(await page.getByRole('link', { name: 'Browse all studies' }).getAttribute('href'), '#/research');
    assert.equal(await page.locator('.rc-field').count(), RESEARCH_CATEGORIES.length);
    for (let index = 0; index < RESEARCH_CATEGORIES.length; index++) assert.ok((await page.locator('.rc-field').nth(index).innerText()).includes(`${RESEARCH_STUDIES.filter(study => study.category === RESEARCH_CATEGORIES[index].id).length} studies`));
  });
  await check('the atlas starts with one connection; optional filters can be cleared without losing keyboard focus', async () => {
    const chooser = page.locator('.rc-chooser'), summary = chooser.locator(':scope > summary');
    assert.equal(await chooser.getAttribute('open'), null);
    assert.ok(await page.getByLabel('Follow one connection').isVisible());
    await summary.focus(); await page.keyboard.press('Enter');
    await page.getByLabel('Search the atlas').fill('deception');
    await summary.click();
    assert.equal(await chooser.getAttribute('open'), null);
    assert.ok((await page.locator('.rc-active-filters').innerText()).includes('deception'));
    await page.getByRole('button', { name: 'Clear filters', exact: false }).focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.matches('.rc-chooser > summary'));
    assert.equal(await chooser.getAttribute('open'), null);
    assert.equal(await page.locator('.rc-active-filters').count(), 0);
  });
  await check('premise connections are real and bounded; every page remains reachable', async () => {
    await openAtlasChooser(page);
    await page.getByLabel('Explore a premise').selectOption('research');
    const expected = studiesForClaim(graph, 'research').map(study => study.id);
    const seen: string[] = [];
    for (let index = 0; index < Math.ceil(expected.length / 4); index++) {
      const ids = await page.locator('[data-study-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-study-id')!));
      assert.ok(ids.length <= 4); seen.push(...ids);
      if (index < Math.ceil(expected.length / 4) - 1) await page.getByRole('button', { name: 'Next studies on this premise', exact: true }).click();
    }
    assert.deepEqual(seen, expected);
    await openAtlasChooser(page);
    await page.getByLabel('Explore a premise').selectOption('generalization');
  });
  await page.locator('.rc-atlas').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/research-connections-premise-desktop.png`, fullPage: true });
  await check('keyboard cards move with arrows, open with Enter, and focus the new neighborhood', async () => {
    const cards = page.locator('[data-rc-node]');
    await cards.first().focus(); await page.keyboard.press('ArrowRight');
    assert.ok(await cards.nth(1).evaluate(element => element === document.activeElement));
    const selectedId = await cards.nth(1).getAttribute('data-study-id');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.matches('.rc-focus h2'));
    assert.equal(await page.getByLabel('Inspect a study').inputValue(), selectedId);
  });
  await check('selected study shows only real premise and related-reading links, with method, limit and original source', async () => {
    await openAtlasChooser(page);
    await page.getByLabel('Inspect a study').selectOption('alignment-faking');
    const study = RESEARCH_STUDIES.find(study => study.id === 'alignment-faking')!;
    assert.equal(await page.locator('.rc-focus h2').innerText(), study.shortTitle);
    const claimIds = await page.locator('[data-claim-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-claim-id')!));
    assert.ok(claimIds.every(id => study.claimIds.includes(id)));
    const related = await page.locator('[data-study-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-study-id')!));
    assert.ok(related.every(id => relatedStudies(graph, study.id).some(study => study.id === id)));
    assert.equal(await page.getByRole('link', { name: 'Read the original source' }).getAttribute('href'), study.source.url);
    assert.equal(await page.getByRole('link', { name: 'Open the full study' }).getAttribute('href'), `#/research/${study.id}`);
    assert.ok((await page.getByLabel('Selected study details').innerText()).includes(study.method));
    assert.ok((await page.getByLabel('Selected study details').innerText()).includes(study.limitation));
    await page.getByText('Finding, source & further reading', { exact: true }).click();
    assert.ok((await page.getByLabel('Selected study details').innerText()).includes(study.finding));
  });
  await page.screenshot({ path: `${output}/research-connections-study-desktop.png`, fullPage: true });
  await check('a premise card opens its real argument destination and linked-study neighborhood', async () => {
    const card = page.locator('[data-claim-id]').first();
    const claimId = await card.getAttribute('data-claim-id');
    await card.click();
    assert.equal(await page.locator('.rc-atlas').getAttribute('data-focus-kind'), 'claim');
    assert.equal(await page.getByRole('link', { name: 'Inspect the whole premise' }).getAttribute('href'), `#/map/${claimId}`);
    const ids = await page.locator('[data-study-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-study-id')!));
    assert.ok(ids.length > 0 && ids.every(id => RESEARCH_STUDIES.find(study => study.id === id)?.claimIds.includes(claimId!)));
    await openAtlasChooser(page);
    await page.getByLabel('Inspect a study').selectOption('alignment-faking');
  });
  await check('field and search filters update real study membership; empty state resets', async () => {
    await openAtlasChooser(page);
    await page.getByRole('group', { name: 'Atlas research fields' }).getByRole('button', { name: /Inside the model/ }).click();
    const selected = await page.getByLabel('Inspect a study').inputValue();
    assert.equal(RESEARCH_STUDIES.find(study => study.id === selected)?.category, 'interpretability');
    await openAtlasChooser(page);
    await page.getByLabel('Search the atlas').fill('no_such_result_zzz');
    assert.equal(await page.locator('[data-rc-node]').count(), 0);
    await page.getByRole('heading', { name: 'No connections in this view.' }).waitFor();
    await page.locator('.rc-empty').getByRole('button', { name: 'Reset atlas' }).click();
    await page.waitForFunction(() => document.activeElement?.matches('.rc-chooser > summary'));
    assert.equal(await page.getByLabel('Search the atlas').inputValue(), '');
    assert.equal(await page.getByLabel('Inspect a study').locator('option').count(), RESEARCH_STUDIES.length + 1);
    await openAtlasChooser(page);
    await page.getByLabel('Search the atlas').fill('deception');
    await page.getByRole('button', { name: `All ${RESEARCH_STUDIES.length} studies` }).click();
    assert.equal(await page.getByLabel('Search the atlas').inputValue(), '');
    assert.equal(await page.getByLabel('Inspect a study').locator('option').count(), RESEARCH_STUDIES.length + 1);
  });
  await check('clearing filters reveals authored neighbors hidden by a search', async () => {
    await openAtlasChooser(page);
    await page.getByLabel('Search the atlas').fill('Alignment faking in large language models');
    await openAtlasChooser(page);
    await page.getByLabel('Inspect a study').selectOption('alignment-faking');
    assert.equal(await page.locator('[data-study-id]').count(), 0);
    await page.getByRole('button', { name: /Show all \d+ related studies/ }).click();
    assert.equal(await page.getByLabel('Search the atlas').inputValue(), '');
    assert.equal(await page.getByLabel('Inspect a study').inputValue(), 'alignment-faking');
    assert.ok(await page.locator('[data-study-id]').count() > 0);
  });
  await check('desktop and narrow layouts keep cards, details and controls readable', async () => {
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 950 });
      await noOverflow();
      assert.ok(await page.getByRole('link', { name: 'Read the original source' }).isVisible());
      assert.ok(await page.getByLabel('Search the atlas').isVisible());
      if (width === 390 || width === 320) {
        const order = await page.locator('.rc-focus,.rc-detail,.rc-lane-left').evaluateAll(elements => elements.map(element => ({ className: element.className, top: element.getBoundingClientRect().top })));
        assert.ok(order.find(item => item.className.includes('rc-detail'))!.top < order.find(item => item.className.includes('rc-lane-left'))!.top, 'mobile detail should precede further connections');
        await page.screenshot({ path: `${output}/research-connections-study-${width}.png`, fullPage: true });
      }
    }
  });
  await check('opening a distant mobile card brings the new result heading into view', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAtlasChooser(page);
    await page.getByLabel('Explore a premise').selectOption('generalization');
    const card = page.locator('[data-study-id]').last();
    const id = await card.getAttribute('data-study-id');
    await card.click();
    await page.waitForFunction(() => document.activeElement?.matches('.rc-focus h2'));
    assert.equal(await page.getByLabel('Inspect a study').inputValue(), id);
    assert.ok(await page.locator('.rc-focus h2').evaluate(element => { const rect = element.getBoundingClientRect(); return rect.top >= 0 && rect.bottom <= innerHeight; }));
    await noOverflow();
  });
  assert.deepEqual(errors, []);
  await writeFile(`${output}/research-connections-results.json`, JSON.stringify({ url: base, checks, errors }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, errors, output }, null, 2));
} finally { await browser.close(); }
