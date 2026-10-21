/** Explicit local QA, never a hosted or recurring job. Uses the already-running Vite server. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';

const output = new URL('../../out/observatory-qa/twelfth-sequence-build/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const harness = process.env.SEQUENCE_LAB_QA_HARNESS === '1';
const appBase = (process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/').split('#')[0];
const base = harness ? process.env.SEQUENCE_LAB_QA_URL ?? 'http://127.0.0.1:5188/out/observatory-qa/twelfth-sequence-build/harness.html' : `${appBase}#/learn/transformer`;
if (harness) {
  await writeFile(`${output}/harness.html`, '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local sequence lab QA</title><style>body{margin:0;background:#0c2028}main{max-width:1050px;margin:0 auto;padding:24px 16px}.qa-controls{display:flex;gap:8px;padding-bottom:18px}.qa-controls button{min-height:44px;padding:8px 12px;color:#ddd;background:#18323a;border:1px solid #526f70}button,select{font:inherit}</style></head><body><div id="harness"></div><script type="module" src="./harness.tsx"></script></body></html>');
  await writeFile(`${output}/harness.tsx`, "import React,{useState} from 'react';import {createRoot} from 'react-dom/client';import {SequenceLab} from '/src/observatory/neural/SequenceLab.tsx';import '/src/observatory/observatory.css';function Harness(){const[active,setActive]=useState(true),[mounted,setMounted]=useState(true);return <main><div className='qa-controls'><button onClick={()=>setActive(x=>!x)}>QA {active?'Close':'Reopen'} lab</button><button onClick={()=>setMounted(x=>!x)}>QA {mounted?'Unmount':'Remount'} lab</button></div>{mounted&&<div hidden={!active}><SequenceLab active={active}/></div>}</main>}createRoot(document.getElementById('harness')!).render(<Harness/>);");
}

const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce' });
const rejected: string[] = [], errors: string[] = [], checks: string[] = [];
const origin = new URL(base).origin;
await context.route('**/*', route => {
  const request = route.request(), url = new URL(request.url());
  if (request.method() !== 'GET' || url.origin !== origin || url.pathname.startsWith('/api/')) { rejected.push(`${request.method()} ${url.href}`); return route.abort('blockedbyclient'); }
  return route.continue();
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on('pageerror', error => errors.push(error.message));
const updates = async () => Number(await page.locator('.sq-update-count').getAttribute('data-updates'));
const ready = async (count: number) => { await page.waitForFunction(expected => Number(document.querySelector('.sq-update-count')?.getAttribute('data-updates')) === expected && (document.querySelector('.sq-teach') as HTMLButtonElement)?.disabled === false, count); };
const targetProbability = async () => Number((await page.locator('.sq-probabilities .is-answer output').innerText()).replace('%', ''));
const openLab = async () => {
  if (!harness) {
    await page.locator('.sq-bridge').waitFor();
    assert.equal(await page.locator('.sq-bridge').evaluate(element => (element as HTMLDetailsElement).open), false);
    assert.equal(await page.locator('.sq-lab').count(), 0, 'the lab does not mount before the optional bridge opens');
    await page.locator('.sq-bridge>summary').click();
  }
  await page.locator('.sq-lab').waitFor(); await page.evaluate(() => document.fonts.ready);
};
const fits = async (width: number) => {
  const dimensions = await page.evaluate(() => ({ body: document.body.scrollWidth, document: document.documentElement.scrollWidth }));
  assert.ok(dimensions.body <= width + 1 && dimensions.document <= width + 1, `${width}px page fits: ${JSON.stringify(dimensions)}`);
  const instruments = await page.locator('.sq-lab,.sq-instrument,.sq-attention-grid,.sq-vector').evaluateAll(elements => elements.map(element => ({ name: element.className, client: element.clientWidth, scroll: element.scrollWidth })));
  assert.ok(instruments.every(element => element.scroll <= element.client + 1), `No instrumentation overflow: ${JSON.stringify(instruments)}`);
};
try {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 }); await page.goto(base); await page.reload(); await openLab();
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert.equal(await updates(), 0); await page.waitForTimeout(80); assert.equal(await updates(), 0, 'no automatic training');
    await fits(width);
    await page.locator('.sq-lab').screenshot({ path: `${output}/before-${width}.png` });
    const first = await targetProbability();
    await page.getByRole('button', { name: 'Teach the pattern' }).click(); await ready(200);
    await page.getByRole('button', { name: 'Teach the pattern' }).click(); await ready(400);
    assert.ok(await targetProbability() > 99); assert.ok(await targetProbability() > first);
    assert.equal(await page.locator('.sq-score-strip>div').nth(1).locator('strong').innerText(), '100.0%');
    const view = await page.evaluate(() => ['.sq-toolbar', '.sq-input-strip', '.sq-readout', '.sq-probabilities'].map(selector => { const box = document.querySelector(selector)!.getBoundingClientRect(); return { selector, top: box.top, bottom: box.bottom }; }));
    assert.ok(view.every(box => box.top >= 0 && box.bottom < 844), `${width}px actions, inputs and consequences together: ${JSON.stringify(view)}`);
    await page.screenshot({ path: `${output}/trained-fold-${width}.png` });
    await page.locator('.sq-lab').screenshot({ path: `${output}/trained-${width}.png` });
    // A changed query recomputes the actual learned prediction without another update.
    await page.getByLabel('Repeated query key').selectOption('1');
    assert.equal(await updates(), 400); assert.ok(await targetProbability() > 99);
    await page.getByLabel('Repeated query key').selectOption('0');
    await page.locator('.sq-depth>summary').click();
    const cleanProbability = await targetProbability();
    await page.getByRole('button', { name: 'Erase route', exact: true }).click();
    assert.ok(await targetProbability() < cleanProbability - 20, 'erasing the selected actual matching value route has a measured consequence');
    assert.equal(await updates(), 400);
    await page.locator('.sq-lab').screenshot({ path: `${output}/erase-${width}.png` });
    await page.getByRole('button', { name: 'Block route', exact: true }).click();
    assert.equal(await page.locator('.sq-attention-grid .is-selected b').innerText(), '0.0%');
    await page.getByRole('button', { name: 'Restore clean' }).click(); assert.equal(await targetProbability(), cleanProbability);
    await page.getByLabel('Inspected pass', { exact: true }).selectOption('0');
    await page.getByLabel('Inspected destination row', { exact: true }).selectOption('1');
    await page.getByRole('button', { name: /Pass 1, row 2 from row 1,/ }).click();
    await page.getByRole('button', { name: 'Erase route', exact: true }).click();
    await page.getByRole('button', { name: 'Restore clean' }).click();
    await page.locator('.sq-math>summary').click();
    assert.equal(await page.locator('.sq-vector>code').count(), 4);
    await page.getByRole('button', { name: 'Patch old r2' }).click();
    assert.match(await page.locator('.sq-patch-result>strong').innerText(), /Predicts B/);
    await page.getByRole('button', { name: 'Patch other r4' }).click();
    assert.match(await page.locator('.sq-patch-result>strong').innerText(), /Predicts C/);
    await page.locator('.sq-boundary>summary').click();
    const gap = Number((await page.locator('.sq-gap-result>strong').innerText()).split('%')[0]); assert.ok(gap < 95);
    await fits(width);
    const tooSmall = await page.locator('.sq-lab button:visible,.sq-lab select:visible').evaluateAll(elements => elements.map(element => ({ name: element.getAttribute('aria-label') ?? element.textContent, w: element.getBoundingClientRect().width, h: element.getBoundingClientRect().height })).filter(box => box.w < 43.9 || box.h < 43.9));
    assert.deepEqual(tooSmall, [], 'all visible controls have 44px targets');
    assert.equal(await page.locator('.sq-lab').evaluate(element => element.getAnimations({ subtree: true }).length), 0, 'no decorative autoplay motion');
    await page.locator('.sq-lab').screenshot({ path: `${output}/mechanism-${width}.png` });
    assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage })), storage, 'the lab does not award progress or change stored course state');
    checks.push(`${width}px: fresh initialization; 400 actual updates; query change; erasure/block/control; twelve-coordinate reads; patch/control; gap limitation; no overflow; 44px targets; reduced motion`);
  }
  // Cancellation checks use a fresh isolated mount; no training leaks across active changes.
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(base); await page.reload(); await openLab();
  // A boundary-triggered real button click avoids relying on automation's reaction latency:
  // the entire 200-update run can complete in less time than Playwright's stability checks.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => { const count = Number(document.querySelector('.sq-update-count')?.getAttribute('data-updates')); const button = Array.from(document.querySelectorAll('button')).find(element => element.textContent === 'Freeze'); if (count > 0 && button && !button.disabled) { observer.disconnect(); button.click(); } });
    observer.observe(document.querySelector('.sq-update-count')!, { attributes: true });
  });
  await page.getByRole('button', { name: 'Teach the pattern' }).click();
  await page.waitForFunction(() => Number(document.querySelector('.sq-update-count')?.getAttribute('data-updates')) > 0 && Array.from(document.querySelectorAll('button')).find(button => button.textContent === 'Freeze')?.disabled === true);
  const frozen = await updates(); assert.ok(frozen > 0 && frozen < 200); await page.waitForTimeout(150); assert.equal(await updates(), frozen);
  await page.getByRole('button', { name: 'Teach the pattern' }).click(); await ready(frozen + 200);
  await page.evaluate(useHarness => {
    const before = Number(document.querySelector('.sq-update-count')?.getAttribute('data-updates'));
    const observer = new MutationObserver(() => { const count = Number(document.querySelector('.sq-update-count')?.getAttribute('data-updates')); if (count > before) { observer.disconnect(); if (useHarness) Array.from(document.querySelectorAll('button')).find(element => element.textContent === 'QA Close lab')?.click(); else (document.querySelector('.sq-bridge>summary') as HTMLElement)?.click(); } });
    observer.observe(document.querySelector('.sq-update-count')!, { attributes: true });
  }, harness);
  await page.getByRole('button', { name: 'Teach the pattern' }).click();
  if (harness) await page.getByRole('button', { name: 'QA Reopen lab' }).waitFor();
  else await page.waitForFunction(() => !(document.querySelector('.sq-bridge') as HTMLDetailsElement).open && (document.querySelector('.sq-teach') as HTMLButtonElement).disabled);
  const closed = await updates(); assert.ok(closed > frozen + 200 && closed < frozen + 400);
  await page.waitForTimeout(150); assert.equal(await updates(), closed);
  if (harness) await page.getByRole('button', { name: 'QA Reopen lab' }).click(); else await page.locator('.sq-bridge>summary').click();
  assert.equal(await updates(), closed);
  await page.waitForTimeout(80); assert.equal(await updates(), closed, 'reopen never resumes automatically');
  await page.getByRole('button', { name: 'Reset', exact: true }).click(); assert.equal(await updates(), 0);
  await page.evaluate(useHarness => {
    const observer = new MutationObserver(() => { if (Number(document.querySelector('.sq-update-count')?.getAttribute('data-updates')) > 0) { observer.disconnect(); if (useHarness) Array.from(document.querySelectorAll('button')).find(element => element.textContent === 'QA Unmount lab')?.click(); else location.hash = '/learn/neuron'; } });
    observer.observe(document.querySelector('.sq-update-count')!, { attributes: true });
  }, harness);
  await page.getByRole('button', { name: 'Teach the pattern' }).click();
  if (harness) { await page.getByRole('button', { name: 'QA Remount lab' }).waitFor(); await page.waitForTimeout(100); await page.getByRole('button', { name: 'QA Remount lab' }).click(); }
  else { await page.locator('.sq-lab').waitFor({ state: 'detached' }); await page.waitForTimeout(100); await page.evaluate(() => { location.hash = '/learn/transformer'; }); await openLab(); }
  assert.equal(await updates(), 0); await page.waitForTimeout(100); assert.equal(await updates(), 0);
  checks.push(`Cancellation: boundary-triggered real clicks freeze at ${frozen} and close at ${closed}; stable while closed; reopen preserves weights without training; reset discards state; unmount cancels; remount starts at zero`);
  assert.deepEqual(errors, []); assert.deepEqual(rejected, [], 'no external/API/non-GET attempts');
  await writeFile(`${output}/${harness ? 'isolated-' : ''}browser-checks.json`, JSON.stringify({ base, harness, checks, errors, rejected, browser: browser.version(), widths: [1440, 390, 320], reducedMotion: 'reduce' }, null, 2));
  console.log(JSON.stringify({ checks, errors, rejected }, null, 2));
} finally { await context.close(); await browser.close(); }
