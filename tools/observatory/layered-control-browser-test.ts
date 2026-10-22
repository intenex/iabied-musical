/** Manual local regression; fresh browser storage and no provider requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.LAYERED_QA_OUT ?? 'out/observatory-qa/thirtyfirst-layered-control';
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const errors:string[] = [], blocked:string[] = [], checks:string[] = [];
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== new URL(base).origin || request.method() !== 'GET' || url.pathname.startsWith('/api/')) { blocked.push(request.url()); return route.abort(); }
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections/layered-control?journey=tests-and-trust&stop=layered-control`);
    const article = page.locator('#ob-objection-layered-control');
    const opener = article.getByRole('button', { name: 'Try two checks on one mistake', exact: true });
    await opener.waitFor();
    assert.equal(await page.locator('.ds-starter').count(), 0, 'Example is optional');
    await opener.press('Enter');
    const example = article.locator('.ds-starter');
    assert.equal(await page.locator('.ds-starter').count(), 1, 'One reused example');
    await page.waitForFunction(() => document.activeElement?.matches('.ds-heading h3'));
    await page.keyboard.press('Tab');
    assert.equal(await example.getByRole('button', { name: 'Pause movement' }).evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Tab');
    assert.equal(await example.locator('.ds-primary').evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Enter');
    assert.match(await example.locator('.ds-feedback').innerText(), /Both checks pass\. The wrong parcel goes out/);
    await example.locator('.ds-primary').press('Space');
    await example.locator('.ds-primary').press('Enter');
    assert.match(await example.locator('.ds-feedback').innerText(), /Check 2 stops the extra lamps/);
    const box = await example.locator('.ds-feedback').boundingBox();
    assert(box && box.y >= 0 && box.y + box.height <= 844, 'Outcome remains beside action');
    await page.screenshot({ path: `${output}/separate-check-${width}.png` });
    await example.locator('.ds-primary').press('Enter');
    await example.locator('.ds-primary').press('Enter');
    assert.match(await example.locator('.ds-feedback').innerText(), /Both records now say 3/);
    await example.getByText('What does this have to do with AI?', { exact: true }).press('Enter');
    assert.match(await example.locator('.ds-transfer').innerText(), /does not show that real AI checks are independent/);
    assert.equal(await example.locator('a[href="#/objections/layered-control"]').count(), 0, 'No self-link inside the selected objection');
    const research = example.getByRole('link', { name: 'Open the actual experiment' });
    await research.click();
    await page.waitForURL('**/#/research/ai-control?journey=tests-and-trust&stop=layered-control');
    await page.goBack();
    await article.waitFor();
    if (!(await article.locator('.ds-starter').count())) await article.getByRole('button', { name: 'Try two checks on one mistake', exact: true }).click();
    await article.getByRole('button', { name: 'Close example and return to the discussion' }).click();
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Try two checks on one mistake');
    assert.equal(await page.locator('.ds-starter').count(), 0);
    assert.match(await article.innerText(), /The strongest skeptical case/i);
    assert.match(await article.innerText(), /The book’s answer/i);
    assert.match(await article.innerText(), /What remains unresolved/i);
    assert.equal(await page.evaluate(() => localStorage.length), 0, 'No autosave or credit');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    checks.push(`${width}: optional example, keyboard focus, shared failure, separate catch, shared record failure, exact sources, trail-preserving detour, close focus, no autosave or overflow`);
    await context.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/report.json`, JSON.stringify({ base, checks, errors, blocked, paidCalls: 0 }, null, 2));
  console.log(JSON.stringify({ checks, errors, blocked }, null, 2));
} finally { await browser.close(); }
