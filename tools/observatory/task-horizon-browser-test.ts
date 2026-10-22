/** Manual local-only checks. Reads local assets; never runs an agent or contacts an API. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.TASK_HORIZON_OUT ?? 'out/observatory-qa/thirtyeighth-coverage-audit/task-horizon';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const errors: string[] = [], blocked: string[] = [], checks: unknown[] = [];
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }, { width: 320, height: 740 }, { width: 1024, height: 600 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    await context.route('**/*', route => { const request = route.request(), url = new URL(request.url()); if (request.method() !== 'GET' || url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) { blocked.push(`${request.method()} ${url.pathname}`); return route.abort(); } return route.continue(); });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections/scaling-ceiling`); const exhibit = page.locator('.th-exhibit').first(); await exhibit.waitFor();
    assert.match(await exhibit.locator('.th-archive').innerText(), /8 September 2026/);
    assert.equal(await exhibit.getAttribute('data-agent'), 'mythos'); assert.equal(await exhibit.locator('.th-attempt-tray .is-pass').count(), 0);
    await exhibit.locator('.th-predict summary').click(); await exhibit.getByRole('button', { name: 'All pass', exact: true }).click();
    const reveal = exhibit.locator('.th-reveal'); await reveal.focus(); await page.keyboard.press('Space');
    assert.equal(await exhibit.locator('.th-attempt-tray .is-pass').count(), 4); assert.match(await exhibit.locator('.th-attempt-reading').innerText(), /4 \/ 4 passed/);
    assert.match(await exhibit.locator('.th-attempt-reading').innerText(), /small sample is not a guarantee/); assert.match(await exhibit.locator('.th-sparse-warning').innerText(), /above 16 human hours/);
    await exhibit.locator('.th-attempt-bench').screenshot({ path: `${output}/attempts-${viewport.width}.png` });
    const before = await exhibit.locator('.th-pointer').getAttribute('style');
    await exhibit.getByRole('button', { name: /80%/ }).click(); assert.equal(await exhibit.getAttribute('data-requirement'), '80');
    assert.match(await exhibit.locator('.th-estimate').innerText(), /3\.1 hr/); assert.match(await exhibit.locator('.th-estimate').innerText(), /1\.6–6\.6 hr/);
    assert.notEqual(await exhibit.locator('.th-pointer').getAttribute('style'), before); assert.equal(await exhibit.locator('.th-sparse-warning').count(), 0);
    await exhibit.locator('.th-horizon-bench').screenshot({ path: `${output}/reliability-${viewport.width}.png` });
    await exhibit.getByRole('combobox', { name: 'Choose an archived agent' }).selectOption('sonnet37'); assert.equal(await exhibit.getAttribute('data-revealed'), 'false');
    await reveal.click(); assert.equal(await exhibit.locator('.th-attempt-tray .is-fail').count(), 4); assert.match(await exhibit.locator('.th-estimate').innerText(), /12\.1 min/);
    assert.match(await exhibit.locator('.th-earlier').first().innerText(), /Mythos.*4\/4/);
    await exhibit.getByRole('combobox', { name: 'Choose a measured task' }).selectOption('0'); await reveal.click(); assert.equal(await exhibit.locator('.th-attempt-tray .is-pass').count(), 2);
    await exhibit.getByRole('combobox', { name: 'Choose a measured task' }).selectOption('2'); await reveal.click(); assert.equal(await exhibit.locator('.th-attempt-tray .is-pass').count(), 4);
    await exhibit.locator('.th-fit summary').click(); assert.match(await exhibit.locator('.th-fit').innerText(), /curve is not fitted to them/); assert.equal(await exhibit.locator('.th-observed').count(), 6);
    await exhibit.locator('.th-record summary').click(); assert.match(await exhibit.locator('.th-record').innerText(), /mystery_function_8/); assert.match(await exhibit.locator('.th-record').innerText(), /does not isolate a model-only cause/);
    await exhibit.locator('.th-limits summary').click(); assert.match(await exhibit.locator('.th-limits').innerText(), /2–30 minutes/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${viewport.width}: no page overflow`);
    assert.equal(await exhibit.locator('.th-pointer').evaluate(node => getComputedStyle(node).transitionDuration), '0s');
    checks.push({ viewport, branches: ['recorded successes', 'source warning', 'P50/P80 estimate and interval movement', 'historical failure comparison', 'uneven task outcomes', 'fit/count distinction', 'primary task identity', 'source limitations', 'keyboard/reduced motion/no overflow'] });
    await page.goto(`${base}#/research/metr-task-horizons`); await page.locator('.th-exhibit:not(.th-compact)').waitFor(); assert.match(await page.locator('.ob-dossier-limit').innerText(), /runtime/);
    await page.goto(`${base}#/research`); await page.getByRole('searchbox', { name: 'Search research & incidents' }).fill('time horizon');
    const card = page.locator('.ob-study-card').filter({ hasText: 'An hour of work. How often does it finish?' }); await card.locator('.ob-study-preview summary').click();
    const compact = card.locator('.th-compact'); await compact.waitFor(); await compact.getByRole('button', { name: /80%/ }).click(); assert.match(await compact.locator('.th-estimate').innerText(), /3\.1 hr/);
    assert.equal(await compact.getByRole('link', { name: /Inspect the task attempts/ }).getAttribute('href'), '#/research/metr-task-horizons');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (viewport.width === 390) await compact.screenshot({ path: `${output}/compact-mobile.png` });
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  await context.route('**/*', route => { const request = route.request(), url = new URL(request.url()); return request.method() === 'GET' && url.origin === new URL(base).origin && !url.pathname.startsWith('/api/') ? route.continue() : route.abort(); });
  const page = await context.newPage(); await page.goto(`${base}#/objections/scaling-ceiling`); const exhibit = page.locator('.th-exhibit').first(); await exhibit.waitFor();
  await exhibit.locator('.th-reveal').click(); const animation = await exhibit.locator('.th-attempt').first().evaluate(node => ({ duration: getComputedStyle(node).animationDuration, iterations: getComputedStyle(node).animationIterationCount }));
  assert.equal(animation.iterations, '1'); assert.ok(parseFloat(animation.duration) <= .4);
  await exhibit.getByRole('button', { name: 'Pause motion', exact: true }).click(); assert.equal(await exhibit.getAttribute('data-motion'), 'off');
  assert.equal(await exhibit.locator('.th-pointer').evaluate(node => getComputedStyle(node).transitionDuration), '0s'); await context.close();
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/checks.json`, JSON.stringify({ base, checks, errors, blocked, motion: 'finite ticket reveal, user pause, and reduced-motion verified' }, null, 2)); console.log(`${checks.length} viewport workflows passed; no page errors or external/API requests.`);
} finally { await browser.close(); }
