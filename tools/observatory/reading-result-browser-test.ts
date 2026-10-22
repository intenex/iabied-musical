/** Manual local checks for the claim desk's answer-to-explanation handoff. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.READING_RESULT_OUT ?? 'out/observatory-qa/thirtythird-release/reading-results';
await mkdir(output, {recursive: true});
const browser = await chromium.launch({channel: 'chromium', headless: true, args: [NO_APP_COPY]});
const checks: unknown[] = [], errors: string[] = [], blocked: string[] = [];
try {
  for (const width of [1440, 390, 320]) for (const reduced of [false, true]) {
    const height = width === 1440 ? 1000 : 844;
    const page = await browser.newPage({viewport: {width, height}, reducedMotion: reduced ? 'reduce' : 'no-preference'});
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/') || !['GET', 'HEAD'].includes(request.method())) {
        blocked.push(`${request.method()} ${url.pathname}`); return route.abort();
      }
      return route.continue();
    });
    await page.goto(`${base}#/sources`);
    const drawers = page.locator('.rr-drawer');
    await drawers.first().waitFor();
    // An incorrect first answer must still lead to the explanation, then retry.
    await drawers.nth(1).focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement === document.querySelector('.rr-response-content h3'));
    assert.match(await page.locator('.rr-response').innerText(), /You chose/);
    await page.getByRole('button', {name: 'Try this one again'}).click();
    await page.waitForFunction(() => document.activeElement === document.querySelector('.rr-drawer'));
    for (const [index, correct] of [0, 1, 2, 3, 0, 2].entries()) {
      if (index) {
        await page.getByRole('button', {name: 'Next case', exact: true}).click();
        await page.waitForFunction(() => document.activeElement === document.querySelector('.rr-claim-sheet h3'));
        await page.keyboard.press('Tab');
      }
      // Retry supplies first-drawer focus for case 0; subsequent cases use Tab.
      for (let tab = 0; tab < correct; tab++) await page.keyboard.press('Tab');
      assert.equal(await drawers.nth(correct).evaluate(node => node === document.activeElement), true);
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.activeElement === document.querySelector('.rr-response-content h3'));
      assert.match(await page.locator('.rr-response').innerText(), /That distinction holds/);
      const bounds = await page.locator('.rr-response-content').boundingBox();
      assert.ok(bounds && bounds.y >= -1 && bounds.y + bounds.height <= height + 1, `Case ${index + 1}: full explanation is visible at ${width}px`);
      await page.keyboard.press('Tab');
      assert.equal(await page.getByRole('button', {name: 'What it doesn’t show', exact: true}).evaluate(node => node === document.activeElement), true);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      checks.push({width, reduced, case: index + 1, result: bounds, keyboardHandoff: true});
    }
    assert.match(await page.locator('.rr-bench-footer>span').innerText(), /6 of 6/);
    assert.equal(await page.locator('.rr-drawer-slot>span:not(.rr-slot-line)').count(), 6);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    if (!reduced && width !== 390) await page.screenshot({path: `${output}/result-${width}.png`});
    await page.reload();
    await page.locator('.rr-bench-footer>span').waitFor();
    assert.match(await page.locator('.rr-bench-footer>span').innerText(), /0 of 6/);
    await page.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/report.json`, JSON.stringify({base, checks, errors, blocked, paidCalls: 0}, null, 2));
  console.log(`Reading Room: ${checks.length} explanation handoffs passed.`);
} finally { await browser.close(); }
