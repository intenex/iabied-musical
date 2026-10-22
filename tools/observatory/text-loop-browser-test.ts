/** Manual, local Text Loop QA. Uses an isolated browser, existing preview and no provider. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { createTextTraining, textForward, trainTextUpdates } from '../../src/observatory/neural/text-loop-model.ts';

const output = process.env.TEXT_LOOP_QA_OUTPUT ?? new URL('../../out/observatory-qa/text-loop/', import.meta.url).pathname;
await mkdir(output, { recursive: true });
const harness = process.env.TEXT_LOOP_QA_HARNESS === '1';
const base = process.env.TEXT_LOOP_QA_URL ?? (harness ? 'http://127.0.0.1:5188/out/observatory-qa/text-loop/harness.html' : 'http://127.0.0.1:5188/explore/#/learn/text-loop');
if (harness) {
  await writeFile(`${output}/harness.html`, '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local Text Loop QA</title></head><body><div id="text-loop-harness"></div><script type="module" src="./harness.tsx"></script></body></html>');
  await writeFile(`${output}/harness.tsx`, "import React from 'react'; import {createRoot} from 'react-dom/client'; import {TextLoopDemo} from '/src/observatory/neural/TextLoopDemo.tsx'; import '/src/observatory/observatory.css'; createRoot(document.getElementById('text-loop-harness')!).render(<main className='ob-main ob-room'><TextLoopDemo/></main>);");
}
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: [NO_APP_COPY] });
const context = await browser.newContext({ reducedMotion: 'reduce' });
const apiRequests: string[] = [];
await context.route('**/api/**', route => { apiRequests.push(route.request().url()); return route.abort('blockedbyclient'); });
await context.addInitScript(() => {
  const qaWindow = window as typeof window & { textQaWrites: string[] };
  qaWindow.textQaWrites = [];
  const original = Storage.prototype.setItem;
  Storage.prototype.setItem = function(key, value) { qaWindow.textQaWrites.push(key); return original.call(this, key, value); };
});
const page = await context.newPage();
const errors: string[] = [], checks: string[] = [];
const folds: {width:number;actionBottom:number;visualBottom:number}[] = [];
page.on('pageerror', error => errors.push(error.message));
const updateCount = async () => Number((await page.locator('.tl-live-prediction>span').innerText()).split(' / ')[0]);
const rowValues = async (id: number) => {
  const row = page.locator(`.tl-comparison-row[data-token-id="${id}"]`);
  return {before:Number(await row.getAttribute('data-before')), after:Number(await row.getAttribute('data-after'))};
};
async function fits(width: number) {
  const size = await page.evaluate(() => ({ body: document.body.scrollWidth, document: document.documentElement.scrollWidth }));
  assert.ok(size.body <= width + 1 && size.document <= width + 1, `${width}px document fits: ${JSON.stringify(size)}`);
}

try {
  for (const width of (process.env.TEXT_LOOP_QA_WIDTHS?.split(',').map(Number) ?? [1440, 768, 390, 320])) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(base);
    await page.reload();
    await page.locator('.tl-demo').waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await fits(width);
    assert.equal(await updateCount(), 0);
    const action = await page.getByRole('button', {name:'Train 80 updates',exact:false}).boundingBox();
    const visual = await page.locator('.tl-comparison').boundingBox();
    assert.ok(action && action.height >= 44);
    assert.ok(visual && action && visual.y + visual.height - action.y <= 330, 'the action and complete probability comparison stay together');
    if(width<=540) assert.ok(visual!.y+visual!.height<=844, `${width}px first visit includes the complete comparison below the training action`);
    folds.push({width,actionBottom:action!.y + action!.height,visualBottom:visual!.y + visual!.height});
    await page.screenshot({path:`${output}/firstfold-${width}.png`});
    assert.equal((await page.locator('.tl-example-strip').innerText()).replace(/\s+/g,' ').includes('key × 3 bird × 1'),true);
    const initial = textForward(createTextTraining().model,[2,3]);
    const initialRow = await rowValues(5);
    assert.ok(Math.abs(initialRow.before-initial.probabilities[5])<1e-12 && Math.abs(initialRow.after-initial.probabilities[5])<1e-12);
    await page.getByRole('button',{name:'Train 80 updates',exact:false}).click();
    assert.equal(await updateCount(),80);
    const expected = textForward(trainTextUpdates(createTextTraining(),80).model,[2,3]);
    const learnedRow = await rowValues(5);
    assert.ok(Math.abs(learnedRow.before-initial.probabilities[5])<1e-12 && Math.abs(learnedRow.after-expected.probabilities[5])<1e-12);
    assert.ok(expected.probabilities[5] > initial.probabilities[5] * 4, 'real learning moves key probability');
    const masses = await page.locator('.tl-comparison-row').evaluateAll(rows => ({before:rows.reduce((sum,row)=>sum+Number(row.getAttribute('data-before')),0),after:rows.reduce((sum,row)=>sum+Number(row.getAttribute('data-after')),0)}));
    assert.ok(Math.abs(masses.before-1)<1e-12 && Math.abs(masses.after-1)<1e-12, 'remaining candidates retain all probability mass');
    if(width===390 || width===1440) await page.locator('.tl-learning-window').screenshot({path:`${output}/learned-${width}.png`});
    await page.getByRole('button',{name:'Keep training',exact:true}).click();
    await page.waitForFunction(() => Number(document.querySelector('.tl-live-prediction>span')!.textContent!.split(' / ')[0])>=300);
    await page.getByRole('button',{name:'Pause training',exact:true}).click();
    const paused = await updateCount();
    await page.waitForTimeout(180);
    assert.equal(await updateCount(),paused,'pause stops training');
    await page.getByRole('combobox',{name:'What follows'}).selectOption('the blue');
    await page.waitForFunction(() => document.querySelector('.tl-example-strip>div')?.getAttribute('aria-label') === 'Training continuations after the blue');
    assert.equal((await page.locator('.tl-example-strip').innerText()).replace(/\s+/g,' ').includes('bird × 3 key × 1'),true);
    await page.locator('.tl-calculation>summary').click();
    assert.equal(await page.locator('.tl-output-stage>.tl-probabilities>button').count(),5);
    assert.equal(await page.locator('.tl-candidate-reader>div>p strong').innerText(),'3 / 4');
    await page.getByRole('button',{name:/Inspect context token 1:/}).click();
    await page.getByRole('button',{name:/Inspect hidden unit 8,/}).click();
    assert.ok((await page.locator('.tl-contribution>span').innerText()).includes('the → unit h8'));
    const frozenVector = await page.locator('.tl-embedding').innerText();
    const frozenScores = await page.locator('.tl-measurements').innerText();
    await page.getByRole('button',{name:'Write with what it learned',exact:false}).click();
    assert.equal(await page.locator('.tl-learning-window>.tl-mode-label').textContent(),`Weights frozen after ${paused} updates`);
    const beforeGeneration = await page.locator('.tl-comparison-row').first().getAttribute('data-after');
    await page.getByRole('button',{name:'Add next token',exact:false}).click();
    assert.equal(await page.locator('.tl-generated-chips>.is-generated').count(),1);
    assert.equal(await page.locator('.tl-generated-chips>.in-context').count(),2);
    assert.equal(await page.locator('.tl-feedback-picked strong').innerText(),'bird');
    assert.equal((await page.locator('.tl-feedback-to>div').innerText()).replace(/\s+/g,' '),'blue bird');
    assert.equal((await page.locator('.tl-context-tokens button').first().innerText()).startsWith('blue'),true);
    assert.notEqual(await page.locator('.tl-comparison-row').first().getAttribute('data-after'),beforeGeneration,'new context changes actual prediction');
    const previousBird = page.locator('.tl-comparison-row[data-token-id="6"]');
    assert.ok(Number(await previousBird.getAttribute('data-before'))>Number(await previousBird.getAttribute('data-after')),'old and new probabilities show feedback effect');
    if(width===390 || width===1440) await page.locator('.tl-learning-window').screenshot({path:`${output}/feedback-${width}.png`});
    for(let step=0;step<12 && await page.getByRole('button',{name:'Add next token',exact:false}).count();step++) await page.getByRole('button',{name:'Add next token',exact:false}).click();
    assert.equal(await page.getByRole('button',{name:'Sentence ended',exact:false}).isDisabled(),true);
    assert.equal(await page.locator('.tl-feedback-picked strong').innerText(),'end');
    await page.getByRole('button',{name:'Learn from examples',exact:false}).click();
    await page.getByRole('combobox',{name:'What follows'}).selectOption('the blue');
    await page.getByRole('button',{name:/Inspect context token 1:/}).click();
    assert.equal(await updateCount(),paused);
    assert.equal(await page.locator('.tl-embedding').innerText(),frozenVector,'generation leaves stored weights unchanged');
    assert.equal(await page.locator('.tl-measurements').innerText(),frozenScores);
    await page.locator('.tl-details>summary').filter({hasText:'Open the mechanism'}).click();
    assert.equal(await page.locator('.tl-corpus li').count(),6);
    assert.equal(await page.locator('.tl-heldout li').count(),2);
    await page.locator('.tl-sources>summary').click();
    assert.equal(await page.locator('.tl-sources a[href^="https://"]').count(),3);
    await page.locator('.tl-mechanism select').selectOption('0');
    assert.equal(await page.locator('.tl-context-tokens button').filter({hasText:'start'}).count(),2);
    await page.getByRole('button',{name:'Write with what it learned',exact:false}).click();
    assert.equal(await page.locator('.tl-generated-chips>span').count(),0);
    await page.getByRole('button',{name:'Add next token',exact:false}).click();
    assert.equal(await page.locator('.tl-generated-chips>.is-generated').count(),1);
    await page.getByRole('button',{name:'Learn from examples',exact:false}).click();
    await page.getByRole('button',{name:'Reset weights',exact:false}).click();
    assert.equal(await updateCount(),0);
    await page.getByRole('button',{name:'Keep training',exact:true}).click();
    await page.waitForFunction(() => Number(document.querySelector('.tl-live-prediction>span')!.textContent!.split(' / ')[0])>=4);
    await page.locator('.tl-local-note').scrollIntoViewIfNeeded();
    await page.waitForTimeout(180);
    const offscreenCount=await updateCount();
    await page.waitForTimeout(180);
    assert.equal(await updateCount(),offscreenCount,'scrolling away pauses real training');
    assert.equal(await page.getByRole('button',{name:'Keep training',exact:true}).count(),1);
    await fits(width);
    assert.deepEqual(await page.evaluate(() => (window as typeof window & {textQaWrites:string[]}).textQaWrites),[],'browsing and training write no local progress');
    checks.push(`${width}px: adjacent example/action/real before-after probabilities; exact 80-update numerical agreement; full probability mass; pause/offscreen pause; native prompt selection; frozen output-to-input feedback; terminal/start handling; optional exact instrument; sources; no overflow/storage/API writes`);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(apiRequests,[]);
  await writeFile(`${output}/result.json`,JSON.stringify({checks,folds,errors,apiRequests,base,harness},null,2));
  console.log(JSON.stringify({checks,folds,errors,apiRequests,output,base,harness},null,2));
} finally { await context.close(); await browser.close(); }
