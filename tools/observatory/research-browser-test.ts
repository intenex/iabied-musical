/** Bounded local research-library review. No paid/provider requests; records findings instead of hiding failed checks. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { NO_APP_COPY } from '../../render/browser.ts';
import { RESEARCH_STUDIES, RESEARCH_CATEGORIES, READING_TRAILS } from '../../src/observatory/research/index.ts';
import { ARGUMENT_CLAIMS } from '../../src/observatory/content.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? process.env.OBSERVATORY_QA_OUTPUT ?? new URL('../../out/observatory-qa/twentyfourth-research/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(15000);
const checks: string[] = [], findings: Array<{ check: string; error: string }> = [], errors: string[] = [];
const overflow: Array<unknown> = [];
page.on('pageerror', error => errors.push(error.message));
// Fail closed if a later page change unexpectedly tries generation during this read-only review.
await page.route('**/api/observatory', route => route.fulfill({ status: 200, contentType: 'application/json',
  body: JSON.stringify({ enabled: false, availableProviders: [], requiresAccessCode: true }) }));
async function check(name: string, run: () => void | Promise<void>) {
  try { await run(); checks.push(name); } catch (error) { findings.push({ check: name, error: error instanceof Error ? error.message : String(error) }); }
}
async function room(id?: string) {
  await page.goto(`${base}#/research${id ? `/${id}` : ''}`);
  if (id && RESEARCH_STUDIES.some(s => s.id === id)) await page.locator('.ob-dossier h1').filter({ hasText: RESEARCH_STUDIES.find(s => s.id === id)!.shortTitle }).waitFor();
  else await page.locator('#incident-entry-title').waitFor();
}
async function measureOverflow(route: string, width: number) {
  const result = await page.evaluate(() => ({ viewport: innerWidth, body: document.body.scrollWidth, document: document.documentElement.scrollWidth,
    offenders: Array.from(document.querySelectorAll('main *')).filter(el => { const rect = el.getBoundingClientRect(); return rect.width > 0 && (rect.left < -.5 || rect.right > innerWidth + .5); })
      .slice(0, 6).map(el => ({ tag: el.tagName, class: el.className, text: el.textContent?.slice(0, 90) })) }));
  if (result.body > result.viewport + 1 || result.document > result.viewport + 1) overflow.push({ route, width, ...result });
}
try {
  await check('Unique route IDs, HTTPS original/additional sources, existing category/claim/related/trail references', () => {
    assert.ok(RESEARCH_STUDIES.length >= 56); assert.equal(new Set(RESEARCH_STUDIES.map(s => s.id)).size, RESEARCH_STUDIES.length);
    const ids = new Set(RESEARCH_STUDIES.map(s => s.id)); const claims = new Set(ARGUMENT_CLAIMS.map(c => c.id));
    for (const study of RESEARCH_STUDIES) {
      assert.match(study.id, /^[a-z0-9-]+$/); assert.ok(RESEARCH_CATEGORIES.some(c => c.id === study.category), study.id);
      for (const source of [study.source, ...(study.additionalSources ?? [])]) assert.equal(new URL(source.url).protocol, 'https:', `${study.id}: ${source.url}`);
      for (const id of study.claimIds) assert.ok(claims.has(id), `${study.id}: missing claim ${id}`);
      for (const id of study.relatedIds ?? []) assert.ok(ids.has(id), `${study.id}: missing related ${id}`);
      assert.ok(study.source.label && study.finding && study.limitation && study.reviewedOn && study.readingDepth, study.id);
      if (study.visual.values) {
        assert.equal(study.visual.kind, 'comparison'); assert.equal(study.visual.labels.length, study.visual.values.length);
        assert.ok(study.visual.values.every(v => Number.isFinite(v) && v >= 0)); assert.ok(study.visual.unit && study.visual.caption);
      }
    }
    for (const trail of READING_TRAILS) for (const id of trail.ids) assert.ok(ids.has(id), `${trail.id}: missing ${id}`);
  });
  await room();
  await check('Collection starts with 12 cards; every record and original source remains explicitly available', async () => {
    assert.equal(await page.locator('.ob-study-card').count(), 12);
    assert.equal(await page.locator('.ob-study-preview[open]').count(), 0);
    await page.getByRole('button', { name: `Show all ${RESEARCH_STUDIES.length} matching records`, exact: true }).click();
    assert.equal(await page.locator('.ob-study-card').count(), RESEARCH_STUDIES.length);
    assert.equal(await page.locator('.ob-study-actions a[href^="https://"]').count(), RESEARCH_STUDIES.length);
  });
  await page.screenshot({ path: `${output}/research-desktop.png` });
  await page.locator('#research-collection').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/research-collection-desktop.png` });
  await check('Collection jump focuses its destination and the next Tab enters search', async () => {
    await page.getByRole('link', { name: 'Go to the collection', exact: false }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'research-collection');
    await page.keyboard.press('Tab');
    assert.equal(await page.getByLabel('Search research & incidents').evaluate(el => el === document.activeElement), true);
  });
  await check('Visible card headline finds its research record', async () => {
    const search=page.getByLabel('Search research & incidents');
    await search.fill('A move predictor');
    await page.locator('.ob-study-title[href="#/research/othello-world-model"]').waitFor();
    assert.equal(await page.locator('.ob-study-card').count(),1);
    await search.fill('');
    await page.waitForFunction(()=>document.querySelectorAll('.ob-study-card').length===12);
  });
  await check('Category selection works with keyboard and announces result count', async () => {
    const choice = page.getByRole('group', { name: 'Research subject' }).getByRole('button', { name: 'Inside the model', exact: true });
    await choice.focus(); await page.keyboard.press('Space');
    assert.equal(await choice.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.ob-study-card').count(), Math.min(12, RESEARCH_STUDIES.filter(s => s.category === 'interpretability').length));
    assert.ok(await page.locator('.ob-research-count[role="status"]').innerText());
  });
  await check('Search, signal/evidence filters, sort, empty state and reset work together', async () => {
    await page.getByRole('group', { name: 'Research subject' }).getByRole('button', { name: 'All subjects', exact: true }).click();
    await page.getByLabel('What kind of result?').selectOption('progress');
    assert.equal(await page.locator('.ob-study-card').count(), Math.min(12, RESEARCH_STUDIES.filter(s => s.signal === 'progress').length));
    await page.getByLabel('Evidence type').selectOption('experiment');
    assert.equal(await page.locator('.ob-study-card').count(), Math.min(12, RESEARCH_STUDIES.filter(s => s.signal === 'progress' && s.evidence === 'experiment').length));
    await page.getByLabel('Search research & incidents').fill('monosemanticity');
    assert.equal(await page.locator('.ob-study-card').count(), 2);
    const matching = await page.locator('.ob-study-title').evaluateAll(els => els.map(el => el.getAttribute('href')!.split('/').at(-1)).sort());
    assert.deepEqual(matching, ['monosemantic-features', 'scaling-monosemanticity']);
    await page.getByLabel('Search research & incidents').fill('zzzz-no-matching-study');
    await page.getByText('No records match these filters.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
    assert.equal(await page.locator('.ob-study-card').count(), 12);
    assert.equal(await page.getByLabel('What kind of result?').inputValue(), 'all');
    assert.equal(await page.getByLabel('Evidence type').inputValue(), 'all');
    await page.getByLabel('Reading order').selectOption('oldest');
    assert.match(await page.locator('.ob-study-card').first().locator('.ob-study-meta').innerText(), /2016/);
    await page.getByLabel('Reading order').selectOption('newest');
    assert.match(await page.locator('.ob-study-card').first().locator('.ob-study-meta').innerText(), /2026/);
    await page.getByLabel('Reading order').selectOption('editorial');
  });
  await check('Reported settings are separately selectable and labeled on every result', async () => {
    for (const [value,label] of [['incident','Real-world incident'],['authorized-demonstration','Authorized security test'],['controlled-evaluation','Controlled trial']]) {
      await page.getByLabel('Evidence type').selectOption(value);
      const expected=RESEARCH_STUDIES.filter(study=>value==='incident'?study.evidence==='incident':study.incident?.classification===value);
      await page.waitForFunction(count=>document.querySelectorAll('.ob-study-card').length===count,Math.min(12,expected.length));
      assert.deepEqual(await page.locator('.ob-study-title').evaluateAll(els=>els.map(el=>el.getAttribute('href')!.split('/').at(-1))),expected.slice(0,12).map(study=>study.id));
      assert.ok((await page.locator('.ob-study-setting').allTextContents()).every(text=>text===label));
    }
    await page.getByLabel('Evidence type').selectOption('all');
  });
  await check('Reading journey opens with keyboard and exposes its canonical source stations', async () => {
    const summary = page.locator('.rt-explorer > summary'); await summary.focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('.rt-explorer').getAttribute('open'), '');
    assert.equal(await page.locator('.rt-stations button').count(), READING_TRAILS[0].ids.length);
    assert.equal(await page.locator('.rt-dossier-link').getAttribute('href'), `#/research/${READING_TRAILS[0].ids[0]}`);
  });
  await check('Compare has a two-record bound and moves keyboard focus to methods/limits', async () => {
    await page.locator('.ob-study-actions button').nth(0).click();
    assert.equal(await page.getByRole('button', { name: 'Compare studies' }).isDisabled(), true);
    await page.locator('.ob-study-actions button').nth(1).click();
    assert.equal(await page.locator('.ob-study-actions button').nth(2).isDisabled(), true);
    const compare = page.getByRole('button', { name: 'Compare studies' }); await compare.focus(); await page.keyboard.press('Enter');
    await page.locator('.ob-research-comparison').waitFor();
    await page.waitForFunction(() => document.activeElement?.classList.contains('ob-research-comparison'));
    assert.equal(await page.locator('.ob-comparison-columns article').count(), 2);
    if (!await page.locator('.ob-comparison-lenses').isVisible()) await page.locator('details').filter({has:page.locator('.ob-comparison-lenses')}).locator('summary').first().click();
    for (const dimension of ['Question', 'Method', 'Finding', 'Limit']) {
      await page.locator('.ob-comparison-lenses').getByRole('button', { name: new RegExp(dimension) }).click();
      assert.equal(await page.locator('.ob-comparison-columns dt').filter({ hasText: dimension }).count(), 2);
      assert.equal(await page.locator('.ob-comparison-columns dd').count(), 2);
    }
    await page.screenshot({ path: `${output}/research-compare-desktop.png` });
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    assert.equal(await page.locator('.ob-compare-dock').count(), 0);
    assert.equal(await page.locator('.ob-research-comparison').count(), 0);
  });
  await check('Dossier detours preserve the collection filters, batch and selected-card focus', async () => {
    await room();
    await page.getByRole('group', { name: 'Research subject' }).getByRole('button', { name: 'Inside the model', exact: true }).click();
    await page.getByLabel('Reading order').selectOption('oldest');
    await page.getByLabel('Search research & incidents').fill('features');
    const filteredTitles = await page.locator('.ob-study-title').allTextContents();
    assert.ok(filteredTitles.length > 0);
    const selectedHref = await page.locator('.ob-study-title').first().getAttribute('href');
    await page.locator('.ob-study-title').first().click();
    await page.locator('.ob-dossier h1').waitFor();
    await page.goBack();
    await page.locator('#incident-entry-title').waitFor();
    assert.equal(await page.getByLabel('Search research & incidents').inputValue(), 'features');
    assert.equal(await page.getByLabel('Reading order').inputValue(), 'oldest');
    assert.equal(await page.getByRole('group', { name: 'Research subject' }).getByRole('button', { name: 'Inside the model', exact: true }).getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await page.locator('.ob-study-title').allTextContents(), filteredTitles);
    await page.waitForFunction(href => document.activeElement?.getAttribute('href') === href, selectedHref);
    await page.getByLabel('Search research & incidents').fill('');
    await page.getByRole('group', { name: 'Research subject' }).getByRole('button', { name: 'All subjects', exact: true }).click();
    await page.getByLabel('Reading order').selectOption('editorial');
    await page.getByRole('button', { name: 'Show 12 more records', exact: false }).click();
    const laterHref = await page.locator('.ob-study-title').nth(18).getAttribute('href');
    await page.locator('.ob-study-title').nth(18).click();
    await page.locator('.ob-dossier h1').waitFor();
    await page.getByRole('link', { name: 'The research collection', exact: false }).first().click();
    await page.locator('#incident-entry-title').waitFor();
    assert.equal(await page.locator('.ob-study-card').count(), 24);
    await page.waitForFunction(href => document.activeElement?.getAttribute('href') === href, laterHref);
  });
  for (const study of RESEARCH_STUDIES) await check(`Dossier route ${study.id}`, async () => {
    await room(study.id);
    assert.equal(await page.locator('.ob-dossier h1').innerText(), study.shortTitle);
    assert.equal(await page.getByRole('link', { name: 'Read the original' }).getAttribute('href'), study.source.url);
    assert.equal(await page.locator('.ob-dossier-connections li a').count(), study.claimIds.length);
    const links = await page.locator('.ob-dossier a[href^="#/research/"]').evaluateAll(els => els.map(el => el.getAttribute('href')!.split('/').at(-1)));
    assert.ok(links.every(id => RESEARCH_STUDIES.some(s => s.id === id)));
  });
  await check('Direct dossier reload and claim navigation resolve', async () => {
    await room('alignment-faking'); await page.reload();
    await page.locator('.ob-dossier h1').filter({ hasText: 'Looking aligned during training' }).waitFor();
    await page.screenshot({ path: `${output}/research-dossier-desktop.png`, timeout: 30000 });
    await page.locator('.ob-dossier-connections li a').first().click();
    await page.locator('#ob-atlas-claim-title').waitFor(); assert.ok(page.url().includes('#/map/'));
  });
  await check('Unknown dossier has an explicit fallback notice', async () => {
    await room('not-a-study'); await page.getByText('That study isn’t in this edition of the library.', { exact: false }).waitFor();
    assert.equal(await page.locator('.ob-study-card').count(), 12);
  });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await room(); await measureOverflow('research', width);
    await page.screenshot({ path: `${output}/research-mobile-${width}.png` });
    assert.equal(await page.locator('.ob-study-card').count(), 12);
    await page.locator('.ob-study-preview summary').first().click();
    await page.locator('.ob-study-preview[open]').locator('svg, .ir-replay').first().waitFor();
    await page.locator('.ob-study-card').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/research-collection-${width}.png` });
    await page.locator('.ob-study-actions button').nth(0).click();
    await page.locator('.ob-study-actions button').nth(1).click();
    await page.getByRole('button', { name: 'Compare studies' }).click();
    await page.locator('.ob-research-comparison').waitFor();
    await measureOverflow('research/compare', width);
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    for (const study of RESEARCH_STUDIES) { await room(study.id); await measureOverflow(`research/${study.id}`, width); }
    await room('ai-control'); await page.screenshot({ path: `${output}/research-dossier-${width}.png` });
  }
  await check('Every library/dossier route has no horizontal overflow at 390px and 320px', () => assert.deepEqual(overflow, []));
  await check('No browser runtime errors', () => assert.deepEqual(errors, []));
} finally {
  await writeFile(`${output}/research-browser.json`, JSON.stringify({ date: new Date().toISOString(), browser: 'Chrome for Testing; channel chromium',
    base, studyCount: RESEARCH_STUDIES.length, checks, findings, overflow, errors, limitations: ['Original-source HTTPS is checked structurally; full source content is fact-checked separately.', 'No screen reader or physical-device test.', 'No paid calls.'] }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, findings, overflow, errors }, null, 2));
  await browser.close();
}
if (findings.length) process.exitCode = 1;
