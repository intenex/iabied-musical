/** Targeted regression checks for the independent critic's three findings. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.RESEARCH_FEEDBACK_OUT ?? 'out/observatory-qa/thirtysixth-feedback-build/repair';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const checks: unknown[] = [], errors: string[] = [], blocked: string[] = [];
const focus = process.env.RESEARCH_FEEDBACK_VIEWPORTS?.split(',');
try {
  for (const [width, height] of [[320, 568], [390, 500], [1440, 600], [390, 844]]) {
    if (focus && !focus.includes(`${width}x${height}`)) continue;
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: width === 320 ? 'no-preference' : 'reduce' });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (request.method() !== 'GET' || url.origin !== new URL(base).origin || url.pathname.startsWith('/api/')) { blocked.push(`${request.method()} ${url.pathname}`); return route.abort(); }
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${base}#/objections/slow-feedback`);
    const exhibit = page.locator('.rf-exhibit'), primary = exhibit.locator('.rf-primary'); await exhibit.waitFor();
    const geometry: unknown[] = [];
    async function coVisible(phase: string) {
      await page.waitForFunction(() => {
        const working = document.querySelector('.rf-working')?.getBoundingClientRect();
        return working && working.top >= -1 && working.bottom <= innerHeight + 1;
      });
      const boxes = await exhibit.locator('.rf-working,.rf-counter,.rf-check-dome,.rf-return-track,.rf-tape,.rf-primary').evaluateAll(nodes => nodes.map(node => {
        const rect = node.getBoundingClientRect(); return { class: node.getAttribute('class'), top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height };
      }));
      assert.ok(boxes.every(box => box.top >= -1 && box.bottom <= height + 1), JSON.stringify({ phase, width, height, boxes }));
      assert.equal(await exhibit.locator('.rf-counter').count(), 1, 'The actual counter is co-visible, without a detached clone');
      assert.equal(await exhibit.locator('.rf-return-track').count(), 1);
      geometry.push({ phase, boxes });
    }
    async function advance() { await primary.click(); assert.equal(await page.evaluate(() => document.activeElement?.className), 'rf-primary'); await coVisible((await exhibit.getAttribute('data-phase'))!); }
    await primary.focus(); await page.keyboard.press('Space'); await coVisible('proposed');
    await advance();
    if (width === 320) await page.screenshot({ path: `${output}/checked-${width}x${height}.png` });
    assert.match(await exhibit.getByTestId('research-check-work').innerText(), /45 tokens.*35 fixed.*10 running/s);
    await advance(); assert.equal(await exhibit.getByTestId('research-reference-work').innerText(), '9 tokens');
    const cartridge = exhibit.locator('.rf-return-cartridge');
    if (width === 320) {
      const motion = await cartridge.evaluate(node => ({ iterations: getComputedStyle(node).animationIterationCount, duration: getComputedStyle(node).animationDuration }));
      assert.deepEqual(motion, { iterations: '1', duration: '0.85s' });
      await cartridge.evaluate(async node => { await Promise.all(node.getAnimations().map(animation => animation.finished)); });
      await coVisible('installed animation endpoint');
    }
    await page.screenshot({ path: `${output}/installed-${width}x${height}.png` });
    await advance(); assert.equal(await exhibit.getByTestId('research-reference-work').innerText(), '9 tokens');
    await advance(); assert.match(await exhibit.getByTestId('research-check-work').innerText(), /40 tokens.*35 fixed.*5 running/s);
    await advance(); assert.equal(await exhibit.getByTestId('research-reference-work').innerText(), '6 tokens');
    assert.match(await exhibit.locator('.rf-saturation').innerText(), /Two supplied improvements/);

    // Exact loss sequence: a settled run, then two controls before any new receipt.
    await exhibit.getByRole('button', { name: /Use the result once/ }).click();
    const retained = await exhibit.locator('.rf-earlier').innerText(); assert.match(retained, /Round 2.*Count \+ reuse → Multiply \+ reuse/);
    await exhibit.getByRole('checkbox', { name: /Make checking the bottleneck/ }).check();
    assert.equal(await exhibit.locator('.rf-earlier').innerText(), retained);
    await exhibit.getByRole('button', { name: /Keep it for the next round/ }).click();
    assert.equal(await exhibit.locator('.rf-earlier').innerText(), retained);
    await advance(); await advance();
    assert.match(await exhibit.getByTestId('research-check-work').innerText(), /249 tokens.*213 fixed.*36 running/s);
    await advance(); await advance(); await advance();
    assert.match(await exhibit.getByTestId('research-check-work').innerText(), /222 tokens.*213 fixed.*9 running/s);
    await advance();
    await exhibit.getByRole('button', { name: /Try the suspicious shortcut/ }).click();
    await coVisible('shortcut proposed'); await advance();
    assert.match(await exhibit.locator('.rf-check-answer').innerText(), /3 × 3: 9 cells, answer 16/);
    assert.match(await exhibit.locator('.rf-status').innerText(), /16.*9/);
    await advance(); assert.equal(await exhibit.getAttribute('data-tool'), 'Multiply + reuse');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const visibleControls = await exhibit.locator('button,summary,a').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => ({ text: node.textContent, height: node.getBoundingClientRect().height })));
    assert.ok(visibleControls.every(control => control.height >= 43.5), JSON.stringify(visibleControls));
    checks.push({ viewport: [width, height], geometry, retention: 'unchanged across two empty new comparisons', checking: { small: '35 fixed + 10→5 candidate = 45→40', wide: '213 fixed + 36→9 candidate = 249→222' }, controls: visibleControls.length });
    await context.close();
  }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${output}/repair-report.json`, JSON.stringify({ checks, errors, blocked, evidence: 'Targeted local browser regression only; pending independent re-review.' }, null, 2));
  console.log(JSON.stringify({ passed: true, viewports: checks.length, errors, blocked }, null, 2));
} finally { await browser.close(); }
