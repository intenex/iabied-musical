/** Local Chromium UI verification with an in-browser controlled stream. No paid/API requests. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { NO_APP_COPY } from '../../render/browser.ts';

const base = `${(process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/').split('#')[0]}#/guide`;
const output = process.env.OBSERVATORY_QA_OUT ?? new URL('../../out/observatory-qa/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
const errors: string[] = [];
page.on('pageerror', error => errors.push(error.message));
await page.addInitScript(() => {
  const originalFetch = window.fetch.bind(window);
  const encoder = new TextEncoder();
  const fixture = { requests: [] as unknown[], done: false, cancelled: false,
    controller: null as ReadableStreamDefaultController<Uint8Array> | null,
    emit(event: unknown) { this.controller?.enqueue(encoder.encode(JSON.stringify(event) + '\n')); },
    finish() { this.emit({ type: 'delta', text: '\n\nThe final sentence arrived after the first text was visible.' });
      this.emit({ type: 'done' }); this.done = true; this.controller?.close(); this.controller = null; },
  };
  (window as unknown as { __streamQA: typeof fixture }).__streamQA = fixture;
  window.fetch = async (resource, init) => {
    const url = typeof resource === 'string' ? resource : resource instanceof URL ? resource.href : resource.url;
    if (new URL(url, location.origin).pathname !== '/api/observatory') return originalFetch(resource, init);
    if ((init?.method ?? 'GET') === 'GET') return Response.json({ enabled: true, availableProviders: ['fixture'], requiresAccessCode: true });
    fixture.requests.push(JSON.parse(String(init?.body))); fixture.done = false; fixture.cancelled = false;
    if (!(init?.headers as Record<string, string>)?.Accept?.includes('application/x-ndjson')) throw new Error('UI did not request streaming');
    const body = new ReadableStream<Uint8Array>({ start(controller) {
      fixture.controller = controller;
      fixture.emit({ type: 'status', message: 'Connecting to the guide…' });
      fixture.emit({ type: 'meta', provider: 'fixture', model: 'fixture-model', fallbackUsed: false,
        sources: [{ id: 'C:generalization', title: 'Goal generalization', claimId: 'generalization' }] });
      fixture.emit({ type: 'delta', text: '# A careful answer\n\n**Capability is not a goal.** This is visible while the stream stays open [C:generalization].\n\n- First point\n- Second point\n\n> A quoted caveat.\n\nUse `clear boundaries`. <img src=x onerror=alert(1)>' });
      init?.signal?.addEventListener('abort', () => {
        fixture.cancelled = true; fixture.controller = null;
        try { controller.error(new DOMException('The request stopped.', 'AbortError')); } catch { /* already ended */ }
      }, { once: true });
    }, cancel() { fixture.cancelled = true; fixture.controller = null; } });
    return new Response(body, { headers: { 'content-type': 'application/x-ndjson' } });
  };
});
const checks: string[] = [];
async function sendQuestion(text: string) {
  await page.getByLabel('Your question or objection').fill(text);
  await page.getByRole('button', { name: 'Send to the guide' }).click();
  await page.locator('.ob-guide-assistant strong').filter({ hasText: 'Capability is not a goal.' }).waitFor();
}
try {
  await page.goto(base);
  await page.getByLabel('Host’s access code').fill('mock-only-access-code-0123456789');
  await sendQuestion('First browser streaming question.');
  assert.equal(await page.evaluate(() => (window as any).__streamQA.done), false);
  assert.equal(await page.getByRole('button', { name: 'Stop', exact: true }).isVisible(), true);
  assert.equal(await page.locator('.ob-guide-assistant h3').innerText(), 'A careful answer');
  assert.equal(await page.locator('.ob-guide-assistant ul li').count(), 2);
  assert.equal(await page.locator('.ob-guide-assistant blockquote').innerText(), 'A quoted caveat.');
  assert.equal(await page.locator('.ob-guide-assistant code').innerText(), 'clear boundaries');
  assert.equal(await page.locator('.ob-guide-citation').getAttribute('href'), '#/map/generalization');
  assert.equal(await page.locator('.ob-guide-assistant img').count(), 0);
  checks.push('Visible answer before completion; heading, bold, list, quote, code and source citation render; raw HTML stays text');
  await page.screenshot({ path: `${output}/streaming-desktop.png`, fullPage: true });
  await page.evaluate(() => (window as any).__streamQA.finish());
  await page.getByRole('button', { name: 'Stop', exact: true }).waitFor({ state: 'hidden' });
  assert.equal(await page.getByLabel('Your question or objection').inputValue(), '');
  await page.getByRole('button', { name: 'Start a fresh conversation' }).click();
  assert.equal(await page.locator('.ob-guide-message').count(), 0);
  await sendQuestion('Second isolated question to stop.');
  assert.equal(await page.evaluate(() => (window as any).__streamQA.requests[1].messages.length), 1);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByText('This answer stopped before it was finished.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => (window as any).__streamQA.cancelled), true);
  assert.equal(await page.getByLabel('Your question or objection').inputValue(), 'Second isolated question to stop.');
  checks.push('Successful completion clears composer; fresh conversation clears history; Stop aborts and labels partial output while preserving question');
  await page.screenshot({ path: `${output}/streaming-partial.png`, fullPage: true });
  await page.getByRole('button', { name: 'Start a fresh conversation' }).click();
  assert.equal(await page.locator('.ob-guide-message').count(), 0);
  await sendQuestion('Third isolated question after cancelled response.');
  assert.equal(await page.evaluate(() => (window as any).__streamQA.requests[2].messages.length), 1);
  await page.evaluate(() => (window as any).__streamQA.finish());
  await page.getByRole('button', { name: 'Stop', exact: true }).waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  checks.push('Fresh conversation after cancellation excludes unfinished answer; no browser runtime errors');
  await writeFile(`${output}/streaming-browser.json`, JSON.stringify({ transport: 'controlled local browser mock; no paid calls', browser: 'Chrome for Testing via channel chromium', checks, errors }, null, 2));
  console.log(JSON.stringify({ checks, errors }, null, 2));
} finally { await browser.close(); }
