/** Manual local-only interaction checks; no provider or API requests. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.RESOURCE_APPETITE_OUT ?? 'out/observatory-qa/thirtyseventh-coverage-audit';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const errors: string[] = [], blocked: string[] = [], checks: unknown[] = [];
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }, { width: 320, height: 740 }, { width: 1024, height: 600 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() !== 'GET' || url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) { blocked.push(`${request.method()} ${url.pathname}`); return route.abort(); }
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections/satiation`);
    const exhibit = page.locator('.ra-exhibit'); await exhibit.waitFor();
    const primary = exhibit.locator('.ra-primary');
    const advance = async () => {
      await primary.click(); assert.equal(await page.evaluate(() => document.activeElement?.className), 'ra-primary');
      await page.waitForFunction(() => {
        const box = document.querySelector('.ra-stage')!.getBoundingClientRect();
        return box.top >= 60 && box.bottom <= innerHeight - 12;
      });
    };
    const taken = async () => Number(await exhibit.getAttribute('data-taken'));
    assert.equal(await taken(), 0);
    await primary.focus(); await page.keyboard.press('Space');
    assert.equal(await taken(), 1);
    assert.equal(await exhibit.locator('.ra-home.is-dark').count(), 1);
    assert.equal(await exhibit.locator('.ra-lamp.is-lit').count(), 4);
    assert.match(await exhibit.getByTestId('resource-decision').innerText(), /\+3 − 1 effort = \+2/);
    await advance(); await advance();
    assert.equal(await taken(), 3); assert.equal(await exhibit.locator('.ra-home.is-dark').count(), 3);
    assert.match(await exhibit.getByTestId('resource-lamps').innerText(), /6\s+· more still counts/);
    assert.match(await exhibit.locator('.ra-reading').innerText(), /cells ran out.*appetite did not/);
    assert.equal(await primary.getAttribute('aria-disabled'), 'true');
    await primary.focus(); await page.keyboard.press('Space'); assert.equal(await taken(), 3);
    await exhibit.locator('.ra-stage').screenshot({ path: `${output}/ongoing-${viewport.width}.png` });

    await exhibit.getByRole('button', { name: /Three is enough/ }).click();
    assert.equal(await taken(), 0); assert.match(await exhibit.locator('.ra-earlier').innerText(), /More light.*6 workshop lamps; 0 lit homes/);
    await advance(); assert.equal(await taken(), 0); assert.equal(await exhibit.getAttribute('data-complete'), 'true');
    assert.equal(await exhibit.locator('.ra-home.is-dark').count(), 0);
    assert.match(await exhibit.getByTestId('resource-decision').innerText(), /\+0 − 1 effort = -1/);
    await exhibit.locator('.ra-stage').screenshot({ path: `${output}/enough-${viewport.width}.png` });
    if (viewport.width === 320 || viewport.height === 600) await page.screenshot({ path: `${output}/finite-context-${viewport.width}.png` });

    await exhibit.locator('.ra-countercase summary').click();
    await exhibit.getByRole('checkbox', { name: /Add one unfinished wish/ }).check();
    await advance(); await advance(); await advance(); assert.equal(await taken(), 3);
    assert.match(await exhibit.locator('.ra-reading').innerText(), /One wish is full.*Another keeps going/);
    assert.match(await exhibit.getByTestId('resource-decision').innerText(), /\+0 \+ 2.*− 1 effort = \+1/);
    await exhibit.getByRole('checkbox', { name: /Value the homes/ }).check();
    await advance(); assert.equal(await taken(), 0);
    assert.match(await exhibit.getByTestId('resource-decision').innerText(), /− 3 for the home.*= -2/);
    await exhibit.getByRole('checkbox', { name: /Add one unfinished wish/ }).uncheck();
    await exhibit.getByRole('button', { name: /Keep making more/ }).click();
    await advance(); assert.equal(await taken(), 0);
    assert.match(await exhibit.getByTestId('resource-decision').innerText(), /\+3 − 1 effort − 3.*= -1/);
    // Multiple preferences may outweigh preservation: this control is not an absolute permission gate.
    await exhibit.getByRole('checkbox', { name: /Add one unfinished wish/ }).check();
    await advance(); assert.equal(await taken(), 1);
    await exhibit.getByRole('button', { name: 'Reset', exact: true }).click();
    assert.equal(await taken(), 0); assert.equal(await exhibit.getAttribute('data-complete'), 'false');
    assert.equal(await exhibit.locator('.ra-earlier').count(), 0);
    await exhibit.locator('.ra-rules summary').click(); await exhibit.locator('.ra-sources summary').click();
    assert.equal(await exhibit.locator('.ra-sources a').count(), 4);
    assert.match(await exhibit.locator('.ra-rules').innerText(), /permanently secure/);
    assert.match(await exhibit.locator('.ra-sources').innerText(), /not experimental results/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No page overflow');
    const controls = await exhibit.locator('button,summary,a').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => ({ text: node.textContent, height: node.getBoundingClientRect().height })));
    assert.ok(controls.every(control => control.height >= 43.5), JSON.stringify(controls));
    await advance();
    assert.equal(await exhibit.locator('.ra-energy-cell.is-taken').first().evaluate(node => getComputedStyle(node).animationName), 'none');
    const stage = await exhibit.locator('.ra-stage').boundingBox();
    checks.push({ viewport, stage, controlCount: controls.length, branches: ['same access, ongoing takes three', 'finite goal leaves all three', 'residual preference reopens demand', 'preservation reverses choice', 'combined preferences can outweigh preservation', 'finite finish, reset, native keyboard and reduced motion'] });
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  await context.route('**/*', route => { const request = route.request(), url = new URL(request.url()); return request.method() === 'GET' && url.origin === new URL(base).origin && !url.pathname.startsWith('/api/') ? route.continue() : route.abort(); });
  const page = await context.newPage(); await page.goto(`${base}#/objections/satiation`);
  const exhibit = page.locator('.ra-exhibit'); await exhibit.waitFor();
  await exhibit.locator('.ra-primary').click();
  const moving = exhibit.locator('.ra-energy-cell.is-taken').first();
  const motion = await moving.evaluate(node => ({ duration: getComputedStyle(node).animationDuration, iterations: getComputedStyle(node).animationIterationCount }));
  assert.equal(motion.iterations, '1'); assert.ok(parseFloat(motion.duration) <= .8);
  await exhibit.getByRole('button', { name: 'Pause motion', exact: true }).click();
  assert.equal(await moving.evaluate(node => getComputedStyle(node).animationPlayState), 'paused');
  await exhibit.getByRole('button', { name: 'Resume motion', exact: true }).click();
  await moving.evaluate(async node => { await Promise.all(node.getAnimations().map(animation => animation.finished)); });
  const endpoint = await moving.evaluate(node => ({ transform: getComputedStyle(node).transform, y: node.getBoundingClientRect().y }));
  assert.match(endpoint.transform, /105, -61/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => document.querySelector('.ra-exhibit')?.getAttribute('data-motion') === 'paused');
  checks.push({ finiteMotion: motion, endpoint, offscreenSuspension: true });
  await context.close();
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/browser-report.json`, JSON.stringify({ base, checks, errors, blocked, evidence: 'Local authored arithmetic and rendered UI checks; no AI model or user-comprehension evidence.' }, null, 2));
  console.log(JSON.stringify({ passed: true, checks, errors, blocked }, null, 2));
} finally { await browser.close(); }
