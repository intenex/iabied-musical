/** Local, manual QA of the opened MLP. Isolated browser and GET-only app traffic. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { transformerTrace } from '../../src/observatory/neural/model.ts';
import { transformerMlpTrace } from '../../src/observatory/neural/transformer-mlp-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const out = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/forty-sixth-neural';
const origin = new URL(base).origin, errors: string[] = [], blocked: string[] = [], checks: string[] = [];
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} differs from ${b}`);
const read = async (p: Page, selector: string, attribute: string) => Number(await p.locator(selector).getAttribute(attribute));
const openInstrument = async (p: Page) => { await p.locator('.tf-exact > summary').click(); };
const view = async (p: Page) => { await p.locator('.tm-circuit').evaluate(e => e.scrollIntoView({ block: 'center' })); await p.evaluate(() => document.fonts.ready); };
const slider = async (p: Page, name: string, value: number) => {
  await p.getByRole('slider', { name, exact: true }).evaluate((e, v) => { const input = e as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(v)); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); }, value);
};
async function verify(p: Page, q: number[], a: number, m: number, residual = true) {
  const block = transformerTrace(q, a, m, residual), trace = transformerMlpTrace(block.mixed, m), unit = await read(p, '.tm-circuit', 'data-unit');
  (JSON.parse((await p.locator('.tm-circuit').getAttribute('data-input'))!) as number[]).forEach((value, index) => near(value, block.mixed[index]));
  for (let c = 0; c < 2; c++) {
    near(await read(p, `[data-product="${c}"]`, 'data-value'), trace.products[unit][c]);
    near(await read(p, `[data-write-coordinate="${c}"]`, 'data-value'), block.mlp[c]);
    near(await read(p, `.tm-write>div:nth-child(${c + 1}) [data-selected-write]`, 'data-selected-write'), trace.writeProducts[c][unit]);
  }
  near(await read(p, '.tm-circuit', 'data-preactivation'), trace.preactivations[unit]);
  near(await read(p, '.tm-circuit', 'data-activation'), block.hidden[unit]);
  const probabilities = await p.locator('.tf-distribution [data-token]').evaluateAll(es => es.map(e => Number(e.getAttribute('data-probability'))));
  probabilities.forEach((value, index) => near(value, block.probs[index]));
  return trace;
}
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    try {
      await context.route('**/*', route => { const r = route.request(), u = new URL(r.url()); if (u.origin !== origin || r.method() !== 'GET' || /^\/api(?:\/|$)/.test(u.pathname)) { blocked.push(r.url()); return route.abort(); } return route.continue(); });
      const p = await context.newPage(); p.on('pageerror', e => errors.push(e.message));
      await p.goto(`${base}#/learn/transformer`); await p.locator('.tf-workbench').waitFor();
      await openInstrument(p);
      const storage = await p.evaluate(() => JSON.stringify({ ...localStorage }));
      if (width <= 760) await p.getByRole('combobox', { name: 'Follow the calculation' }).selectOption('3'); else await p.locator('.tf-station-rail button').nth(3).click();
      await verify(p, [4, 0], 1, 1); assert.equal(await read(p, '.tm-circuit', 'data-activation'), 0);
      assert.match(await p.locator('.tm-gate').innerText(), /Negative sum/);
      assert.equal(await p.getByRole('button', { name: 'Trace this neuron' }).count(), 0);
      await view(p); await p.locator('.tf-chamber').screenshot({ path: `${out}/negative-gate-${width}.jpg`, type: 'jpeg', quality: 82 });
      const before = await p.locator('.tf-distribution').innerText();
      await p.getByRole('button', { name: 'Inspect MLP neuron h1', exact: true }).focus(); await p.keyboard.press('Enter');
      assert.equal(await read(p, '.tm-circuit', 'data-unit'), 0); await verify(p, [4, 0], 1, 1);
      assert.equal(await p.locator('.tf-distribution').innerText(), before, 'inspection never changes output');
      assert.ok((await read(p, '[data-product="1"]', 'data-value')) > 0, 'negative input times negative weight is positive');
      await p.getByRole('button', { name: 'Inspect MLP neuron h2', exact: true }).click();
      await p.getByRole('button', { name: 'Color direction', exact: true }).click();
      const color = await verify(p, [0, 4], 1, 1); assert.ok(color.hidden[1] > 0);
      await view(p); await p.locator('.tf-chamber').screenshot({ path: `${out}/positive-gate-${width}.jpg`, type: 'jpeg', quality: 82 });
      if (width <= 760) { await p.getByRole('button', { name: '2 · Write back', exact: true }).click(); await verify(p, [0, 4], 1, 1); assert.equal(await p.locator('.tm-write').isVisible(), true); await p.locator('.tf-chamber').screenshot({ path: `${out}/write-back-${width}.jpg`, type: 'jpeg', quality: 82 }); await p.getByRole('button', { name: '1 · Read & gate', exact: true }).click(); assert.equal(await p.locator('.tm-gate').isVisible(), true); }
      await slider(p, 'Attention contribution', 0); await verify(p, [0, 4], 0, 1); assert.equal(await read(p, '.tm-circuit', 'data-activation'), 0);
      await slider(p, 'Attention contribution', 2); await verify(p, [0, 4], 2, 1);
      await slider(p, 'MLP contribution', 0); const muted = await verify(p, [0, 4], 2, 0); assert.ok(muted.hidden[1] > 0);
      await slider(p, 'MLP contribution', 2); await verify(p, [0, 4], 2, 2);
      await p.getByRole('checkbox', { name: 'Keep the original residual path' }).uncheck(); await verify(p, [0, 4], 2, 2, false);
      await view(p);
      const geometry = await p.locator('.tm-circuit').evaluate(root => { const b = root.getBoundingClientRect(); return { width: b.width, height: b.height, overflow: Array.from(root.querySelectorAll('button,output,p,.tm-product,.tm-gate,.tm-write>div')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < b.left - 1 || r.right > b.right + 1 || e.scrollWidth > e.clientWidth + 1); }).map(e => e.textContent) }; });
      assert.deepEqual(geometry.overflow, [], `${width}: no clipped labels or results`);
      const smallText = await p.locator('.tm-circuit').evaluate(root => Array.from(root.querySelectorAll('span,b,p,output,button')).filter(e => { const r=e.getBoundingClientRect(); return r.width>0 && r.height>0 && e.textContent?.trim() && parseFloat(getComputedStyle(e).fontSize)<12; }).map(e=>({text:e.textContent,size:getComputedStyle(e).fontSize})));
      assert.deepEqual(smallText, [], `${width}: essential circuit labels remain at least 12px`);
      const smallControls = await p.locator('.tm-circuit button').evaluateAll(es=>es.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.width<44||r.height<44);}).map(e=>e.textContent));
      assert.deepEqual(smallControls, [], `${width}: circuit controls remain at least 44px`);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(await p.evaluate(() => JSON.stringify({ ...localStorage })), storage, 'browsing writes no progress or private settings');
      checks.push(`${width}px: products, positive/negative gates, both outgoing contributions, gains, residual, output, keyboard, fit, reduced motion, privacy`);
    } finally { await context.close(); }
  }
  // Include the extra live-motion control in the smallest full-station viewport.
  const phone = await browser.newContext({ viewport: { width: 320, height: 844 }, reducedMotion: 'no-preference' });
  try {
    await phone.route('**/*', r => r.request().url().startsWith(origin) && r.request().method() === 'GET' && !r.request().url().includes('/api/') ? r.continue() : r.abort());
    const p = await phone.newPage();
    await p.goto(`${base}#/learn/transformer`);
    await openInstrument(p);
    await p.getByRole('combobox', { name: 'Follow the calculation' }).selectOption('3');
    await p.evaluate(() => document.fonts.ready);
    for (const condition of ['negative gate', 'positive gate', 'write back']) {
      if (condition === 'positive gate') { await p.getByRole('button', {name:'Color direction',exact:true}).click(); await p.getByRole('combobox', {name:'Follow the calculation'}).selectOption('3'); }
      if (condition === 'write back') await p.getByRole('button', {name:'2 · Write back',exact:true}).click();
      for (const selector of ['.tf-phone-station', '.tf-transport', '.tf-current', '.tf-chamber']) {
        const bounds = await p.locator(selector).boundingBox();
        assert(bounds && bounds.y >= -1 && bounds.y + bounds.height <= 845, `${condition}: ${selector} fits at 320×844 with motion controls`);
      }
    }
    checks.push('320×844 normal motion: selector, transport, explanation and both circuit parts fit with positive/negative gates');
  } finally { await phone.close(); }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  try {
    await context.route('**/*', r => r.request().url().startsWith(origin) && r.request().method() === 'GET' && !r.request().url().includes('/api/') ? r.continue() : r.abort());
    const p = await context.newPage(); await p.goto(`${base}#/learn/transformer`); await openInstrument(p); await p.locator('.tf-station-rail button').nth(3).click(); await view(p);
    await p.getByRole('button', { name: 'Trace this neuron', exact: true }).click(); await p.waitForTimeout(600);
    assert.equal(await p.locator('.tm-circuit').getAttribute('data-moving'), 'true');
    await p.getByRole('button', { name: 'Pause flow', exact: true }).click(); const paused = await read(p, '.tm-circuit', 'data-progress'); await p.waitForTimeout(350); assert.equal(await read(p, '.tm-circuit', 'data-progress'), paused);
    await p.getByRole('button', { name: 'Resume flow', exact: true }).click(); await p.waitForTimeout(350); assert.ok((await read(p, '.tm-circuit', 'data-progress')) > paused);
    await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(300); assert.equal(await p.locator('.tm-circuit').getAttribute('data-moving'), 'false', 'offscreen pauses');
    await view(p); await p.getByRole('button', { name: 'Resume flow', exact: true }).click(); await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForFunction(() => document.querySelector('.tm-circuit')?.getAttribute('data-moving') === 'false');
    assert.equal(await p.locator('.tm-circuit').getAttribute('data-moving'), 'false'); assert.equal(await read(p, '.tm-circuit', 'data-progress'), 1);
    checks.push('Finite user-started animation: pause/resume, offscreen pause, reduced-motion completion');
  } finally { await context.close(); }
  assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
  await writeFile(`${out}/result.json`, JSON.stringify({ passed: true, base, checks, errors, blocked }, null, 2));
  console.log(checks.join('\n'));
} finally { await browser.close(); }
