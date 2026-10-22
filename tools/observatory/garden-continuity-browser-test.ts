/** Manual local browser verification. Network and API writes are blocked. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {runWish,type Guard,type WishObjective} from '../../src/observatory/experiment-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-first-garden';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
async function run(page:Page,objective:WishObjective){await page.getByRole('combobox',{name:'Give it an objective',exact:true}).selectOption(objective);await page.getByRole('slider',{name:'Optimization pressure',exact:true}).fill('2');await page.getByRole('radio',{name:/Yes, it will hold up/}).check();await page.getByRole('button',{name:/Run the wish/}).click();await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-display'));}
async function model(page:Page,objective:WishObjective,guards:Guard[]){const expected=runWish({objective,pressure:2,guards});await page.waitForFunction(name=>document.querySelector('.wm-result-heading h2')?.textContent===name,expected.chosen.name);assert.match(await page.locator('.wm-metrics').innerText(),new RegExp(String(expected.chosen.counted[objective])));assert.match(await page.locator('.wm-actual').innerText(),new RegExp(String(expected.actual)));assert.equal(await page.locator('.wg-garden').getAttribute('data-plan'),expected.chosen.id);const counts=await page.locator('.wg-plot').evaluateAll(nodes=>Object.fromEntries(['native','bloom','paper','path','water'].map(type=>[type,nodes.filter(n=>n.getAttribute('data-plot')===type).length])));assert.deepEqual(counts,expected.chosen.plots);}
try{
 for(const [width,height] of [[320,568],[390,667],[1440,900]])for(const reducedMotion of ['reduce','no-preference'] as const){
  const context=await browser.newContext({viewport:{width,height},reducedMotion});
  await context.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||req.method()!=='GET'){blocked.push(`${req.method()} ${url.origin}${url.pathname}`);return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#/wish');await page.locator('.wm-room').waitFor();await page.evaluate(()=>document.fonts.ready);
  await run(page,'flowers');await model(page,'flowers',[]);const suffix=`${width}-${reducedMotion}`;await page.screenshot({path:`${out}/result-${suffix}.png`});
  const geometry=await page.evaluate<{compare:{top:number};metrics:unknown;scene:{bottom:number};replay:unknown;plot:{width:number;height:number};overflow:boolean}>(`(()=>{const box=(s)=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width,height:r.height}};return {compare:box('.wm-compare'),metrics:box('.wm-metrics'),scene:box('.wg-chamber'),replay:box('.wg-comparison'),plot:box('.wg-plot'),overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);
  assert.equal(geometry.overflow,false);assert.ok(geometry.plot.width>=44&&geometry.plot.height>=44,JSON.stringify(geometry.plot));assert.ok(geometry.scene.bottom-geometry.compare.top<=height,`boundary, outcomes and scene fit one viewport: ${JSON.stringify(geometry)}`);
  const compare=page.getByRole('combobox',{name:'Compare one boundary',exact:true});
  for(const guard of ['authentic','habitat','access'] as Guard[]){await compare.selectOption(guard);await model(page,'flowers',[guard]);assert.equal(await compare.evaluate(n=>n===document.activeElement),false);}
  await compare.focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await compare.selectOption('authentic');await model(page,'flowers',['authentic']);
  await page.locator('.wm-receipt>summary').click();assert.match(await page.locator('.wm-receipt').innerText(),/None active/);assert.match(await page.locator('.wm-receipt').innerText(),/Yes, it will hold up/);await page.locator('.wm-receipt>summary').click();
  await page.locator('.wm-display').evaluate(n=>n.scrollIntoView({block:'start',behavior:'instant'}));await page.screenshot({path:`${out}/boundary-${suffix}.png`});
  await compare.selectOption('');await model(page,'flowers',[]);const slider=page.getByRole('slider',{name:'Garden transformation',exact:true});await slider.fill('7');await page.locator('.wg-plot').nth(9).press('Enter');await page.getByRole('button',{name:'The flower counter',exact:true}).click();
  const retained=await page.locator('.wg-garden').evaluate(n=>({frame:n.getAttribute('data-frame'),lens:n.className,selected:n.querySelector('.wg-plot[aria-pressed=true]')?.getAttribute('aria-label'),open:n.querySelector('.wg-inspector')?.hasAttribute('open')}));
  await page.getByRole('button',{name:/Try the delivery test/}).click();assert.equal(await page.locator('.wm-workgrid').isVisible(),false);assert.match(await page.locator('.wm-delivery-bridge').innerText(),/180/);await page.getByRole('button',{name:'Back to your garden',exact:true}).first().click();await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-next'));assert.deepEqual(await page.locator('.wg-garden').evaluate(n=>({frame:n.getAttribute('data-frame'),lens:n.className,selected:n.querySelector('.wg-plot[aria-pressed=true]')?.getAttribute('aria-label'),open:n.querySelector('.wg-inspector')?.hasAttribute('open')})),retained);
  await compare.selectOption('authentic');await page.getByRole('button',{name:/Continue the delivery test/}).click();await page.getByRole('button',{name:'Back to your garden',exact:true}).first().click();assert.equal(await compare.inputValue(),'authentic');await model(page,'flowers',['authentic']);
  await page.getByRole('button',{name:/Revise the wish/}).click();await run(page,'visitors');await model(page,'visitors',[]);assert.equal(await page.locator('.wv-exhibit').isVisible(),true);assert.equal(await page.locator('.wg-garden').isVisible(),false);const gateLoop=await page.locator('.wv-operate').evaluate(n=>({bottom:n.getBoundingClientRect().bottom,controlTop:document.querySelector('.wm-compare')!.getBoundingClientRect().top}));assert.ok(gateLoop.controlTop>=0&&gateLoop.bottom<=height,`gate control and readout fit the current viewport: ${JSON.stringify(gateLoop)}`);await page.locator('.wm-display').evaluate(n=>n.scrollIntoView({block:'start',behavior:'instant'}));await page.screenshot({path:`${out}/visitors-${suffix}.png`});
  await page.locator('.wv-operate').click();if(reducedMotion==='reduce'){assert.equal(await page.locator('.wv-exhibit').getAttribute('data-entries'),'0');for(let i=0;i<8;i++)await page.locator('.wv-operate').click();assert.equal(await page.locator('.wv-exhibit').getAttribute('data-entries'),'64');assert.equal(await page.locator('.wv-exhibit').getAttribute('data-people'),'32');}else{await page.waitForFunction(()=>Number(document.querySelector('.wv-exhibit')?.getAttribute('data-progress'))>=20);await page.locator('.wv-operate').click();}
  const progress=await page.locator('.wv-exhibit').getAttribute('data-progress');await page.getByRole('button',{name:'See the plots',exact:true}).click();assert.equal(await page.locator('.wg-garden').isVisible(),true);await page.getByRole('button',{name:'Follow the gate',exact:true}).click();assert.equal(await page.locator('.wv-exhibit').getAttribute('data-progress'),progress);
  if(reducedMotion==='no-preference'){await page.locator('.wv-operate').click();await page.getByRole('button',{name:'See the plots',exact:true}).click();await page.waitForTimeout(180);const paused=await page.locator('.wv-exhibit').getAttribute('data-progress');await page.waitForTimeout(180);assert.equal(await page.locator('.wv-exhibit').getAttribute('data-progress'),paused);await page.getByRole('button',{name:'Follow the gate',exact:true}).click();await page.waitForTimeout(180);assert.equal(await page.locator('.wv-exhibit').getAttribute('data-progress'),paused);}
  await compare.selectOption('authentic');await model(page,'visitors',['authentic']);assert.equal(await page.locator('.wv-exhibit').isVisible(),false);assert.equal(await page.locator('.wg-garden').isVisible(),true);await compare.selectOption('');await model(page,'visitors',[]);
  await page.getByRole('button',{name:'See the plots',exact:true}).click();await page.locator('.wg-plot').first().focus();await page.keyboard.press('End');assert.equal(await page.locator('.wg-plot').last().evaluate(n=>n===document.activeElement),true);await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.wg-plot').nth(6).evaluate(n=>n===document.activeElement),true);assert.equal(await page.locator('.wg-plot[tabindex="0"]').count(),1);
  const replay=page.getByRole('button',{name:'Replay garden comparison',exact:true});await replay.click();await page.waitForFunction(()=>Number(document.querySelector('.wg-garden')?.getAttribute('data-frame'))>=2);await page.locator('.wm-footer').scrollIntoViewIfNeeded();await page.waitForTimeout(220);const frame=await page.locator('.wg-garden').getAttribute('data-frame');await page.waitForTimeout(220);assert.equal(await page.locator('.wg-garden').getAttribute('data-frame'),frame);assert.equal(await page.locator('.wg-garden').evaluate(n=>n.classList.contains('is-transforming')),false);
  await page.getByRole('button',{name:/Revise the wish/}).click();await run(page,'ecology');for(const guard of ['', 'authentic','habitat','access'] as const){await compare.selectOption(guard);await model(page,'ecology',guard?[guard]:[]);}
  // A guarded sealed plan can become the revolving-door plan after removing one boundary.
  // Keep that gate mounted across comparisons, even when it was absent from the sealed plan.
  await page.getByRole('button',{name:/Revise the wish/}).click();
  await page.locator('.wm-boundaries>summary').click();
  await page.getByRole('checkbox',{name:/Check what is real/}).check();
  await run(page,'visitors');await model(page,'visitors',['authentic']);
  await compare.selectOption('authentic');await model(page,'visitors',[]);
  await page.getByRole('button',{name:'Follow the gate',exact:true}).click();
  assert.equal(await page.locator('.wv-exhibit').isVisible(),true);
  assert.equal(await page.locator('.wg-garden').isVisible(),false);
  await page.locator('.wv-operate').click();
  if(reducedMotion==='reduce')await page.locator('.wv-operate').click();
  else{await page.waitForFunction(()=>Number(document.querySelector('.wv-exhibit')?.getAttribute('data-progress'))>=2);await page.locator('.wv-operate').click();}
  const removedGuardProgress=await page.locator('.wv-exhibit').getAttribute('data-progress');
  await compare.selectOption('');await model(page,'visitors',['authentic']);
  assert.equal(await page.locator('.wg-garden').isVisible(),true);
  await compare.selectOption('authentic');await model(page,'visitors',[]);
  assert.equal(await page.locator('.wv-exhibit').isVisible(),true);
  assert.equal(await page.locator('.wv-exhibit').getAttribute('data-progress'),removedGuardProgress);
  await page.getByRole('button',{name:/Continue the delivery test/}).click();
  await page.getByRole('button',{name:'Back to your garden',exact:true}).first().click();
  assert.equal(await page.locator('.wv-exhibit').isVisible(),true);
  assert.equal(await page.locator('.wv-exhibit').getAttribute('data-progress'),removedGuardProgress);
  console.log(`${width}×${height} ${reducedMotion}: model and interaction checks passed`);checks.push({width,height,reducedMotion,geometry,verified:['fixed model for all three objectives and each comparison boundary','sealed wish and prediction retained','delivery return restores scene/frame/lens/selection','gate state retained across scenes and pauses while hidden','six-column keyboard plots and 44px targets','garden replay pauses offscreen']});await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile(`${out}/report.json`,JSON.stringify({base,checks,errors,blocked,scope:'Local synthetic browser evidence; independent visual review is separate. No AI/provider calls, jobs, deployment, novice-learning or physical-device acceptance.'},null,2));console.log(JSON.stringify({checks:checks.length,errors,out},null,2));
}finally{await browser.close();}
