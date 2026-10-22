/** Isolated, local-only comparison QA. No persistent profile or provider requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { RESEARCH_STUDIES, getStudy } from '../../src/observatory/research/index.ts';
import { comparisonSetting } from '../../src/observatory/research-comparison-model.ts';
import { evidenceLabel } from '../../src/observatory/research-labels.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUTPUT ?? new URL('../../out/observatory-qa/twentyfourth-comparison-builder/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const page = await context.newPage();
page.setDefaultTimeout(12_000);
const errors: string[] = [], checks: string[] = [];
page.on('pageerror', error => errors.push(error.message));
await context.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname.startsWith('/api/')) return route.abort();
  return route.continue();
});
async function check(name: string, action: () => Promise<void>) { await action(); checks.push(name); }
async function openPair(a: string, b: string) {
  await page.goto(`${base}#/research`);
  const clear = page.locator('.ob-compare-dock').getByRole('button', { name: 'Clear', exact: true });
  if (await clear.count()) await clear.click();
  for (const id of [a, b]) {
    const study = getStudy(id)!;
    await page.locator('.ob-research-search input').fill(study.shortTitle);
    await page.getByRole('button', { name: `Compare ${study.shortTitle}`, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Compare studies ↗', exact: true }).click();
  await page.locator('.rcomp').waitFor();
}
const bench = page.locator('.rcomp');
async function storage() { return page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())); }
async function noClipping(width: number) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}: document overflow`);
  const clipped = await bench.locator('p,h3,h4,button,a,summary,.rcomp-setting,.rcomp-record-title').evaluateAll(elements => elements.filter(el => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2);
  }).map(el => ({ tag: el.tagName, text: el.textContent?.slice(0, 90) })));
  assert.deepEqual(clipped, [], `${width}: clipped comparison content`);
}
try {
  await check('contrasting pairs retain each source, finding and original link in both transfer directions', async () => {
    const pairs = [
      ['hugging-face-agent-intrusion', 'openai-research-cluster'],
      ['sleeper-agents', 'ai-control'], ['off-switch-game', 'shutdown-resistance'],
      ['nist-genai-profile', 'constitutional-ai'], ['ai-benefits-productivity', 'interp-illusions'],
      ['github-mcp-injection', 'project-vend'], ['ai-debate', 'debate-stronger'],
    ];
    for (const [a, b] of pairs) {
      await openPair(a, b);
      const studies = [getStudy(a)!, getStudy(b)!];
      for (let index = 0; index < 2; index++) {
        assert.equal(await bench.locator('.rcomp-source-links').nth(index).locator('a').first().getAttribute('href'), studies[index].source.url);
        assert.ok((await bench.locator('.rcomp-source').nth(index).innerText()).includes(evidenceLabel(studies[index])));
      }
      for (let index = 0; index < 2; index++) {
        await bench.locator('.rcomp-source > button').nth(index).click();
        await bench.getByRole('button', { name: 'Its own setting', exact: true }).click();
        assert.equal(await bench.locator('[data-transfer-kind]').getAttribute('data-transfer-kind'), 'within');
        assert.ok((await bench.locator('.rcomp-payload').innerText()).includes(studies[index].takeaway));
        await bench.getByRole('button', { name: 'The other setting', exact: true }).click();
        assert.equal(await bench.locator('[data-transfer-kind]').getAttribute('data-transfer-kind'), 'between');
        assert.ok((await bench.locator('.rcomp-target').innerText()).includes(comparisonSetting(studies[index === 0 ? 1 : 0])));
        assert.ok((await bench.locator('.rcomp-boundary').innerText()).includes(studies[index].limitation));
        assert.ok((await bench.locator('.rcomp-verdict').innerText()).includes('That does not make it false'));
        await bench.getByRole('button', { name: 'Everywhere', exact: true }).click();
        assert.equal(await bench.locator('[data-transfer-kind]').getAttribute('data-transfer-kind'), 'universal');
      }
    }
  });
  await openPair('ai-control', 'sleeper-agents');
  const before = await storage();
  await check('keyboard source and destination choices visibly reroute the finding and expose its exact boundary', async () => {
    await bench.locator('.rcomp-try').focus(); await page.keyboard.press('Enter');
    assert.equal(await bench.locator('[data-transfer-kind]').getAttribute('data-transfer-kind'), 'between');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-pressed') === 'true' && document.activeElement.closest('.rcomp-destinations') !== null);
    assert.equal(await bench.getByRole('button', { name: 'The other setting', exact: true }).evaluate(el => el === document.activeElement), true);
    await bench.locator('.rcomp-source > button').nth(1).focus(); await page.keyboard.press('Space');
    assert.equal(await bench.locator('.rcomp-source > button').nth(1).getAttribute('aria-pressed'), 'true');
    assert.ok((await bench.locator('.rcomp-payload').innerText()).includes(getStudy('sleeper-agents')!.takeaway));
    assert.ok((await bench.locator('.rcomp-target').innerText()).includes(comparisonSetting(getStudy('ai-control')!)));
    await bench.locator('.rcomp-try').focus(); await page.keyboard.press('Enter');
    assert.equal(await bench.locator('[data-transfer-kind]').getAttribute('data-transfer-kind'), 'within');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-pressed') === 'true' && document.activeElement.closest('.rcomp-destinations') !== null);
    assert.equal(await bench.getByRole('button', { name: 'Its own setting', exact: true }).evaluate(el => el === document.activeElement), true);
  });
  await check('all four exact authored dimensions remain available behind optional depth', async () => {
    assert.equal(await bench.locator('.rcomp-depth').getAttribute('open'), null);
    await bench.locator('.rcomp-depth > summary').focus(); await page.keyboard.press('Enter');
    for (const [key, title] of [['question', 'Question'], ['method', 'Method'], ['finding', 'Finding'], ['limitation', 'Limit']] as const) {
      await bench.getByRole('group', { name: 'Compare one research dimension at a time' }).getByRole('button', { name: title, exact: false }).click();
      for (let i = 0; i < 2; i++) assert.equal(await bench.locator('.ob-comparison-columns dd').nth(i).innerText(), getStudy(i === 0 ? 'ai-control' : 'sleeper-agents')![key]);
    }
    await bench.locator('.rcomp-depth > summary').click();
  });
  await check('opening and closing mechanisms mounts and releases the two actual study explanations', async () => {
    assert.equal(await bench.locator('.rcomp-mechanisms section').count(), 0);
    await bench.locator('.rcomp-mechanisms > summary').click();
    await bench.locator('.rcomp-mechanisms > div > section').first().waitFor();
    assert.equal(await bench.locator('.rcomp-mechanisms > div > section').count(), 2);
    await bench.locator('.rcomp-mechanisms > summary').click();
    await page.waitForFunction(() => document.querySelectorAll('.rcomp-mechanisms section').length === 0);
  });
  await bench.getByRole('button', { name: 'The other setting', exact: true }).click();
  await bench.locator('.rcomp-boundary summary').click();
  await check('320/390/768/1440 layouts keep diagrams, optional evidence and controls readable', async () => {
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 950 }); await noClipping(width);
      for (let direction = 0; direction < 2; direction++) {
        await bench.locator('.rcomp-try').focus(); await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement?.getAttribute('aria-pressed') === 'true' && document.activeElement.closest('.rcomp-destinations') !== null);
        const focus = await page.evaluate(() => { const b = document.activeElement!.getBoundingClientRect(); return {top:b.top, bottom:b.bottom, height:innerHeight}; });
        assert.ok(focus.top >= 0 && focus.bottom <= focus.height, `${width}: destination focus must remain visible after the verdict action`);
      }
      await bench.locator('.rcomp-depth > summary').click(); await noClipping(width);
      await bench.locator('.rcomp-depth > summary').click();
      await bench.locator('.rcomp-mechanisms > summary').click(); await noClipping(width);
      await bench.locator('.rcomp-mechanisms > summary').click();
      if (width === 1440 || width === 390) await bench.screenshot({ path: `${output}/comparison-${width}.png` });
    }
  });
  await check('reduced motion has no animation; normal motion ends quickly without repeating', async () => {
    assert.equal(await bench.locator('.rcomp-traveller').evaluate(el => getComputedStyle(el).animationName), 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await bench.getByRole('button', { name: 'Its own setting', exact: true }).click();
    await bench.getByRole('button', { name: 'The other setting', exact: true }).click();
    assert.equal(await bench.locator('.rcomp-traveller').evaluate(el => getComputedStyle(el).animationIterationCount), '1');
    assert.ok(await bench.locator('.rcomp-traveller').evaluate(el => parseFloat(getComputedStyle(el).animationDuration) <= .7));
    await page.waitForTimeout(750);
    assert.equal(await bench.evaluate(el => el.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length), 0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });
  await check('comparison choices and disclosures do not write learning or notebook state', async () => { assert.equal(await storage(), before); });
  assert.deepEqual(errors, []);
  await writeFile(`${output}/comparison-results.json`, JSON.stringify({ url: base, records: RESEARCH_STUDIES.length, possiblePairs: RESEARCH_STUDIES.length * (RESEARCH_STUDIES.length - 1) / 2, checks, errors }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, checks, errors, output }, null, 2));
} finally { await context.close(); await browser.close(); }
