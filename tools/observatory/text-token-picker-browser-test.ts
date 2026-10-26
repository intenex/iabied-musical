import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { createTextTraining, textEncode, trainTextUpdates } from '../../src/observatory/neural/text-loop-model.ts';
import { textTokenPick } from '../../src/observatory/neural/text-token-picker-model.ts';

const base = process.env.OBSERVATORY_BASE_URL ?? 'http://localhost:5188';
const out = process.env.OBSERVATORY_QA_DIR ?? 'out/observatory-qa/forty-eighth-neural';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const records: unknown[] = [], oracleModel = trainTextUpdates(createTextTraining(), 80).model;
const closeProbabilities = (actual: number[], expected: number[]) => { assert.equal(actual.length, expected.length); actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-12)); };
try {
  for (const width of [320, 390, 1440]) for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion });
    const errors: string[] = [], blocked: string[] = [];
    await ctx.route('**/*', route => { const r = route.request(), u = new URL(r.url()); if (u.origin === new URL(base).origin && r.method() === 'GET' && !u.pathname.startsWith('/api/')) return route.continue(); blocked.push(`${r.method()} ${r.url()}`); return route.abort(); });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.goto(`${base}/explore/#/learn/text-loop`); await p.locator('.tl-demo').waitFor(); await p.evaluate(() => document.fonts.ready);
    const storage = await p.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
    await p.getByRole('button', { name: 'Train 80 updates', exact: false }).click();
    await p.getByRole('button', { name: 'Write with what it learned', exact: false }).click();
    const picker = p.locator('.tp-picker');
    const restart = async () => {
      const controls = p.locator('.tl-session-controls');
      if (await controls.getAttribute('open') === null) await controls.locator(':scope>summary').click();
      await controls.getByRole('button', { name: 'Restart with the same weights', exact: false }).click();
    };
    assert.equal(await picker.getAttribute('open'), null);
    assert.equal(await picker.locator('.tp-body').isVisible(), false);
    await picker.locator(':scope>summary').click(); await picker.getByRole('button', { name: 'Draw from the chances', exact: true }).click();
    const read = async () => JSON.parse((await picker.getAttribute('data-pick'))!);
    const before = await read();
    closeProbabilities(before.probabilities, textTokenPick(oracleModel, textEncode('the red'), 'sample', before.draw).probabilities);
    await picker.locator('.tp-intervals>summary').click();
    await picker.getByRole('button', { name: 'Try the interval for key', exact: true }).click();
    let pick = await read(); assert.equal(pick.token, 5); assert.deepEqual(pick.probabilities, before.probabilities);
    await picker.getByRole('button', { name: 'Try the interval for bird', exact: true }).click();
    pick = await read(); assert.equal(pick.token, 6); assert.deepEqual(pick.probabilities, before.probabilities);
    await picker.locator('.tp-intervals>summary').click();
    await picker.scrollIntoViewIfNeeded(); await picker.evaluate(el => el.scrollIntoView({ block: 'start' }));
    await p.screenshot({ path: `${out}/picker-${width}-${reducedMotion}.jpg` });
    const geometry = await picker.evaluate(el => ({
      top: el.getBoundingClientRect().top, resultBottom: el.querySelector('.tp-add')!.getBoundingClientRect().bottom,
      overflow: document.documentElement.scrollWidth > innerWidth,
      controls: [...el.querySelectorAll('button,input,summary')].filter(n => n.getBoundingClientRect().height > 0).map(n => ({ height: n.getBoundingClientRect().height, width: n.getBoundingClientRect().width })),
      fonts: [...el.querySelectorAll('p,span,strong,button,summary,output')].filter(n => n.getBoundingClientRect().height > 0).map(n => parseFloat(getComputedStyle(n).fontSize)),
    }));
    assert.equal(geometry.overflow, false); assert.ok(geometry.controls.every(c => c.height >= 44 && c.width >= 44)); assert.ok(geometry.fonts.every(f => f >= 12));
    assert.ok(geometry.resultBottom <= (width === 1440 ? 1000 : 844), 'draw, selected word and add action fit together');
    const draw = picker.getByRole('slider', { name: 'Move the draw' }); await draw.focus(); await draw.press('ArrowLeft');
    assert.equal(await draw.evaluate(el => el === document.activeElement), true); pick = await read(); assert.deepEqual(pick.probabilities, before.probabilities);
    await picker.getByRole('button', { name: 'Try another seeded draw' }).click(); const seeded = await read(); assert.notEqual(seeded.draw, pick.draw); assert.deepEqual(seeded.probabilities, before.probabilities);
    await picker.locator('.tp-intervals>summary').click(); await picker.getByRole('button', { name: 'Try the interval for bird', exact: true }).click(); await picker.locator('.tp-intervals>summary').click();
    await picker.getByRole('button', { name: 'Add this token', exact: false }).click();
    assert.equal(await p.locator('.tsw-tape>button>span').innerText(), 'bird');
    assert.equal(await p.locator('.tsw-workbench').getAttribute('data-kind'), 'next');
    assert.equal(await p.locator('.tsw-workbench').getAttribute('data-context'), '3,6');
    assert.match(await picker.locator('.tp-receipt').innerText(), /Added “bird” → next input “red bird”/);
    pick = await read(); assert.deepEqual(pick.context, [3, 6]); closeProbabilities(pick.probabilities, textTokenPick(oracleModel, [2, 3, 6], 'sample', pick.draw).probabilities);
    assert.notDeepEqual(pick.probabilities, before.probabilities); assert.match(await p.locator('.tl-sentence-action>p').innerText(), /^1 \/ 24 tokens added\./);
    // Inspect the committed sample, then return without advancing or replacing the next draw.
    const continuation = await picker.getAttribute('data-pick');
    await p.locator('.tsw-tape>button').click();
    assert.equal(await p.locator('.tsw-workbench').getAttribute('data-kind'), 'recorded');
    assert.equal(await p.locator('.tsw-workbench').getAttribute('data-context'), '2,3');
    assert.equal(await p.locator('.tsw-answer>strong').innerText(), 'bird');
    assert.match(await p.locator('.tsw-reading-note').innerText(), /Stored draw:/);
    assert.equal(await picker.getAttribute('data-pick'), continuation, 'historical inspection cannot consume the next draw');
    await p.locator('.tl-sentence-action>.ob-button-primary').click();
    assert.equal(await picker.getAttribute('data-pick'), continuation, 'return resumes the identical uncommitted choice');
    await picker.evaluate(el => el.scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${out}/feedback-${width}-${reducedMotion}.jpg` });
    await restart();
    await p.getByRole('combobox', { name: 'Start a sentence' }).selectOption('the blue'); pick = await read();
    assert.deepEqual(pick.context, [2, 4]); closeProbabilities(pick.probabilities, textTokenPick(oracleModel, textEncode('the blue'), 'sample', pick.draw).probabilities);
    // The end marker owns the interval starting at zero, including its exact left endpoint.
    await draw.evaluate(el => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '0'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    assert.equal((await read()).token, 1); await picker.getByRole('button', { name: 'Add this token', exact: false }).click();
    assert.equal(await p.locator('.tsw-answer>strong').innerText(), 'end'); assert.equal(await p.locator('.tsw-workbench').getAttribute('data-kind'), 'ended'); assert.equal(await picker.count(), 0); assert.equal(await p.getByRole('button', { name: 'Sentence ended', exact: false }).isDisabled(), true);
    assert.equal(await p.locator('.tl-status').evaluate(el => el === document.activeElement), true);
    const terminal = await p.locator('.tsw-calculation').boundingBox(); assert.ok(terminal && terminal.y >= 0 && terminal.y + terminal.height <= 844, 'completion frames the actual final input and token');
    await restart(); await picker.locator(':scope>summary').click(); await picker.getByRole('button', { name: 'Most likely', exact: true }).click();
    pick = await read(); await p.locator('.tl-sentence-action>.ob-button-primary').click(); assert.equal(await p.locator('.tsw-tape>button>span').innerText(), pick.token === 6 ? 'bird' : 'key');
    await p.getByRole('button', { name: 'Learn from examples', exact: false }).click(); assert.equal(await p.locator('.tl-sentence-seal').innerText(), '80 / 800 updates');
    assert.deepEqual(await p.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } })), storage); assert.deepEqual(errors, []); assert.deepEqual(blocked, []);
    records.push({ width, reducedMotion, geometry, exactGeneration: true, branchAndFeedback: true, boundaryAndEnd: true, keyboard: true, frozenTraining: true, storageUnchanged: true }); await ctx.close();
  }
  await writeFile(`${out}/result.json`, JSON.stringify({ passed: true, records }, null, 2)); console.log(JSON.stringify({ passed: true, cases: records.length }));
} finally { await browser.close(); }
