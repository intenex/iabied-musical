/** Manual local QA with isolated storage, external/API traffic blocked, and no application copy. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {LEARNING_DRILLS,LEARNING_KEY} from '../../src/observatory/learning-model.ts';
import {PRACTICE_VISUALS,type PracticeVisualId} from '../../src/observatory/practice-visual-model.ts';
const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const out=process.env.PRACTICE_VISUAL_QA_OUT??'out/observatory-qa/twentythird-practice-builder';
const widths=process.env.PRACTICE_VISUAL_QA_WIDTHS?.split(',').map(Number)??[1440,768,390,320];
assert(widths.every(width=>[1440,768,390,320].includes(width)));
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY,'--force-color-profile=srgb']});
const errors:string[]=[],blocked:string[]=[],receipts:unknown[]=[];
await mkdir(out,{recursive:true});
let active:Page|undefined;
const log=(p:Page)=>p.evaluate(key=>localStorage.getItem(key),LEARNING_KEY);
async function ready(p:Page){await p.locator('.ob-loading').waitFor({state:'hidden'});await p.locator('.ob-learning-current .ob-checkpoint').waitFor();assert.equal(await p.locator('main .ob-error').count(),0);}
try{
 async function checkWidth(width:number){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce',deviceScaleFactor:1});
  await context.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==new URL(base).origin||/^\/api(?:\/|$)/.test(url.pathname)||request.method()!=='GET'){blocked.push(`${request.method()} ${url.origin}${url.pathname}`);await route.abort();}else await route.continue();});
  const page=await context.newPage();active=page;page.on('pageerror',error=>errors.push(error.message));
  for(const drill of LEARNING_DRILLS){
   const spec=PRACTICE_VISUALS[drill.id as PracticeVisualId];
   await page.goto(`${base}#/progress/${drill.id}`);await ready(page);
   assert.equal(await page.locator('.pv-explanation').count(),0,`${drill.id}: no explanation before prediction`);
   const before=await log(page),wrong=drill.choices.find(c=>c.id!==drill.correctId)!;
   await page.getByRole('radio',{name:wrong.text,exact:true}).check();
   assert.equal(await page.locator('.pv-explanation').count(),0,'Selecting alone must not reveal explanation');
   await page.getByRole('button',{name:/Check my prediction/}).click();
   const recorded=await log(page);assert.notEqual(recorded,before);
   const widget=page.locator(`[data-practice-visual="${drill.id}"]`);await widget.waitFor();
   assert.equal(await widget.getAttribute('data-state'),'0');
   assert.equal(await widget.locator('.pv-depth').getAttribute('open'),null,'Depth starts optional');
   const initialDrawing=await widget.locator('svg').evaluateAll(elements=>elements.map(el=>el.outerHTML).join('')),initial=await widget.locator('.pv-stage').innerText(),initialReadings=await widget.locator('.pv-readings,.pv-feature-values').innerText();
   const layouts=[];
   for(const changed of [false,true]){
    if(changed){const action=widget.getByRole('button',{name:spec.action[0],exact:false});await action.focus();await action.press('Enter');}
    assert.equal(await widget.getAttribute('data-state'),changed?'1':'0');
    assert.equal(await log(page),recorded,'Visual manipulation must never write learning evidence');
    const layout=await widget.evaluate(element=>{
     const nodes=Array.from(element.querySelectorAll<HTMLElement>('p,h4,button,summary,.pv-readings span,.pv-readings strong,.pv-legend>span'));
     return {documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,width:innerWidth,clipped:nodes.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.textContent),small:nodes.filter(el=>parseFloat(getComputedStyle(el).fontSize)<12).map(el=>el.textContent),controls:Array.from(element.querySelectorAll('button,summary')).map(el=>el.getBoundingClientRect().height),animations:element.getAnimations({subtree:true}).filter(a=>a.playState==='running').length};
    });
    assert(layout.documentWidth<=width+1&&layout.bodyWidth<=width+1,`${drill.id} ${width}: no page overflow`);
    assert.deepEqual(layout.clipped,[],`${drill.id} ${width}: no clipped essential text`);assert.deepEqual(layout.small,[],`${drill.id}: 12px minimum essential text`);assert(layout.controls.every(height=>height>=44),'44px controls');assert.equal(layout.animations,0,'No autonomous or reduced-motion animation');
    layouts.push(layout);
    if(width===320||width===1440)await widget.screenshot({path:`${out}/${width}-${drill.id}-${changed?'after':'before'}.jpg`,type:'jpeg',quality:70});
   }
   const changedReadings=await widget.locator('.pv-readings,.pv-feature-values').innerText();assert.notEqual(await widget.locator('svg').evaluateAll(elements=>elements.map(el=>el.outerHTML).join('')),initialDrawing,`${drill.id}: action changes scene objects, not just text`);if(drill.id!=='drill-denominator')assert.notEqual(changedReadings,initialReadings,`${drill.id}: action changes an observable quantity`);else assert.equal(changedReadings,initialReadings,'Looking outside selected tests must not invent a deployment estimate');
   await widget.getByRole('button',{name:spec.action[1],exact:false}).press('Space');assert.equal(await widget.getAttribute('data-state'),'0');assert.equal(await widget.locator('.pv-stage').innerText(),initial,'Reversing restores the initial scene');
   const detail=widget.locator('summary');await detail.focus();await detail.press('Enter');assert.equal(await widget.locator('.pv-depth').getAttribute('open'),'');await detail.press('Enter');
   assert.equal(await log(page),recorded,'Reset and optional depth do not write evidence');
   if(drill.id==='drill-gradient')assert.match(initialReadings,/\b1\b[\s\S]*\b4\b/);
   if(drill.id==='drill-attention')assert.match(changedReadings,/6\.4/);
   if(drill.id==='drill-denominator')assert.match(changedReadings,/8 \/ 10 = 80%[\s\S]*Unknown/);
   await page.getByRole('button',{name:/Try again from memory/}).click();assert.equal(await widget.count(),0,'Retry reinstates the answer gate');assert.equal(await log(page),recorded);
   await page.getByRole('radio',{name:drill.choices.find(c=>c.id===drill.correctId)!.text,exact:true}).check();await page.getByRole('button',{name:/Check my prediction/}).click();
   const saved=JSON.parse((await log(page))!),record=saved.records.find((r:{id:string})=>r.id===drill.id);assert.equal(record.attempts,2);assert.equal(record.firstCorrect,false);assert.equal(record.retestedAt,undefined,'Same-session retry cannot become a delayed retest');
   assert.equal(await widget.getAttribute('data-state'),'0','Retry mounts an unmanipulated visual');
   receipts.push({id:drill.id,width,initialReadings,changedReadings,layouts});
  }
  await context.close();
 }
 await Promise.all(widths.map(checkWidth));
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(`${out}/report.json`,JSON.stringify({base,passed:receipts.length,receipts,errors,blocked},null,2));console.log(JSON.stringify({passed:receipts.length,errors,blocked,out}));
}catch(error){if(active&&!active.isClosed())await active.screenshot({path:`out/observatory-qa/twentythird-practice-builder/failure.jpg`,type:'jpeg',quality:70}).catch(()=>{});await writeFile(`${out}/report.json`,JSON.stringify({base,receipts,errors,blocked,error:String(error)},null,2));throw error;}finally{await browser.close();}
