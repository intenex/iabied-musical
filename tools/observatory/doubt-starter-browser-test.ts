/** Manual local-only QA. Isolated browser, no API calls or hosted execution. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { inspectParcel, type CheckSource } from '../../src/observatory/doubt-starter-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const out = process.env.DOUBT_QA_OUT ?? 'out/observatory-qa/twentyeighth-skeptic-audit';
const origin = new URL(base).origin;
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname));
await mkdir(out, { recursive: true });
const sourcePaths = ['src/observatory/DoubtStarter.tsx', 'src/observatory/doubt-starter-model.ts', 'src/observatory/doubt-starter-model.test.ts', 'src/observatory/doubt-starter.css', 'src/observatory/ArgumentAtlas.tsx', 'src/observatory/atlas.css', 'tools/observatory/doubt-starter-browser-test.ts'];
const fingerprint = async () => Object.fromEntries(await Promise.all(sourcePaths.map(async path => [path, createHash('sha256').update(await readFile(path)).digest('hex')])));
const before = await fingerprint();
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: string[] = [], errors: string[] = [], blocked: string[] = [];
const geometry: unknown[] = [];
async function fits(page: Page, label: string) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: no page overflow`);
  const outside = await page.locator('.ds-starter').evaluate(root => {
    const r = root.getBoundingClientRect();
    return Array.from(root.querySelectorAll('button,input,summary,strong,p,label')).filter(el => {
      const b = el.getBoundingClientRect(); return b.width > 0 && (b.left < r.left - 2 || b.right > r.right + 2);
    }).map(el => ({ text: el.textContent, class: el.className }));
  });
  assert.deepEqual(outside, [], `${label}: no controls or copy outside card`);
  const statuses = await page.locator('.ds-checks>div').evaluateAll(cells => cells.map(cell => {
    const bounds=cell.getBoundingClientRect(),text=cell.querySelector('strong')!;
    const range=document.createRange();range.selectNodeContents(text);
    return {text:text.textContent,fits:Array.from(range.getClientRects()).every(r=>r.left>=bounds.left&&r.right<=bounds.right)};
  }));
  assert(statuses.every(status=>status.fits), `${label}: each comparison stays inside its own check`);
}
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const r = route.request(), u = new URL(r.url());
      if (u.origin !== origin || r.method() !== 'GET' || /(^|\/)api(\/|$)/.test(u.pathname)) { blocked.push(`${r.method()} ${u.origin}${u.pathname}`); return route.abort(); }
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections`);
    await page.locator('.dn-example > summary').press('Enter');
    const starter = page.locator('.ds-starter'); await starter.waitFor();
    assert.equal(await starter.locator('.ds-depth').count(), 0, 'Depth is absent until first result');
    await page.getByRole('link', { name: 'Go straight to all 23 questions' }).press('Enter');
    assert.equal(await page.locator('#ob-doubt-search input').evaluate(el => document.activeElement === el), true);
    assert.equal(new URL(page.url()).hash, '#/objections', 'Skip preserves route');
    await starter.getByRole('button', { name: 'Send the parcel', exact: false }).press('Enter');
    assert.match(await starter.locator('.ds-feedback').innerText(), /Both checks pass\. The wrong parcel goes out/);
    assert.match(await starter.locator('.ds-feedback').innerText(), /same mistaken 3/);
    await starter.locator('.ds-primary').press('Space');
    assert.equal(await starter.getAttribute('data-ran'), 'false');
    assert.match(await starter.locator('.ds-route-header').innerText(), /separate order record/);
    await starter.locator('.ds-primary').press('Enter');
    assert.match(await starter.locator('.ds-feedback').innerText(), /Check 2 stops the extra lamps/);
    await starter.locator('.ds-primary').press('Enter');
    await starter.locator('.ds-primary').press('Enter');
    assert.match(await starter.locator('.ds-feedback').innerText(), /Both checks pass\. The wrong parcel goes out/);
    assert.match(await starter.locator('.ds-feedback').innerText(), /mistake in both/);
    await starter.scrollIntoViewIfNeeded();
    await fits(page, `${width}/combined`);
    assert.equal(await starter.locator('.ds-box').evaluate(el => el.getAnimations().length), 0, 'Reduced motion has no parcel animation');
    await starter.screenshot({ path: `${out}/combined-${width}.jpg`, type: 'jpeg', quality: 80 });
    const sandbox = starter.locator('.ds-depth>details').nth(0);
    await sandbox.locator('summary').press('Enter');
    for (const wrongSlip of [false, true]) for (const wrongRecord of [false, true]) for (const secondSource of ['packing-slip', 'order-record'] as CheckSource[]) {
      const opposite = secondSource === 'packing-slip' ? 'A separate order record' : 'The same packing slip';
      const wanted = secondSource === 'packing-slip' ? 'The same packing slip' : 'A separate order record';
      await sandbox.getByRole('radio', { name: opposite, exact: true }).check();
      await sandbox.getByRole('radio', { name: wanted, exact: true }).check();
      await sandbox.getByRole('checkbox', { name: 'Packing slip mistakenly says 3', exact: true }).setChecked(wrongSlip);
      await sandbox.getByRole('checkbox', { name: 'Order record mistakenly says 3', exact: true }).setChecked(wrongRecord);
      await starter.locator('.ds-primary').press('Enter');
      const model = inspectParcel({ wrongSlip, wrongRecord, secondSource });
      const text = await starter.locator('.ds-feedback').innerText();
      assert.match(text, model.sent ? /Both checks pass/ : /Check 2 stops/);
      assert.match(text, model.correct ? model.sent ? /right parcel/ : /correct parcel/ : model.sent ? /wrong parcel/ : /extra lamps/);
      assert.match(await starter.locator('.ds-checks>div').nth(1).innerText(), new RegExp(`${model.packed} ${model.second.pass ? '=' : '≠'} ${model.second.expected} · ${model.second.pass ? 'pass' : 'stop'}`));
      await fits(page, `${width}/${wrongSlip}/${wrongRecord}/${secondSource}`);
    }
    await sandbox.getByRole('button', { name: 'Reset the example', exact: true }).click();
    assert.equal(await starter.getAttribute('data-ran'), 'false');
    assert.equal(await starter.locator('.ds-depth').count(), 0);
    await page.waitForFunction(() => document.activeElement?.matches('.ds-primary'));
    assert.equal(await starter.locator('.ds-primary').evaluate(el => el === document.activeElement), true, 'Reset returns focus to Send');
    await starter.locator('.ds-primary').click();
    await starter.locator('.ds-depth>details').first().locator('summary').click();
    const freshRules = starter.locator('.ds-sandbox');
    await freshRules.getByRole('checkbox', {name:'Packing slip mistakenly says 3',exact:true}).uncheck();
    await freshRules.getByRole('radio', {name:'A separate order record',exact:true}).check();
    await starter.locator('.ds-primary').click();
    const freshTransfer = starter.locator('.ds-transfer');
    assert.doesNotMatch(await freshTransfer.textContent() ?? '', /You have seen a separate record catch/);
    assert.equal((await starter.locator('.ds-primary').innerText()).replace(/\s+/g,' '), 'Make the order record say 3 →');
    await starter.locator('.ds-primary').click();
    assert.equal(await freshRules.getByRole('checkbox', {name:'Packing slip mistakenly says 3',exact:true}).isChecked(),false);
    assert.equal(await freshRules.getByRole('checkbox', {name:'Order record mistakenly says 3',exact:true}).isChecked(),true);
    await starter.locator('.ds-primary').click();
    assert.match(await starter.locator('.ds-feedback').innerText(), /stops a correct parcel/);
    await freshRules.getByRole('button', {name:'Reset the example',exact:true}).click();

    await starter.locator('.ds-primary').click();
    await starter.locator('.ds-primary').click();
    await starter.locator('.ds-primary').click();
    const transfer = starter.locator('.ds-depth>details').nth(1);
    assert.equal(await transfer.getAttribute('open'), null);
    await transfer.locator('summary').press('Enter');
    const transferText = await transfer.innerText();
    assert.match(transferText, /does not show that real AI checks are independent/);
    assert.match(transferText, /found improvements over simple baselines/);
    assert.equal(await transfer.locator('a[href="https://arxiv.org/abs/2312.06942"]').count(), 1);
    assert.equal(await transfer.locator('a[href="#/objections/layered-control"]').count(), 1);
    await transfer.locator('summary').press('Enter');
    await fits(page, `${width}/final`);
    await starter.screenshot({ path: `${out}/separate-${width}.jpg`, type: 'jpeg', quality: 80 });
    geometry.push({ width, card: await starter.boundingBox(), button: await starter.locator('.ds-primary').boundingBox() });
    assert.equal(await page.evaluate(() => localStorage.length), 0, 'No autosave or agreement credit');
    await page.getByRole('link', { name: 'Go straight to all 23 questions' }).click();
    await page.locator('#ob-doubt-search input').fill('layers');
    assert.equal(await page.locator('.ob-objection-card').count(), 1, 'Existing search still works');
    await page.goto(`${base}#/objections/layered-control`);
    assert.equal(await page.locator('.ds-starter').count(), 0, 'Deep links keep the example optional');
    assert.equal(await page.getByRole('button', { name: 'Try two checks on one mistake', exact: true }).count(), 1, 'Direct layered-control offers the existing example');
    await page.locator('#ob-objection-layered-control.is-expanded').waitFor();
    assert.match(await page.locator('#ob-objection-layered-control').innerText(), /The strongest skeptical case/i);
    checks.push(`${width}px: keyboard flow, shared mistake, separate catch, combined failure, all eight settings, false block, reset, optional sources, skip/search/deep link; no overflow or autosave`);
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  await context.route('**/*', route => { const r = route.request(), u = new URL(r.url()); return u.origin === origin && r.method() === 'GET' && !/(^|\/)api(\/|$)/.test(u.pathname) ? route.continue() : route.abort(); });
  await context.routeWebSocket('**/*', socket => socket.close());
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}#/objections`);
  await page.locator('.dn-example > summary').press('Enter');
  const starter = page.locator('.ds-starter'); await starter.locator('.ds-primary').click();
  assert.equal(await starter.locator('.ds-box').evaluate(el => el.getAnimations().length), 1);
  await starter.getByRole('button', { name: 'Pause movement', exact: true }).click();
  assert.equal(await starter.locator('.ds-box').evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await starter.getByRole('button', { name: 'Resume movement', exact: true }).click();
  await page.locator('h1').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.ds-starter')?.getAttribute('data-motion') === 'paused');
  assert.equal(await starter.locator('.ds-box').evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await starter.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.ds-starter')?.getAttribute('data-motion') === 'running');
  // Headless Chromium keeps background tabs visible. Test the visibility handler
  // with an explicitly synthetic visibility signal, and label that evidence.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => document.querySelector('.ds-starter')?.getAttribute('data-motion') === 'paused');
  assert.equal(await starter.locator('.ds-box').evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await page.evaluate(() => { Reflect.deleteProperty(document, 'hidden'); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => document.querySelector('.ds-starter')?.getAttribute('data-motion') === 'running');
  await context.close();
  checks.push('Normal motion moves the parcel; reading pause and real offscreen pause work. A synthetic document.hidden + visibilitychange signal tests the hidden-page handler; headless Chromium does not supply actual background visibility. Movement is finite and never advances the example.');
  assert.deepEqual(errors, []);
  assert.deepEqual(await fingerprint(), before, 'Owned source is unchanged during QA');
  await writeFile(`${out}/receipt.json`, JSON.stringify({ base, checks, errors, blocked: [...new Set(blocked)], sourceSha256: before, geometry }, null, 2));
  console.log(JSON.stringify({ checks, errors, blocked: [...new Set(blocked)] }, null, 2));
} catch (error) {
  await writeFile(`${out}/failure-${Date.now()}.json`, JSON.stringify({ base, checks, errors, blocked: [...new Set(blocked)], sourceSha256: before, geometry, failure: String(error) }, null, 2));
  throw error;
} finally { await browser.close(); }
