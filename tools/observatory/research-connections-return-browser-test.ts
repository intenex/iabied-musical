/** Local atlas discovery/source-return regression. Isolated browser; no provider transport. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

/** Exercise the native disclosure before interacting with its optional controls. */
async function openAtlasChooser(page: import('playwright-core').Page) {
  if (await page.locator('.rc-chooser').getAttribute('open') === null) {
    await page.locator('.rc-chooser > summary').click();
  }
}

const base = new URL(process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/');
const output = resolve(process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/thirtysixth-connections-build');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const records: unknown[] = [];
const scope = process.env.OBSERVATORY_CONNECTIONS_QA_SCOPE ?? 'all';
try {
  if (scope !== 'direct') for (const [width, height, reducedMotion] of [[320, 760, 'reduce'], [390, 760, 'reduce'], [1440, 960, 'reduce'], [390, 760, 'no-preference']] as const) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
    const blocked: string[] = [], errors: string[] = [];
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() === 'GET' && url.origin === base.origin && !url.pathname.includes('/api/')) return route.continue();
      blocked.push(`${request.method()} ${url.href}`); return route.abort();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage(); page.setDefaultTimeout(20000);
    page.on('pageerror', error => errors.push(error.message));
    const name = `repair-${width}-${height}-${reducedMotion}`;
    const inView = async (selector: string) => page.locator(selector).evaluate(element => { const r = element.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    try {
      await page.goto(`${base.href}#/research/connections`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.locator('.rc-focus h2').waitFor();
      const initialStorage = await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
      await openAtlasChooser(page);
      if (width < 760) await page.getByLabel('Choose a research field').selectOption('control');
      else await page.getByRole('button', { name: /Control & oversight/ }).click();
      const choice = page.getByLabel('Inspect a study');
      await choice.scrollIntoViewIfNeeded(); await choice.focus(); await choice.selectOption('ai-control');
      await page.waitForFunction(() => { const el = document.querySelector('.rc-study-choice'); const r = el?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; });
      assert.ok(await choice.evaluate(element => element === document.activeElement));
      assert.equal(await page.locator('.rc-study-result strong').innerText(), 'Oversight can work despite hostile intent');
      assert.equal(await page.locator('.rc-study-result p').innerText(), await page.locator('.rc-focus-summary').innerText());
      assert.ok(await inView('.rc-study-choice select')); assert.ok(await inView('.rc-study-result p')); assert.ok(await inView('.rc-study-result a'));
      await page.screenshot({ path: `${output}/${name}-choice.jpg`, quality: 75 });
      await page.keyboard.press('Tab');
      assert.ok(await page.locator('.rc-study-result a').evaluate(element => element === document.activeElement));
      await page.keyboard.press('Enter'); await page.locator('.ob-dossier').waitFor();
      await page.locator('.rc-room').waitFor({ state: 'detached' }); await page.goBack(); await page.locator('.rc-room').waitFor();
      await page.waitForFunction(() => document.activeElement?.matches('.rc-study-result a'));
      assert.equal(await page.locator('.rc-chooser').getAttribute('open'), '', 'return to a chooser source reopens its native disclosure');
      assert.equal(await choice.inputValue(), 'ai-control'); assert.ok(await inView('.rc-study-result a'));

      const trigger = page.locator('.rc-lane-right .rc-explain-edge').first();
      const triggerLabel = await trigger.getAttribute('aria-label');
      await trigger.click();
      await page.locator('.rc-bridge-panel .rb-provenance > summary').click();
      const source = page.locator('.rc-bridge-panel .rb-provenance a[href^="#/research/"]').first();
      const href = await source.getAttribute('href'); await source.focus(); await page.keyboard.press('Enter');
      await page.locator('.ob-dossier').waitFor(); await page.locator('.rc-room').waitFor({ state: 'detached' });
      await page.goBack(); await page.locator('.rc-bridge-panel').waitFor();
      await page.waitForFunction(() => document.activeElement?.matches('.rc-bridge-panel .rb-provenance a[href^="#/research/"]'));
      assert.equal(await page.locator('.rc-bridge-panel .rb-provenance').getAttribute('open'), '');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), href);
      assert.ok(await source.evaluate(element => { const r = element.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      await page.screenshot({ path: `${output}/${name}-source-return.jpg`, quality: 75 });
      await page.getByRole('button', { name: /Back to this connection/ }).click();
      await page.waitForFunction(label => document.activeElement?.matches('.rc-explain-edge') && document.activeElement?.getAttribute('aria-label') === label, triggerLabel);
      assert.ok(await trigger.evaluate(element => element === document.activeElement));
      assert.ok(await trigger.evaluate(element => { const r = element.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      await page.screenshot({ path: `${output}/${name}-edge-return.jpg`, quality: 75 });
      await page.keyboard.press('Tab'); assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), 'BODY');
      if (width === 390 && reducedMotion === 'no-preference') {
        await page.locator('.rc-focus a[href^="#/research/"]').focus(); await page.keyboard.press('Enter'); await page.locator('.ob-dossier').waitFor();
        await page.locator('.rc-room').waitFor({ state: 'detached' }); await page.goBack();
        await page.waitForFunction(() => document.activeElement?.matches('.rc-focus a[href^="#/research/"]'));
        assert.equal(await choice.inputValue(), 'ai-control');
      }
      assert.deepEqual(await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } })), initialStorage);
      assert.equal(new URL(page.url()).hash, '#/research/connections');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(blocked, []); assert.deepEqual(errors, []);
      records.push({ name, width, height, reducedMotion, passed: true, triggerLabel, href, blocked, errors });
      console.log(`${name}: passed`);
    } catch (error) { records.push({ name, passed: false, error: String(error), blocked, errors }); throw error; }
    finally { await writeFile(`${output}/browser-repair-results.json`, JSON.stringify({ base: base.href, records }, null, 2)); await context.close(); }
  }
  if (scope !== 'repair')
  for (const width of [390, 320, 1440]) for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion });
    const blocked: string[] = [], errors: string[] = [];
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() === 'GET' && url.origin === base.origin && !url.pathname.includes('/api/')) return route.continue();
      blocked.push(`${request.method()} ${url.href}`); return route.abort();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage(); page.setDefaultTimeout(20000);
    page.on('pageerror', error => errors.push(error.message));
    const storage = () => page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
    const name = `${width}-${reducedMotion}`;
    try {
      await page.goto(`${base.href}#/research/connections`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.locator('.rc-focus h2').waitFor();
      const initialStorage = await storage();
      await openAtlasChooser(page);
      if (width < 760) {
        const field = page.getByLabel('Choose a research field');
        await field.scrollIntoViewIfNeeded(); await field.focus();
        const beforeScroll = await page.evaluate(() => scrollY);
        await field.selectOption('governance');
        assert.equal(await page.evaluate(() => scrollY), beforeScroll, 'field choice must not move reading position');
        assert.ok(await field.evaluate(element => element === document.activeElement), 'native field control retains focus');
        assert.ok((await page.locator('.rc-field-result').innerText()).includes('A shared risk review with explicit disagreement'));
        await page.screenshot({ path: `${output}/field-${name}.jpg`, quality: 75 });
        await page.getByRole('button', { name: 'Follow this thread', exact: false }).click();
        assert.ok(await page.locator('.rc-focus h2').evaluate(element => element === document.activeElement));
      } else await page.getByRole('button', { name: /Institutions & choices/ }).click();

      await openAtlasChooser(page);
      await page.getByLabel('Inspect a study').selectOption('ai-benefits-productivity');
      await page.locator('.rc-focus').scrollIntoViewIfNeeded();
      await page.getByRole('link', { name: 'Open the full study', exact: false }).focus();
      await page.screenshot({ path: `${output}/origin-${name}.jpg`, quality: 75 });
      await page.keyboard.press('Enter');
      await page.locator('.ob-dossier h1').waitFor();
      assert.equal(await page.locator('.ob-dossier h1').innerText(), 'Real workplace benefits can be uneven');
      await page.goBack(); await page.locator('.rc-focus h2').waitFor();
      await page.waitForFunction(() => document.activeElement?.matches('.rc-focus a[href^="#/research/"]'));
      assert.equal(await page.getByLabel('Inspect a study').inputValue(), 'ai-benefits-productivity');
      assert.equal(await page.getByLabel('Choose a research field').inputValue(), 'governance');
      assert.equal(await page.locator('.rc-focus h2').innerText(), 'Real workplace benefits can be uneven');
      assert.ok(await page.locator('.rc-focus a[href^="#/research/"]').evaluate(element => { const r = element.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      assert.deepEqual(await storage(), initialStorage, 'source excursion writes neither local nor session storage');
      assert.equal(new URL(page.url()).hash, '#/research/connections', 'visit state does not enter the URL');
      await page.screenshot({ path: `${output}/returned-${name}.jpg`, quality: 75 });

      // An explicit collection visit ends the bookmark; a fresh atlas starts at its default.
      await page.getByRole('link', { name: 'Browse all studies', exact: false }).click();
      await page.locator('.ob-research').waitFor();
      await page.getByRole('link', { name: 'Explore the connections', exact: false }).click();
      await page.locator('.rc-focus h2').waitFor();
      assert.equal(await page.getByLabel('Inspect a study').inputValue(), '');
      assert.equal(await page.getByLabel('Explore a premise').inputValue(), 'generalization');
      assert.equal(await page.getByLabel('Choose a research field').inputValue(), 'all');

      await openAtlasChooser(page);
      await page.getByLabel('Inspect a study').selectOption('ai-benefits-productivity');
      await page.getByRole('link', { name: 'Open the full study', exact: false }).click();
      await page.locator('.ob-dossier h1').waitFor(); await page.goBack(); await page.locator('.rc-focus h2').waitFor();
      await page.reload(); await page.locator('.rc-focus h2').waitFor();
      assert.equal(await page.getByLabel('Inspect a study').inputValue(), '', 'reload clears visit-only state');
      assert.deepEqual(await storage(), initialStorage);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(blocked, []); assert.deepEqual(errors, []);
      records.push({ width, reducedMotion, passed: true, storage: initialStorage, blocked, errors });
      await writeFile(`${output}/browser-results.json`, JSON.stringify({ base: base.href, records }, null, 2));
      console.log(`${name}: passed`);
    } catch (error) {
      records.push({ width, reducedMotion, passed: false, error: String(error), blocked, errors });
      await writeFile(`${output}/browser-results.json`, JSON.stringify({ base: base.href, records }, null, 2));
      throw error;
    } finally { await context.close(); }
  }
  if (scope !== 'repair') await writeFile(`${output}/browser-results.json`, JSON.stringify({ base: base.href, records }, null, 2));
} finally { await browser.close(); }
