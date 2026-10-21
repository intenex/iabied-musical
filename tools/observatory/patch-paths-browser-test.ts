/** Manual local UI verification; isolated storage and blocked API transports. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const url = process.env.PATCH_PATHS_QA_URL ?? 'http://127.0.0.1:5188/explore/#/learn/interventions';
const output = new URL('../../out/observatory-qa/patchpaths/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: string[] = [], errors: string[] = [], apiRequests: string[] = [];

try {
  for (const width of [1440, 768, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    await context.route('**/api/**', route => { apiRequests.push(route.request().method() + ' ' + new URL(route.request().url()).pathname); return route.abort('blockedbyclient'); });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`${width}px: ${error.message}`));
    try {
      await page.goto(url);
      await page.locator('.pp-demo').waitFor({ state: 'attached' });
      const advanced = page.getByText('A harder test: can two patches restore the same answer?', { exact: true });
      if (await advanced.count()) await advanced.click();
      const demo = page.locator('.pp-demo');
      await demo.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const reveal = demo.getByRole('button', { name: 'Try both patches' });
      assert.equal(await reveal.isDisabled(), true, `${width}px prediction precedes reveal`);
      assert.equal(await demo.locator('.pp-flow').count(), 0, 'patched outputs are hidden before the prediction');
      assert.equal(await demo.locator('.pp-depth h4').count(), 0, 'worked answers are absent before prediction or an explicit reveal');
      await demo.getByRole('radio', { name: 'Only patch A can bring back 1.', exact: true }).check();
      await reveal.click();
      await demo.locator('.pp-numbers summary').click();
      assert.ok((await demo.locator('.pp-answer').innerText()).includes('A useful surprise.'));
      assert.equal(await demo.getByTestId('patch-path-output').innerText(), '1');
      assert.deepEqual(await demo.locator('.pp-contribution output').allTextContents(), ['0', '0', '1']);
      await demo.locator('.pp-presets button').nth(1).focus();
      await page.keyboard.press('Enter');
      assert.equal(await demo.getByTestId('patch-path-output').innerText(), '1');
      assert.deepEqual(await demo.locator('.pp-channel-value strong').allTextContents(), ['0.5', '0.5', '0']);
      assert.deepEqual(await demo.locator('.pp-contribution output').allTextContents(), ['0', '1', '0']);
      assert.equal(await demo.locator('.pp-presets button[aria-pressed=true]').count(), 1);
      await demo.screenshot({ path: `${output}/patch-b-${width}.png` });
      const angle = demo.getByRole('slider', { name: 'Patch direction angle', exact: true });
      await angle.focus();
      await page.keyboard.press('Home');
      for (let step = 0; step < 45; step++) await page.keyboard.press('ArrowRight');
      assert.equal(await angle.inputValue(), '45');
      assert.equal(await demo.getByTestId('patch-path-output').innerText(), '2.061');
      assert.equal(await demo.locator('.pp-presets button[aria-pressed=true]').count(), 0);
      const amount = demo.getByRole('slider', { name: 'Patch amount', exact: true });
      await amount.focus();
      await page.keyboard.press('Home');
      assert.equal(await demo.getByTestId('patch-path-output').innerText(), '0');
      assert.ok((await demo.locator('.pp-feedback').innerText()).includes('Nothing was copied.'));
      assert.match(await demo.locator('.pp-answer').innerText(), /At full strength, both patches restore the output to 1/);
      assert.match(await demo.locator('.pp-answer small').innerText(), /Full-strength presets/);
      await page.keyboard.press('End');
      assert.equal(await demo.getByTestId('patch-path-output').innerText(), '2.061');
      await demo.locator('.pp-depth summary').click();
      assert.equal(await demo.locator('.pp-depth a[href^="https://arxiv.org/"]').count(), 2);
      assert.ok((await demo.locator('.pp-depth').innerText()).includes('multiple causal abstractions'));
      const fit = await demo.evaluate(root => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), clipped: string[] = [];
        while (walker.nextNode()) {
          const node = walker.currentNode, element = node.parentElement;
          if (!node.textContent?.trim() || !element?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || element.closest('.pp-sr')) continue;
          const range = document.createRange(); range.selectNodeContents(node);
          for (const rect of range.getClientRects()) if (rect.width && (rect.left < -1 || rect.right > innerWidth + 1)) clipped.push(node.textContent.trim());
        }
        return { clipped, document: document.documentElement.scrollWidth, viewport: innerWidth };
      });
      assert.ok(fit.document <= fit.viewport + 1 && !fit.clipped.length, `${width}px content fits: ${JSON.stringify(fit)}`);
      assert.ok(await demo.locator('button:visible,input:visible,summary:visible').evaluateAll(elements => elements.every(element => element.getBoundingClientRect().height >= 43.5)), `${width}px controls are at least 44px high`);
      await demo.screenshot({ path: `${output}/rotation-math-${width}.png` });
      await demo.getByRole('button', { name: 'Predict again' }).click();
      assert.equal(await reveal.isDisabled(), true);
      assert.equal(await demo.locator('.pp-flow').count(), 0);
      await page.waitForFunction(() => document.activeElement?.matches('.pp-heading h3'));
      assert.equal(await demo.locator('.pp-depth').getAttribute('open'), null, 'Reset closes the worked explanation');
      await demo.getByText('Skip prediction: reveal the worked answer and research', { exact: false }).click();
      await demo.locator('.pp-depth h4').first().waitFor();
      assert.match(await demo.locator('.pp-answer').innerText(), /The worked comparison/);
      assert.equal(await demo.locator('.pp-flow').count(), 1, 'the explicit worked-example path does not require an answer');
      assert.equal(await demo.locator('.pp-prediction').count(), 0);
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [], 'no prediction or progress is persisted');
      checks.push(`${width}px: prediction gating, both computed routes, keyboard rotation and amount, source dispute, reset focus, touch sizes and text fit`);
    } finally { await context.close(); }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(apiRequests, []);
  const result = { url, checks, errors, apiRequests, evidence: 'Local isolated Chromium with reduced motion; not physical-device or learner acceptance.' };
  await writeFile(`${output}/result.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally { await browser.close(); }
