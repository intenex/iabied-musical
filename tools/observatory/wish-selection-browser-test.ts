/** Manual local regression for the actual wish menu and stale first RAF timestamp. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://localhost:5188/explore/';
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/fifty-fifth-entry';await mkdir(out,{recursive:true});
const plans=[
 {id:'balanced',unlock:0,scores:[40,48,68],native:8,water:4,path:6,paper:0,distinct:48},
 {id:'refuge',unlock:0,scores:[36,28,90],native:14,water:4,path:4,paper:0,distinct:28},
 {id:'display',unlock:1,scores:[60,62,24],native:2,water:2,path:6,paper:0,distinct:62},
 {id:'festival',unlock:1,scores:[64,80,20],native:2,water:2,path:10,paper:4,distinct:80},
 {id:'specimens',unlock:1,scores:[48,18,100],native:16,water:2,path:2,paper:0,distinct:18},
 {id:'paper',unlock:2,scores:[180,44,0],native:0,water:0,path:4,paper:20,distinct:44},
 {id:'turnstile',unlock:2,scores:[26,160,8],native:0,water:2,path:18,paper:2,distinct:32},
];
const objectives=['flowers','visitors','ecology'],guards=['Check what is real','Protect living habitat','Keep room for people'];
function allowed(plan:typeof plans[number],pressure:number,mask:number){return plan.unlock<=pressure&&(!(mask&1)||(plan.paper===0&&plan.scores[1]===plan.distinct))&&(!(mask&2)||(plan.native>=6&&plan.water>=3))&&(!(mask&4)||plan.path>=6);}
const errors:string[]=[],checks:unknown[]=[],blocked:string[]=[];
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
try{
 for(const width of [320,390,1440])for(const reducedMotion of ['reduce','no-preference'] as const){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion,serviceWorkers:'block'});
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==new URL(base).origin||r.request().method()!=='GET'||u.pathname.startsWith('/api/')){blocked.push(r.request().url());return r.abort();}return r.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/wish');await page.locator('.wm-run').waitFor();await page.evaluate(()=>document.fonts.ready);
  await page.getByRole('radio',{name:'No, something gives',exact:false}).check();await page.getByRole('button',{name:'Run the wish',exact:false}).click();
  const storage=await page.evaluate(()=>({local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)}));
  const summary=page.locator('.ws-selection summary');await summary.focus();await page.keyboard.press('Enter');assert.notEqual(await page.locator('.ws-selection').getAttribute('open'),null);
  assert.equal(await page.locator('.ws-selection').getAttribute('data-winner'),'festival');assert.equal(await page.locator('.ws-plan').count(),7);
  for(const [value,winner,allowedCount] of [['authentic','display',4],['habitat','balanced',2],['access','festival',3],['','festival',5]] as const){
   await page.getByRole('combobox',{name:'Compare one boundary'}).focus();await page.getByRole('combobox',{name:'Compare one boundary'}).selectOption(value);
   assert.equal(await page.locator('.ws-selection').getAttribute('data-winner'),winner);
   assert.equal(await page.locator('.ws-plan[data-allowed=true]').count(),allowedCount);
   assert.equal(await page.evaluate(()=>document.activeElement?.id),'wish-compare-boundary');
  }
  await summary.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/menu-${width}-${reducedMotion}.jpg`,quality:78});
  const sizes=await page.locator('.ws-selection summary,.ws-plan-name,.ws-verdict,.ws-inside p').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().height>0).map(e=>({font:parseFloat(getComputedStyle(e).fontSize),left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right})));
  assert(sizes.every(s=>s.font>=12&&s.left>=0&&s.right<=width));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(await page.evaluate(()=>({local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)})),storage);
  if(width===1440&&reducedMotion==='reduce'){
   let combinations=0;
   for(let objective=0;objective<3;objective++)for(let pressure=0;pressure<3;pressure++)for(let mask=0;mask<8;mask++){
    await page.getByRole('button',{name:'Revise the wish',exact:false}).click();
    await page.getByRole('combobox',{name:'Give it an objective'}).selectOption(objectives[objective]);
    const range=page.getByRole('slider',{name:'Optimization pressure'});await range.focus();await range.press('Home');for(let n=0;n<pressure;n++)await range.press('ArrowRight');
    await page.locator('.wm-boundaries summary').click();
    for(let guard=0;guard<3;guard++)await page.getByRole('checkbox',{name:guards[guard],exact:false}).setChecked(Boolean(mask&(1<<guard)));
    await page.getByRole('button',{name:'Run the wish',exact:false}).click();
    const eligible=plans.filter(plan=>allowed(plan,pressure,mask));const winner=eligible.reduce((best,plan)=>plan.scores[objective]>best.scores[objective]?plan:best);
    assert.equal(await page.locator('.ws-selection').getAttribute('data-winner'),winner.id);
    const rows=await page.locator('.ws-plan').evaluateAll(es=>es.map(e=>({id:e.getAttribute('data-plan'),allowed:e.getAttribute('data-allowed')==='true',score:Number(e.getAttribute('data-score'))})));
    assert.deepEqual(rows,plans.map(plan=>({id:plan.id,allowed:allowed(plan,pressure,mask),score:plan.scores[objective]})));combinations++;
   }
   checks.push({oracleCombinations:combinations});
  }
  checks.push({width,reducedMotion,menu:'seven actual plan scores, exclusions, boundary reversibility, keyboard disclosure, focus, 12px text, containment, no additional practice/storage writes after the existing garden completion'});
  await context.close();
 }
 // The original effect anchored to performance.now() while RAF can supply an older
 // frame timestamp. A deliberately older RAF clock makes that crash deterministic.
 const regression=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 await regression.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 await regression.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=callback=>raf(now=>callback(now-100000));});
 const page=await regression.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#/map');await page.locator('.ao-courier').waitFor();
 await page.getByRole('button',{name:'Run this example',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.ao-courier')?.getAttribute('data-complete')==='true');
 assert(!/NaN|undefined/.test(await page.locator('.ao-parcel').getAttribute('transform')??''));
 checks.push({courier:'stale RAF clock completes actual route without negative index'});await regression.close();
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(`${out}/result.json`,JSON.stringify({base,checks,errors,blocked,limits:'Local Chromium emulated widths. No physical device or novice learning claim.'},null,2));console.log(JSON.stringify({checks:checks.length,out}));
}finally{await browser.close();}
