/** Manual verification of the playable opening; no show playback or provider calls. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = process.env.MAIN_ENTRANCE_QA_URL ?? 'http://127.0.0.1:5193/';
const out = process.env.MAIN_ENTRANCE_QA_OUT ?? 'out/observatory-qa/main-first-play';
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
    const nav = page.getByRole('navigation', { name: 'Explore the ideas behind the musical' });
    assert.equal(await nav.getByRole('link').count(), 2);
    assert.equal(await page.getByRole('link', {name:'Watch the musical'}).count(), 1);
    assert.ok(await page.getByRole('link', {name:'Watch the musical'}).evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight), 'The musical is the clear first action');
    assert.equal(await page.getByRole('link', { name: 'Watch the musical' }).getAttribute('href'), '#/show');
    assert.ok(await page.locator('.ml-landing').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.screenshot({ path: `${out}/initial-${width}.png` });
    const headerNav = page.getByRole('navigation', { name: 'Musical navigation', exact: true });
    const headerLinks = headerNav.locator(':scope > *');
    assert.equal(await headerLinks.count(), 7);
    for (let index = 0; index < 7; index++) {
      if (index === 0) await headerLinks.first().focus(); else await page.keyboard.press('Tab');
      await page.waitForFunction(index => {
        const rail = document.querySelector('.companion-site-nav')!, target = rail.children[index];
        const bounds = rail.getBoundingClientRect(), item = target.getBoundingClientRect();
        return document.activeElement === target && item.left >= bounds.left - 1 && item.right <= bounds.right + 1;
      }, index);
      assert.ok(await headerLinks.nth(index).evaluate(element => element.getBoundingClientRect().height >= 44));
    }
    await headerLinks.first().focus();
    await page.waitForFunction(() => {
      const rail = document.querySelector('.companion-site-nav')!;
      return rail.children[0].getBoundingClientRect().left >= rail.getBoundingClientRect().left - 1;
    });
    checks.push(`${width}: all seven header links reveal fully during keyboard traversal and retain 44px targets`);
    await page.locator('.ml-first-play>summary').click();
    const swap = page.getByRole('button', { name: 'Swap the places', exact: true });
    const scene = page.locator('.oh-shortcut-scene');
    await swap.scrollIntoViewIfNeeded();
    await swap.focus(); await swap.press('Enter');
    await page.waitForFunction(() => document.querySelector('.oh-run-test'));
    if (width <= 390) {
      await page.waitForFunction(() => { const r = document.querySelector('.oh-shortcut-scene')!.getBoundingClientRect(); return r.top >= 48 && r.bottom <= innerHeight; });
      assert.ok(await page.locator('.oh-run-test').evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 48 && r.bottom <= innerHeight; }), 'Phone Run and changed inputs stay together');
    }
    assert.match((await scene.getAttribute('aria-label'))!, /Choices are hidden/);
    assert.equal(await page.locator('.oh-predict-first').getAttribute('open'), null);
    await page.getByRole('button', { name: 'Run this test' }).click();
    await page.waitForFunction(() => document.activeElement?.classList.contains('oh-experiment-result'));
    assert.match(await page.locator('.oh-experiment-result').innerText(), /A and B choose the star; C chooses the circle/);
    assert.equal(await page.locator('.oh-prediction-feedback').count(), 0, 'Skipping predictions invents no score');
    assert.equal(await page.locator('.oh-continue').getAttribute('href'), '/explore/#/learn/generalization');
    assert.ok(await page.locator('.oh-experiment-result').evaluate(el => {const r=el.getBoundingClientRect();return r.top>=48&&r.bottom<=innerHeight;}));
    await page.screenshot({ path: `${out}/result-${width}.png` });
    await page.getByRole('button', { name: 'Swap the colors', exact: true }).click();
    await page.locator('.oh-predict-first > summary').click();
    for (const [letter, shape] of [['A','star'],['B','circle'],['C','circle']]) await page.getByRole('button', { name: `Predict program ${letter}: ${shape}`, exact: true }).click();
    await page.getByRole('button', { name: 'Run this test' }).click();
    assert.match(await page.locator('.oh-prediction-feedback').innerText(), /3 of your 3 predictions matched/);
    await page.locator('.oh-test-log > summary').click();
    assert.equal(await page.locator('.oh-test-log tbody tr').count(), 3);
    await page.getByRole('button', { name: 'Reveal the three rules' }).click();
    assert.ok(await page.getByText('Pick the gold object', { exact: true }).isVisible());
    assert.equal(await page.locator('.oh-instrument a').count(), 1, 'One visible continuation, including after revealing rules');
    await page.locator('.oh-continue').click();
    await page.waitForURL(url => url.pathname === '/explore/' && url.hash === '#/learn/generalization');
    await page.locator('#nw-chapter-title').waitFor();
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    checks.push(`${width}: playable opening, optional predictions, exact observations, direct learning continuation, no stored progress`);
    await open();
    await page.locator('.ml-first-play>summary').click();
    await swap.click(); await page.getByRole('button', { name: 'Run this test' }).click();
    await page.getByRole('button', { name: 'Reset the same-answer experiment' }).click();
    assert.equal(await page.locator('.oh-continue,.oh-test-log,.oh-run-test').count(), 0);
    assert.match((await scene.getAttribute('aria-label'))!, /Program A chooses the star. Program B chooses the star. Program C chooses the star/);
    checks.push(`${width}: reset clears only ephemeral experiment`);
    await open();
    const companion = nav.getByRole('link').nth(1);
    assert.equal(await companion.getAttribute('href'), '/explore/#/home/try');
    await companion.focus(); await companion.press('Enter');
    await page.waitForURL(url => url.pathname === '/explore/' && url.hash === '#/home/try');
    const atExperiment = async () => {
      await page.waitForFunction(() => {
        const section = document.querySelector('#oh-first-experiment');
        const heading = document.querySelector('#oh-first-title');
        const control = [...document.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Swap the places');
        if (!section || !heading || !control) return false;
        const top = section.getBoundingClientRect().top;
        const title = heading.getBoundingClientRect();
        return document.activeElement === section && top < 80 && title.top >= 0 && title.bottom < innerHeight && control.getBoundingClientRect().bottom <= innerHeight;
      });
    };
    await atExperiment();
    assert.equal(await page.getByRole('link', { name: 'Watch the musical instead' }).getAttribute('href'), '/#/show');
    await page.screenshot({ path: `${out}/companion-handoff-${width}.png` });
    await page.reload(); await atExperiment();
    await page.goBack(); await page.locator('.ml-landing').waitFor();
    await page.goForward(); await atExperiment();
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    await page.getByRole('link', { name: 'The Observatory home', exact: true }).click();
    await page.waitForURL(url => url.hash === '#/');
    await page.waitForFunction(() => scrollY === 0);
    assert.ok(await page.getByRole('link', { name: 'Watch the musical', exact: true }).evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    assert.equal(await page.locator('.oh-entry-story').count(), 0);
    await page.getByRole('button', { name: 'Or explore the ideas below' }).focus();
    await page.keyboard.press('Enter');
    await atExperiment();
    checks.push(`${width}: companion handoff, refresh and history start at a focused playable idea; direct home remains musical-first`);
    for (const route of ['wish', 'journey']) {
      await open();
      const link = route === 'wish' ? nav.getByRole('link').first() : page.locator('.ml-footer a');
      await link.focus(); await link.press('Enter');
      await page.waitForURL(url => url.pathname === '/explore/' && url.hash === `#/${route}`);
      await page.locator('main h1').waitFor();
      assert.equal(await page.evaluate(() => localStorage.length), 0);
      checks.push(`${width}: secondary strip directly enters ${route} by keyboard`);
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  assert.ok(calls.every(url => new URL(url).pathname === '/api/observatory'));
  await writeFile(`${out}/result.json`, JSON.stringify({ base, checks, errors, stubbedStatusCalls: calls.length, paidCalls: 0 }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, errors, base }, null, 2));
} catch (error) {
  await writeFile(`${out}/failure.json`, JSON.stringify({ base, checks, errors, failure: error instanceof Error ? error.stack : String(error), paidCalls: 0 }, null, 2));
  throw error;
} finally { await browser.close(); }
