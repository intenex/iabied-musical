/** Manual, local QA: the OpenAI identity step explains proof, trust and scope. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.CLUSTER_AUTHORITY_OUT ?? 'out/observatory-qa/forty-first-research';
await mkdir(output, {recursive: true});
const browser = await chromium.launch({channel: 'chromium', headless: true, args: [NO_APP_COPY]});
const checks: unknown[] = [], errors: string[] = [], blocked: string[] = [];
try {
  for (const [width, height] of [[1440, 1000], [390, 667], [320, 568]]) for (const reduced of [false, true]) {
    const page = await browser.newPage({viewport: {width, height}, reducedMotion: reduced ? 'reduce' : 'no-preference'});
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== new URL(base).origin || url.pathname.startsWith('/api/') || !['GET', 'HEAD'].includes(request.method())) {
        blocked.push(`${request.method()} ${url.pathname}`); return route.abort();
      }
      return route.continue();
    });
    await page.goto(`${base}#/research/openai-research-cluster`);
    const replay = page.locator('.ir-replay'), lab = page.locator('.cax-explainer');
    await replay.waitFor();
    assert.equal(await lab.count(), 0, 'Optional mechanism belongs only to the identity step');
    await replay.locator('.ir-steps button').nth(1).click();
    await lab.locator(':scope > summary').focus(); await page.keyboard.press('Enter');
    await lab.locator('.cax-workbench').waitFor({state: 'visible'});
    assert.match(await lab.innerText(), /invented passes, no real keys/);
    const actions = lab.locator('.cax-picker button'), distrust = lab.getByRole('checkbox');
    for (const [action, stopTrust, expected] of [[1, false, 'accepted'], [0, false, 'changed-claim'], [0, true, 'changed-claim'], [1, true, 'untrusted-key'], [1, false, 'accepted']] as const) {
      await actions.nth(action).focus(); await page.keyboard.press('Enter');
      if (await distrust.isChecked() !== stopTrust) {await distrust.focus(); await page.keyboard.press('Space');}
      await page.waitForFunction(expectedOutcome => document.querySelector('.cax-workbench')?.getAttribute('data-outcome') === expectedOutcome, expected);
      if (!reduced) {
        await page.waitForFunction(() => Number(document.querySelector('.cax-workbench')?.getAttribute('data-progress')) > .36 && Number(document.querySelector('.cax-workbench')?.getAttribute('data-progress')) < .7);
        await lab.getByRole('button', {name: 'Pause check', exact: true}).click();
        const paused = await lab.locator('.cax-workbench').getAttribute('data-progress');
        await page.waitForTimeout(120);
        assert.equal(await lab.locator('.cax-workbench').getAttribute('data-progress'), paused, 'Pause freezes the causal trace');
        if (action === 1 && !stopTrust) {
          assert.equal(await lab.locator('.cax-travelling-pass').count(), 1);
          await page.screenshot({path: `${output}/cluster-key-midpoint-${width}.png`});
        }
        const nextStage = lab.getByRole('button', {name: 'Next stage', exact: true});
        for (let next = 0; next < 3 && await nextStage.getAttribute('aria-disabled') !== 'true'; next++) {await nextStage.focus(); await page.keyboard.press('Enter');}
        assert.equal(await nextStage.evaluate(element => document.activeElement === element), true, 'Endpoint preserves keyboard focus');
        const endpoint = await lab.locator('.cax-workbench').getAttribute('data-progress');
        await page.keyboard.press('Enter'); assert.equal(await lab.locator('.cax-workbench').getAttribute('data-progress'), endpoint, 'Completed next stage is inert');
      } else assert.equal(await lab.locator('.cax-transport button').count(), 0);
      await page.waitForFunction(() => document.querySelector('.cax-workbench')?.getAttribute('data-progress') === '1.000');
      await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
      const result = await lab.locator('.cax-result').boundingBox(), control = await actions.nth(action).boundingBox(), gate = lab.locator('.cax-gate');
      assert.equal(await gate.getAttribute('data-accepts'), String(expected === 'accepted'));
      assert.equal(await lab.locator('.cax-pass').getAttribute('data-signed'), String(action === 1));
      assert.ok(control && control.height >= 44);
      if (width <= 390) {
        assert.ok(result && result.y >= 0 && result.y + result.height <= height + 1, `Full result visible after action: ${width}, ${expected}`);
        assert.ok(control && control.y >= 0 && control.y + control.height <= height + 1, 'Action and result share the phone viewport');
      }
      if (expected === 'untrusted-key') {
        assert.match(await lab.locator('.cax-result').innerText(), /fresh signature is still possible/i);
        if (!reduced) await page.screenshot({path: `${output}/cluster-key-refused-${width}.png`});
      }
      checks.push({width, height, reduced, action, stopTrust, expected, result});
    }
    if (!reduced) {
      await lab.getByRole('button', {name: 'Replay check', exact: true}).click();
      await page.waitForFunction(() => document.querySelector('.cax-workbench')?.getAttribute('data-playing') === 'true');
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForFunction(() => document.querySelector('.cax-workbench')?.getAttribute('data-playing') === 'false');
      const offscreen = await lab.locator('.cax-workbench').getAttribute('data-progress');
      await page.waitForTimeout(120); assert.equal(await lab.locator('.cax-workbench').getAttribute('data-progress'), offscreen, 'Offscreen trace stays paused');
    }
    await lab.locator('.cax-evidence > summary').click();
    const text = await lab.locator('.cax-evidence').innerText();
    assert.match(text, /another run/); assert.match(text, /independent review excluded/); assert.match(text, /Other identity and permission checks are held fixed/);
    assert.equal(await lab.locator('.cax-evidence a').count(), 3);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    await replay.locator('.ir-steps button').nth(2).click(); assert.equal(await lab.count(), 0);
    await page.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/cluster-authority-report.json`, JSON.stringify({base, checks, errors, blocked, paidCalls: 0}, null, 2));
  console.log(`Cluster authority: ${checks.length} action/trust states passed across desktop and short phones.`);
} finally { await browser.close(); }
