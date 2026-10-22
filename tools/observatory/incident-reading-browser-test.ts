/** Manual local checks: a proposed incident inference stays beside its reasons. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.INCIDENT_READING_OUT ?? 'out/observatory-qa/thirtythird-release/incident-reading';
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
    await page.goto(`${base}#/map/agency?incident=hugging-face-agent-intrusion&inference=bounded&evidence=adaptation`);
    const lab = page.locator('[data-incident-inference]'); await lab.waitFor();
    for (let claim = 0; claim < 2; claim++) {
      await lab.locator('.ii-claim-picker button').nth(claim).focus(); await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.activeElement === document.querySelector('.ii-working-context h5'));
      const question = await lab.locator('.ii-working-context h5').innerText();
      for (let record = 0; record < 4; record++) {
        await lab.getByRole('button', {name: 'Change the record', exact: true}).click();
        assert.equal(await lab.locator('.ii-action-chain [aria-pressed="true"]').evaluate(node => node === document.activeElement), true);
        await lab.locator('.ii-action-chain button').nth(record).focus(); await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement === document.querySelector('.ii-working-context h5'));
        const recordTitle = await lab.locator('.ii-action-chain button').nth(record).locator('strong').innerText();
        assert.ok((await lab.locator('.ii-working-context').innerText()).includes(recordTitle));
        const mechanism = lab.locator('.ii-mechanism');
        assert.ok(await mechanism.locator('svg').count());
        for (let role = 0; role < 3; role++) {
          const option = lab.locator('.ii-place-connection button').nth(role);
          await option.focus(); await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.activeElement === document.querySelector('.ii-reading h5'));
          const bounds = await lab.locator('.ii-reading').boundingBox();
          assert.ok(bounds && bounds.y >= -1 && bounds.y + bounds.height <= height + 1, `Full editorial reading visible: ${width}, ${claim}, ${record}, ${role}`);
          const identity = await lab.locator('.ii-reading-context').innerText();
          assert.ok(identity.includes(question) && identity.includes(recordTitle));
          assert.ok((await lab.locator('.ii-reading').innerText()).includes('not a score'));
          if (claim === 1) assert.ok((await lab.locator('.ii-reading').innerText()).length > 150, 'The missing evidence has an explanation, not only a category label');
          await lab.getByRole('button', {name: 'Try another connection', exact: true}).click();
          assert.equal(await option.evaluate(node => node === document.activeElement), true);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          checks.push({width, reduced, claim, record, role, result: bounds});
        }
        await lab.getByRole('button', {name: 'Review the reported actions', exact: true}).click();
        assert.equal(await mechanism.locator('h5').evaluate(node => node === document.activeElement), true);
      }
      await lab.getByRole('button', {name: 'Change the claim', exact: true}).click();
      assert.equal(await lab.locator('.ii-claim-picker [aria-pressed="true"]').evaluate(node => node === document.activeElement), true);
    }
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    if (!reduced && width !== 390) {
      await lab.locator('.ii-place-connection button').first().click();
      await page.waitForFunction(() => document.activeElement === document.querySelector('.ii-reading h5'));
      await page.screenshot({path: `${output}/reading-${width}.png`});
    }
    await page.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/report.json`, JSON.stringify({base, checks, errors, blocked, paidCalls: 0}, null, 2));
  console.log(`Incident inference: ${checks.length} reason handoffs passed.`);
} finally { await browser.close(); }
