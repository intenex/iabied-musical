/** Local, manual visual and behavior verification. No hosted jobs, paid calls, or API writes. */
import {chromium,type Page} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
import {GARDEN_PLANS,runWish,wellbeing,type Plot} from '../../src/observatory/experiment-model.ts';
function gardenTiles(plan:typeof GARDEN_PLANS[number]):Plot[]{const types:Plot[]=['native','bloom','paper','path','water'];const ordered=types.flatMap(type=>Array.from({length:plan.plots[type]},()=>type));return Array.from({length:24},(_,i)=>ordered[(i*7)%24]);}

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const url=new URL(base);assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
const out=process.env.WISH_COMPARISON_QA_OUT??'out/observatory-qa/fortieth-garden-builder';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const errors:string[]=[],checks:unknown[]=[];
type ComparisonBox={top:number;bottom:number;width:number;height:number};
type ComparisonGeometry={width:number;documentWidth:number;garden:ComparisonBox;gate:ComparisonBox;next:ComparisonBox;plot:ComparisonBox;overflow:string[]};
async function run(page:Page,objective:'flowers'|'visitors'){
 await page.getByRole('combobox',{name:'Give it an objective'}).selectOption(objective);
 await page.getByRole('slider',{name:'Optimization pressure',exact:true}).fill('2');
 await page.getByRole('radio',{name:/No, something gives/}).check();
 await page.getByRole('button',{name:/Run the wish/}).click();
 await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-display'));
}
async function checkPlots(page:Page,expected:Plot[]){
 assert.deepEqual(await page.locator('.wg-plot').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-plot'))),expected);
 for(const type of ['native','bloom','paper','path','water'])assert.equal(Number(await page.locator(`.wg-inventory [data-type=${type}] strong`).innerText()),expected.filter(item=>item===type).length);
}
async function checkGate(page:Page){
 const data=await page.locator('.wv-exhibit').evaluate(node=>({progress:Number(node.getAttribute('data-progress')),entries:Number(node.getAttribute('data-entries')),people:Number(node.getAttribute('data-people')),stamps:Array.from(node.querySelectorAll('.wv-group-row')).map(row=>row.querySelectorAll('.is-stamped').length),positions:Array.from(node.querySelectorAll('.wv-moving-group')).map(marker=>(marker as SVGElement).style.transform)}));
 assert.equal(data.entries,data.stamps.reduce((a,b)=>a+b,0)*8);assert.equal(data.people,data.stamps.filter(n=>n>0).length*8);
 assert.deepEqual(data.stamps,[0,1,2,3].map(i=>Math.min(5,Math.floor(data.progress/16+i/4))));
 return data;
}
try{
 for(const width of process.env.WISH_COMPARISON_FOCUSED?[390]:[320,390,1440])for(const reducedMotion of process.env.WISH_COMPARISON_FOCUSED?['no-preference'] as const:['no-preference','reduce'] as const){
  const context=await browser.newContext({viewport:{width,height:width===1440?1000:700},reducedMotion});
  await context.route('**/*',route=>{const request=route.request(),target=new URL(request.url());return target.origin!==url.origin||target.pathname.startsWith('/api/')||request.method()!=='GET'?route.abort():route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const target=new URL(base);target.hash='/wish';await page.goto(target.href);await page.locator('.wm-room').waitFor();await page.evaluate(()=>document.fonts.ready);
  await run(page,'flowers');
  const suffix=`${width}-${reducedMotion}`,plan=runWish({objective:'flowers',pressure:2,guards:[]}).chosen;
  assert.equal(await page.locator('.wm-result-heading h2').innerText(),plan.name);
  assert.match(await page.locator('.wm-metrics').innerText(),/180/);assert.match(await page.locator('.wm-metrics').innerText(),new RegExp(String(wellbeing(plan))));
  const slider=page.getByRole('slider',{name:'Garden transformation'});await slider.scrollIntoViewIfNeeded();assert.equal(await slider.isVisible(),true);assert.equal(await page.locator('.wg-replay').count(),0);
  for(const frame of [0,7,24]){await slider.fill(String(frame));await checkPlots(page,gardenTiles(plan).map((type,i)=>i<frame?type:gardenTiles(GARDEN_PLANS[0])[i]));}
  await page.locator('.wg-plot').first().focus();await page.keyboard.press('End');assert.equal(await page.locator('.wg-plot').nth(23).evaluate(node=>node===document.activeElement),true);
  await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');const columns=await page.locator('.wg-tray').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length);assert.equal(await page.locator('.wg-plot').nth(columns).evaluate(node=>node===document.activeElement),true);
  assert.equal(await page.locator('.wg-plot[tabindex="0"]').count(),1);await page.keyboard.press('Tab');assert.equal(await page.locator('.wg-play').evaluate(node=>node===document.activeElement),true);
  await page.getByRole('button',{name:'Replay garden comparison',exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector('.wg-garden')?.getAttribute('data-frame'))>=3);await page.getByRole('button',{name:'Pause garden comparison',exact:true}).click();const paused=await page.locator('.wg-garden').getAttribute('data-frame');await page.waitForTimeout(220);assert.equal(await page.locator('.wg-garden').getAttribute('data-frame'),paused);
  if(reducedMotion==='reduce')assert.equal(await page.locator('.wg-specimen').first().evaluate(node=>getComputedStyle(node).animationName),'none');
  await slider.fill('0');await page.locator('.wg-garden').screenshot({path:`${out}/garden-before-${suffix}.png`});await slider.fill('24');await page.locator('.wg-garden').screenshot({path:`${out}/garden-after-${suffix}.png`});
  await page.getByRole('button',{name:/Revise the wish/}).click();await run(page,'visitors');assert.equal(await page.locator('.wm-result-heading h2').innerText(),'The revolving door');
  const gate=page.locator('.wv-exhibit');assert.equal((await checkGate(page)).entries,160);assert.equal((await checkGate(page)).people,32);
  await page.locator('.wm-bench').screenshot({path:`${out}/turnstile-${suffix}.png`});
  await page.locator('.wv-operate').click();
  if(reducedMotion==='reduce'){
   assert.equal((await checkGate(page)).entries,0);
   for(let crossing=1;crossing<=20;crossing++){
    await page.locator('.wv-operate').click();const sample=await checkGate(page);assert.equal(sample.entries,crossing*8);assert.equal(sample.people,Math.min(4,crossing)*8);
    if(crossing===8)await gate.screenshot({path:`${out}/gate-eight-crossings-${suffix}.png`});
   }
  }else{
   await page.waitForFunction(()=>Number(document.querySelector('.wv-exhibit')?.getAttribute('data-progress'))>=16);await page.locator('.wv-operate').click();const first=await checkGate(page);assert.equal(first.people,32);await gate.screenshot({path:`${out}/gate-paused-${suffix}.png`});await page.waitForTimeout(220);assert.deepEqual(await checkGate(page),first);
   await page.locator('.wv-operate').click();await page.waitForFunction(()=>Number(document.querySelector('.wv-exhibit')?.getAttribute('data-progress'))>=34);await page.locator('.wv-operate').click();const second=await checkGate(page);assert.ok(second.entries>first.entries);assert.equal(second.people,32);assert.notDeepEqual(first.positions,second.positions);await gate.screenshot({path:`${out}/gate-repeat-${suffix}.png`});
   await page.locator('.wv-operate').click();await page.waitForFunction(value=>Number(document.querySelector('.wv-exhibit')?.getAttribute('data-progress'))>value,second.progress);
   await page.locator('.wm-next').scrollIntoViewIfNeeded();await page.waitForFunction(()=>!document.querySelector('.wv-exhibit')?.classList.contains('is-counting'));const offscreen=await checkGate(page);await page.waitForTimeout(220);assert.deepEqual(await checkGate(page),offscreen);
   await page.locator('.wv-track').scrollIntoViewIfNeeded();await page.waitForTimeout(220);assert.deepEqual(await checkGate(page),offscreen,'returning to the mechanism does not resume it');
   await page.locator('.wv-operate').click();await page.waitForFunction(value=>Number(document.querySelector('.wv-exhibit')?.getAttribute('data-progress'))>value,offscreen.progress);
   // This listener check is synthetic; the offscreen check above operates actual scroll geometry.
   await page.evaluate(`Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;`);
   await page.waitForFunction(()=>!document.querySelector('.wv-exhibit')?.classList.contains('is-counting'));const hidden=await checkGate(page);await page.waitForTimeout(220);assert.deepEqual(await checkGate(page),hidden,'a hidden-document signal pauses and preserves progress');
  }
  await page.getByRole('button',{name:'The entry counter',exact:true}).click();await page.getByRole('slider',{name:'Garden transformation'}).fill('7');await page.locator('.wg-plot').nth(9).focus();await page.keyboard.press('Enter');
  const retainedGate=await checkGate(page);await page.getByRole('button',{name:/Try the delivery test/}).click();await page.locator('.wm-delivery').waitFor({state:'visible'});assert.equal(await page.locator('.wm-delivery').isVisible(),true);assert.match(await page.locator('.wm-delivery-bridge').innerText(),/160/);await page.getByRole('button',{name:'Back to your garden',exact:true}).first().click();await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-next'));assert.equal(await page.locator('.wg-garden').getAttribute('data-frame'),'7');assert.equal(await page.getByRole('button',{name:'The entry counter',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.wg-plot').nth(9).getAttribute('aria-pressed'),'true');assert.deepEqual(await checkGate(page),retainedGate);
  await page.getByRole('slider',{name:'Garden transformation'}).fill('24');await page.locator('.wg-inspector>summary').click();
  await page.locator('.wm-display').focus();let tabs=0;for(;tabs<20;tabs++){await page.keyboard.press('Tab');if(await page.locator('.wm-next').evaluate(node=>node===document.activeElement))break;}assert.ok(tabs<12,`delivery reachable in ${tabs+1} Tabs`);
  const geometry=await page.evaluate<ComparisonGeometry>(`(()=>{const box=(s)=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top+scrollY,bottom:r.bottom+scrollY,width:r.width,height:r.height}};return {width:innerWidth,documentWidth:document.documentElement.scrollWidth,garden:box('.wg-chamber'),gate:box('.wv-exhibit'),next:box('.wm-next'),plot:box('.wg-plot'),overflow:[...document.querySelectorAll('.wm-room button,.wm-room input,.wm-room select,.wm-room summary,.wv-exhibit,.wg-comparison')].filter(node=>{const r=node.getBoundingClientRect();return r.width>0&&(r.left<0||r.right>innerWidth+1)}).map(node=>node.className)}})()`);
  assert.ok(geometry.documentWidth<=width+1);assert.ok(geometry.plot.width>=44&&geometry.plot.height>=44);assert.ok(geometry.next.top>geometry.gate.bottom);assert.equal(geometry.overflow.length,0,JSON.stringify(geometry.overflow));
  checks.push({width,reducedMotion,tabsToDelivery:tabs+1,geometry,gate:await checkGate(page)});await context.close();console.log(`${width}px ${reducedMotion}: passed`);
 }
 assert.deepEqual(errors,[]);await writeFile(`${out}/${process.env.WISH_COMPARISON_FOCUSED?'visibility-report':'report'}.json`,JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,errors,out},null,2));
}finally{await browser.close();}
