/** Manual local QA: isolated storage, fixed work, no external or API requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? new URL('../../out/observatory-qa/twentyseventh-research-audit/superposition/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 } });
const blocked: string[] = [], errors: string[] = [], checks: string[] = [], records: unknown[] = [];
const origin = new URL(base).origin;
await context.route('**/*', route => {
  const request = route.request(), url = new URL(request.url());
  if (url.origin !== origin || url.pathname.startsWith('/api/') || !['GET', 'HEAD'].includes(request.method())) {
    blocked.push(`${request.method()} ${url.href}`); return route.abort('blockedbyclient');
  }
  return route.continue();
});
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(15000);
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} differs from ${expected}`);
async function check(name: string, run: () => Promise<void>) { await run(); checks.push(name); }
async function layout(width: number) {
  const measured = await page.locator('.sr-lab').first().evaluate(element => ({
    document: document.documentElement.scrollWidth, body: document.body.scrollWidth, viewport: innerWidth,
    lab: element.getBoundingClientRect().toJSON(),
    smallControls: [...element.querySelectorAll('button,summary')].filter(node => node.getClientRects().length && (node.getBoundingClientRect().width < 43.8 || node.getBoundingClientRect().height < 43.8)).map(node => ({ text: node.textContent, box: node.getBoundingClientRect().toJSON() })),
    clipped: [...element.querySelectorAll('p,button,h4,h5,summary,output')].filter(node => node.getClientRects().length && node.scrollWidth > node.clientWidth + 2).map(node => node.textContent),
    tiny: [...element.querySelectorAll('p,button,h5,summary,output,small')].filter(node => node.getClientRects().length && parseFloat(getComputedStyle(node).fontSize) < 12).map(node => node.textContent),
  }));
  assert.ok(measured.document <= width && measured.body <= width, JSON.stringify(measured));
  assert.deepEqual(measured.smallControls, []); assert.deepEqual(measured.clipped, []); assert.deepEqual(measured.tiny, []);
  records.push(measured);
}
try {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${base}#/research/toy-superposition`);
    const lab = page.locator('.ob-dossier .sr-lab'); await lab.waitFor();
    const storageBefore = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    await check(`${width}px: authored/paper boundary, optional depth and native controls`, async () => {
      assert.match(await lab.locator('.sr-evidence').innerText(), /not its weights or measurements/);
      assert.equal(await lab.locator('.sr-depth').getAttribute('open'), null);
      await layout(width);
    });
    await check(`${width}px: all 32 input combinations match an independently calculated Gram matrix`, async () => {
      for (let mask = 0; mask < 32; mask++) {
        const bits = Array.from({ length: 5 }, (_, index) => (mask >> index) & 1);
        const current = (await lab.getAttribute('data-input'))!.split('').map(Number);
        for (let index = 0; index < 5; index++) if (current[index] !== bits[index]) await lab.locator('.sr-inputs button').nth(index).click();
        assert.equal(await lab.getAttribute('data-input'), bits.join(''));
        for (let index = 0; index < 5; index++) {
          const expected = Math.max(0, bits.reduce((sum, value, j) => sum + value * 1.5 * Math.cos((index - j) * 72 * Math.PI / 180), 0) - .5);
          close(Number(await lab.locator('.sr-pattern-result').nth(index).getAttribute('data-value')), expected);
          assert.equal(await lab.locator('.sr-pattern-result > output').nth(index).innerText(), (Math.abs(expected) < .0005 ? 0 : expected).toFixed(2));
        }
      }
    });
    await check(`${width}px: A+C consequence, uncompressed control, reset and keyboard`, async () => {
      await lab.getByRole('button', { name: 'Try A + C together', exact: true }).click();
      assert.equal(await lab.getAttribute('data-input'), '10100');
      assert.match(await lab.locator('.sr-observation').innerText(), /A 1 → 0.00; B 0 → 0.43; C 1 → 0.00/);
      await lab.getByRole('button', { name: 'Use 5 separate numbers', exact: true }).focus(); await page.keyboard.press('Space');
      assert.equal(await lab.getAttribute('data-storage'), 'separate');
      assert.equal(await lab.getAttribute('data-input'), '10100');
      assert.deepEqual(await lab.locator('.sr-pattern-result>output').allTextContents(), ['1.00', '0.00', '1.00', '0.00', '0.00']);
      await lab.getByRole('button', { name: 'Reset to A', exact: true }).click();
      assert.equal(await lab.getAttribute('data-input'), '10000');
      assert.equal(await lab.getAttribute('data-storage'), 'shared');
      await lab.getByRole('button', { name: 'C · Square', exact: true }).focus(); await page.keyboard.press('Enter');
      assert.equal(await lab.getAttribute('data-input'), '10100');
      await layout(width);
    });
    await lab.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${output}/${width}-dossier.png` });
    await check(`${width}px: optional exact calculation, source and storage boundary`, async () => {
      await lab.locator('.sr-depth summary').focus(); await page.keyboard.press('Enter');
      assert.equal(await lab.locator('tbody tr').count(), 5);
      assert.match(await lab.locator('.sr-depth').innerText(), /x′ = max\(0, Wᵀh − 0.5\)/);
      assert.equal(await lab.getByRole('link', { name: 'Paper: model equation', exact: false }).getAttribute('href'), 'https://arxiv.org/pdf/2209.10652#page=10');
      await layout(width);
      assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))), storageBefore);
      await lab.locator('.sr-depth summary').click();
    });
    await page.goto(`${base}#/research`);
    await page.getByLabel('Search research & incidents').fill('More features than neurons');
    const card = page.locator('.ob-study-card'); await card.locator('.ob-study-preview > summary').click();
    await check(`${width}px: compact card exposes the same direct calculation`, async () => {
      const compact = card.locator('.sr-lab'); await compact.waitFor();
      await compact.getByRole('button', { name: 'Try A + C together', exact: true }).click();
      assert.equal(await compact.getAttribute('data-input'), '10100');
      await layout(width); await compact.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${output}/${width}-compact.png` });
      records.push({ width, compactHeight: await compact.evaluate(element => element.getBoundingClientRect().height) });
    });
  }
  await check('No runtime errors, external calls or API writes', async () => { assert.deepEqual(errors, []); assert.deepEqual(blocked, []); });
  await writeFile(`${output}/report.json`, JSON.stringify({ base, checks, records, errors, blocked, limitations: ['Local synthetic calculation and isolated browser only.', 'No measured novice learning, screen-reader or physical-device acceptance.'] }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, records: records.filter(record => (record as { compactHeight?: number }).compactHeight), output }, null, 2));
} catch (error) {
  await page.screenshot({ path: `${output}/failure.png` });
  await writeFile(`${output}/failure.json`, JSON.stringify({ error: String(error), url: page.url(), checks, records, errors, blocked }, null, 2)); throw error;
} finally { await context.close(); await browser.close(); }
