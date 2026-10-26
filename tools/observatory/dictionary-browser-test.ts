/** Isolated real-browser interaction checks. Every API route is intercepted before page load. */
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';

const target=process.env.OBSERVATORY_DICTIONARY_URL??`${process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/'}#/learn/dictionary`;
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/dictionary';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
const apiRequests:{url:string;method:string}[]=[];
await context.route('**/api/**',route=>{apiRequests.push({url:route.request().url(),method:route.request().method()});return route.fulfill({status:200,contentType:'application/json',body:'{"enabled":false}'});});
const page=await context.newPage(),errors:string[]=[],checks:string[]=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.goto(target);const lab=page.locator('.dl-lab');await lab.waitFor();
  const read=async()=>({updates:Number(await lab.getAttribute('data-updates')),mse:Number(await lab.getAttribute('data-mse')),active:Number(await lab.getAttribute('data-active'))});
  const baseline=await read();assert.equal(baseline.updates,0);
  const cloudBefore=await lab.locator('.dl-cloud').innerHTML();
  await lab.getByRole('button',{name:'100 updates',exact:true}).click();let state=await read();assert.equal(state.updates,100);assert.ok(state.mse<baseline.mse);assert.notEqual(await lab.locator('.dl-cloud').innerHTML(),cloudBefore);
  checks.push('100 actual gradient updates change measured held-out reconstruction and the live decoder plot');
  const first100=state.mse;await lab.getByRole('button',{name:'One update',exact:true}).click();assert.equal((await read()).updates,101);
  await lab.getByRole('button',{name:'Reset',exact:true}).click();assert.equal((await read()).mse,baseline.mse);
  await lab.getByRole('button',{name:'100 updates',exact:true}).click();assert.equal((await read()).mse,first100);checks.push('Single update, reset, and repeated seed are exact and deterministic');
  await lab.getByRole('button',{name:'Train dictionary',exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector('.dl-lab')?.getAttribute('data-updates'))>=140);
  await lab.getByRole('button',{name:'Pause training',exact:true}).click();const stopped=(await read()).updates;await page.waitForTimeout(250);assert.equal((await read()).updates,stopped);checks.push('Play performs real bounded work; pause stops subsequent updates');
  await lab.getByRole('button',{name:'Reset',exact:true}).click();for(let i=0;i<12;i++)await lab.getByRole('button',{name:'100 updates',exact:true}).click();
  const trained=await read();assert.equal(trained.updates,1200);assert.ok(trained.mse<baseline.mse*.5);
  await lab.locator('.dl-deep-inspection>summary').click();
  await lab.getByRole('button',{name:'Inspect latent 2',exact:true}).click();assert.equal(await lab.getByRole('button',{name:'Inspect latent 2',exact:true}).getAttribute('aria-pressed'),'true');assert.match(await lab.locator('.dl-latent-detail').innerText(),/Latent 2/);
  await lab.getByRole('slider',{name:'Dictionary input example',exact:true}).press('End');assert.match(await lab.locator('.dl-example-control').innerText(),/96 \/ 96/);
  await lab.getByRole('combobox',{name:'Dictionary projection',exact:true}).selectOption('xz');assert.match(await lab.locator('.dl-plot-controls').innerText(),/y not shown/);
  checks.push('Latent inspection, input example, and the explicitly labeled projection update computed evidence');
  await lab.locator('.dl-evidence summary').click();await lab.locator('.dl-similarity').waitFor();assert.equal(await lab.getByRole('cell').count(),36);
  assert.match(await lab.locator('.dl-selected-match').innerText(),/Similarity/);await lab.locator('.dl-internals summary').click();await lab.locator('.dl-history').waitFor();
  await lab.getByRole('button',{name:'The hidden signals were recovered.',exact:true}).click();assert.match(await lab.locator('.dl-answer').innerText(),/needs another test/);
  await lab.getByRole('button',{name:'The inputs are reconstructed more closely.',exact:true}).click();assert.match(await lab.locator('.dl-answer').innerText(),/Exactly/);checks.push('Generator reveal uses a real 3D similarity table; the exercise rejects reconstruction as proof of recovery');
  await lab.screenshot({path:`${out}/trained-desktop.png`});
  await lab.getByRole('slider',{name:'Sparsity pressure lambda',exact:true}).press('End');assert.equal((await read()).updates,0);assert.match(await lab.locator('.dl-previous').innerText(),/1?200 updates/);
  for(let i=0;i<12;i++)await lab.getByRole('button',{name:'100 updates',exact:true}).click();const penalized=await read();assert.ok(penalized.active<trained.active);
  checks.push('A higher sparsity penalty resets training and changes actual held-out activation sparsity');
  await lab.getByRole('slider',{name:'Generator co-occurrence',exact:true}).press('End');assert.equal((await read()).updates,0);
  await lab.getByRole('slider',{name:'Dictionary input example',exact:true}).press('Home');await lab.getByRole('slider',{name:'Dictionary input example',exact:true}).press('ArrowRight');await lab.getByRole('slider',{name:'Dictionary input example',exact:true}).press('ArrowRight');
  const strengths=await lab.locator('.dl-generator-input meter').evaluateAll(m=>m.map(x=>(x as HTMLMeterElement).value));assert.equal(strengths[0],strengths[1]);
  const seed21=(await read()).mse;await lab.getByRole('button',{name:'Try another seed',exact:true}).click();assert.equal((await read()).updates,0);assert.notEqual((await read()).mse,seed21);await lab.getByRole('button',{name:'Restore seed 21',exact:true}).click();assert.equal((await read()).mse,seed21);
  checks.push('Co-occurrence controls the declared generator; seed changes initialization and can be restored');
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:900});await lab.scrollIntoViewIfNeeded();
    const dimensions=await page.evaluate(()=>({body:document.body.scrollWidth,doc:document.documentElement.scrollWidth,width:innerWidth}));assert.ok(dimensions.body<=width+1&&dimensions.doc<=width+1,`${width}px overflow ${JSON.stringify(dimensions)}`);
    await lab.locator('.dl-cloud-panel').scrollIntoViewIfNeeded();
    const positions=await lab.evaluate(el=>{const range=el.querySelector('[aria-label="Sparsity pressure lambda"]')!.getBoundingClientRect(),plot=el.querySelector('.dl-cloud')!.getBoundingClientRect();return {rangeTop:range.top,rangeBottom:range.bottom,plotTop:plot.top,plotBottom:plot.bottom,viewport:innerHeight};});
    assert.ok(positions.rangeTop>=0&&positions.rangeBottom<=positions.viewport&&positions.plotBottom>0&&positions.plotTop<positions.viewport,`${width}px pressure control and cloud must share a viewport: ${JSON.stringify(positions)}`);
    const latent=lab.getByRole('button',{name:'Inspect latent 3',exact:true});await latent.focus();await page.keyboard.press('Enter');assert.equal(await latent.getAttribute('aria-pressed'),'true');
    await page.screenshot({path:`${out}/dictionary-${width}.png`,fullPage:true});checks.push(`No document overflow and keyboard inspection at ${width}px; pressure and cloud share a viewport`);
  }
  for(const [width,height] of [[320,900],[390,844]]){
    await page.setViewportSize({width,height});await page.goto(target);await page.reload();await lab.waitFor();
    await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>window.scrollTo(0,0));
    assert.equal((await read()).mse,baseline.mse,'A fresh document starts with the default seeded model and data');
    const start=await lab.getByRole('button',{name:'Show full rebuild',exact:true}).boundingBox();
    assert.ok(start&&start.y>=0&&start.y+start.height<=height,`Starting action must be completely visible in the first ${width}×${height} viewport`);
    await page.screenshot({path:`${out}/first-view-${width}.png`});checks.push(`Fresh starting action is above the fold at ${width}×${height}`);
  }
  assert.deepEqual(errors,[]);assert.equal(apiRequests.filter(r=>r.method==='POST').length,0);
  await writeFile(`${out}/report.json`,JSON.stringify({target,checks,errors,apiRequests,baseline,trained,penalized},null,2));
  console.log(JSON.stringify({checks:checks.length,errors,apiRequests,baseline,trained,penalized,output:out},null,2));
}finally{await browser.close();}
