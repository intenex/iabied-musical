/** Local source/built regression. No provider, persistent writes, dependencies, or hosted job. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { createTextTraining, trainTextUpdates } from '../../src/observatory/neural/text-loop-model.ts';
import { compareTextWindows } from '../../src/observatory/neural/text-context-window-model.ts';
const output = new URL('../../out/observatory-qa/fifty-fifth-neural/', import.meta.url).pathname;
await mkdir(output,{recursive:true});
const base = process.env.TEXT_CONTEXT_QA_URL ?? 'http://127.0.0.1:5188/explore/#/learn/text-loop';
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[] = [], errors:string[] = [], requests:string[] = [];
try {
  for (const width of [320,390,1440]) for (const mode of ['normal','reduced','forced'] as const) {
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:mode==='reduced'?'reduce':'no-preference',forcedColors:mode==='forced'?'active':'none'});
    await context.route('**/*',route=>{const request=route.request();if(!request.url().startsWith(new URL(base).origin)||request.url().includes('/api/')||request.method()!=='GET'){requests.push(request.url());return route.abort();}return route.continue();});
    await context.addInitScript(()=>{(window as any).tcwWrites=[];const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){(window as any).tcwWrites.push(k);return original.call(this,k,v);};});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base);await page.locator('.tl-demo').waitFor();
    await page.getByRole('button',{name:'Train 80 updates',exact:false}).click();
    const updates=await page.locator('.tl-live-prediction').innerText();
    await page.locator('.tcw-fold>summary').click();
    await page.locator('.tcw-scene').waitFor();
    assert.equal(await page.locator('.tcw-scene').getAttribute('data-updates'),'80');
    const initial=await page.locator('.tcw-result-row').evaluateAll(rows=>rows.map(r=>[r.getAttribute('data-a'),r.getAttribute('data-b')]));
    const older=page.getByRole('button',{name:'Older: red → blue',exact:true});
    await older.focus();await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('button',{name:'Older: blue → red',exact:true}).getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.locator('.tcw-result-row').evaluateAll(rows=>rows.map(r=>[r.getAttribute('data-a'),r.getAttribute('data-b')])),initial);
    await page.getByRole('button',{name:'In view: visits → opens',exact:true}).click();
    assert.equal(await page.locator('.tcw-scene').getAttribute('data-same-input'),'false');
    const expected=compareTextWindows(trainTextUpdates(createTextTraining(),80).model,true,true);
    const actual=await page.locator('.tcw-result-row').evaluateAll(rows=>rows.map(r=>({id:Number(r.getAttribute('data-token')),a:Number(r.getAttribute('data-a')),b:Number(r.getAttribute('data-b'))})));
    actual.forEach((row,i)=>{assert.equal(row.id,expected.rows[i].id);assert.ok(Math.abs(row.a-expected.rows[i].a)<1e-12&&Math.abs(row.b-expected.rows[i].b)<1e-12);});
    assert.equal(await page.locator('.tl-live-prediction').innerText(),updates);
    const boxes=await page.locator('.tcw-controls,.tcw-tapes,.tcw-results,.tcw-verdict').evaluateAll(nodes=>nodes.map(n=>({top:n.getBoundingClientRect().top,bottom:n.getBoundingClientRect().bottom})));
    assert.ok(boxes.every(b=>b.top>=0&&b.bottom<=844),`control/input/result/verdict fit ${width}/${mode}: ${JSON.stringify(boxes)}`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const fonts=await page.locator('.tcw-scene span,.tcw-scene small,.tcw-scene output,.tcw-scene button').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().height>0).map(n=>Number.parseFloat(getComputedStyle(n).fontSize)));
    assert.ok(Math.min(...fonts)>=12,`12px floor ${Math.min(...fonts)}`);
    await page.screenshot({path:`${output}/${width}-${mode}.png`});
    await page.getByRole('button',{name:'Watch input',exact:true}).click();
    if(mode==='reduced')assert.equal(await page.locator('.tcw-scene').getAttribute('data-progress'),'1');
    else {
      await page.waitForFunction(()=>Number(document.querySelector('.tcw-scene')?.getAttribute('data-progress'))>.36);
      await page.getByRole('button',{name:'Pause read',exact:true}).click();
      const paused=await page.locator('.tcw-scene').getAttribute('data-progress');
      assert.ok(Number(paused)>0&&Number(paused)<1);
      const geometry=await page.locator('.tcw-wires b').evaluateAll(nodes=>nodes.map(n=>(n as HTMLElement).style.transform));
      await page.waitForTimeout(180);
      assert.equal(await page.locator('.tcw-scene').getAttribute('data-progress'),paused);
      assert.deepEqual(await page.locator('.tcw-wires b').evaluateAll(nodes=>nodes.map(n=>(n as HTMLElement).style.transform)),geometry);
      await page.getByRole('button',{name:'Continue read',exact:true}).click();
      await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(100);
      const offscreen=await page.locator('.tcw-scene').getAttribute('data-progress');await page.waitForTimeout(180);
      assert.equal(await page.locator('.tcw-scene').getAttribute('data-progress'),offscreen,'actual offscreen stops trace');
    }
    await page.getByRole('button',{name:'Step read',exact:true}).click();
    await page.locator('.tcw-exact>summary').click();
    assert.equal(await page.locator('.tcw-exact tbody tr').count(),12);
    assert.equal(await page.locator('.tcw-exact a[href="https://www.jmlr.org/papers/v3/bengio03a.html"]').count(),1);
    assert.deepEqual(await page.evaluate(()=>(window as any).tcwWrites),[]);
    checks.push({width,mode,boxes,minimumFont:Math.min(...fonts),rows:actual});
    await context.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  await writeFile(`${output}/result.json`,JSON.stringify({base,checks,errors,requests},null,2));
  console.log(JSON.stringify({contexts:checks.length,errors,requests,output}));
} finally { await browser.close(); }
