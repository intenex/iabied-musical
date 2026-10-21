/** Manual verification of direct visual entrances; no show playback or provider calls. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = process.env.MAIN_ENTRANCE_QA_URL ?? 'http://127.0.0.1:5193/';
const out = 'out/observatory-qa/main-entrance';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: string[] = [], errors: string[] = [], calls: string[] = [];
try {
  for (const width of [1440, 768, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    await context.route('**/api/**', route => { calls.push(route.request().url()); return route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' }); });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const open = async () => { await page.goto(base); await page.locator('.ml-landing').waitFor(); await page.evaluate(() => document.fonts.ready); };
    await open();
    const nav = page.getByRole('navigation', { name: 'Choose your way into the experience' });
    assert.equal(await nav.getByRole('link').count(), 3);
    assert.equal(await page.locator('.ml-world a').count(), 3);
    assert.equal(await nav.getByRole('link', { name: /The musical/ }).getAttribute('href'), '#/show');
    assert.equal(await page.locator('.ml-world').getByRole('link', { name: /Enter The musical/ }).getAttribute('href'), '#/show');
    assert.ok(await page.locator('.ml-landing').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.screenshot({ path: `${out}/initial-${width}.png` });
    for (const target of ['card', 'door']) {
      for (const route of ['wish', 'journey']) {
        await open();
        const index = route === 'wish' ? 1 : 2;
        const link = target === 'card' ? page.locator('.ml-door-switch a').nth(index) : page.locator('.ml-world a').nth(index);
        await link.focus();
        assert.ok(await link.evaluate(el => el === document.activeElement));
        if (target === 'door') await link.press('Enter'); else await link.click();
        await page.waitForURL(url => url.pathname === '/explore/' && url.hash === `#/${route}`);
        await page.locator('main h1').waitFor();
        assert.equal(await page.evaluate(() => localStorage.length), 0, 'Navigation earns no progress and creates no notes');
        checks.push(`${width}: ${target} enters ${route} directly`);
      }
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  // The status GET is a stub; these entry paths must never send a provider request.
  assert.ok(calls.every(url => new URL(url).pathname === '/api/observatory'));
  await writeFile(`${out}/result.json`, JSON.stringify({ base, checks, errors, stubbedStatusCalls: calls.length }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, errors, base }, null, 2));
} finally { await browser.close(); }
