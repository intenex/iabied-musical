/** Local-only browser regression. No API/provider requests. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,dataset,forward,metrics,trainStep,type Task} from '../../src/observatory/neural/model.ts';
const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const out=process.env.TRAINING_QA_OUT??'out/observatory-qa/training-console';
const receipts:unknown[]=[],errors:string[]=[],blocked:string[]=[];
let failure:string|undefined;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function paint(p:Page){await p.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));}
async function snapshot(p:Page){return p.locator('.nt-training').evaluate(el=>({task:el.getAttribute('data-task') as Task,step:Number(el.getAttribute('data-step')),width:Number(el.getAttribute('data-width')),diverse:el.getAttribute('data-diverse')==='true',linear:el.getAttribute('data-linear')==='true',rate:Number(el.getAttribute('data-rate'))}));}
async function verify(p:Page){const s=await snapshot(p);let n=createNetwork(s.width,21,s.linear);const data=dataset(s.task,'train',64,s.diverse);for(let i=0;i<s.step;i++)n=trainStep(n,data,s.rate);const probe=await p.locator('.nt-probe').evaluate(el=>({x:Number(el.getAttribute('data-x')),y:Number(el.getAttribute('data-y')),prob:Number(el.getAttribute('data-probability')),target:el.getAttribute('data-target')}));assert(Math.abs(probe.prob-forward(n,probe.x,probe.y).p)<1e-12);const expected=s.task==='shortcut'?(Math.abs(probe.x)<1e-12?'boundary':String(Number(probe.x>0))):String(s.task==='xor'?Number(probe.x*probe.y>0):Number(probe.x+probe.y>.05));assert.equal(probe.target,expected);const scores=[metrics(n,data).accuracy,metrics(n,dataset(s.task,'test',96)).accuracy].map(v=>`${Math.round(v*100)}%`);assert.deepEqual(await p.locator('.nw-scoreboard strong').allTextContents(),scores);const heightScore=`${Math.round(dataset(s.task,'test',96).filter(p=>Number(forward(n,p.x,p.y).p>=.5)===Number(p.y>0)).length/96*100)}%`;return {...s,probe,scores,heightScore};}
try{
for(const width of [1440,768,390,320]){
 const context=await browser.newContext({viewport:{width,height:width>900?1000:844},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==new URL(base).origin||u.pathname.startsWith('/api/')||r.request().method()!=='GET'){blocked.push(u.pathname);return r.abort();}return r.continue();});
 const p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 for(const mode of ['training','generalization']){
  await p.goto(`${base}#/learn/${mode}`);await p.locator('.nt-training').waitFor();await p.evaluate(()=>document.fonts.ready);await paint(p);
  const train=p.getByRole('button',{name:/Train the network/});const opening=await train.boundingBox();assert(opening&&opening.y>=0&&opening.y+opening.height<=p.viewportSize()!.height,`First action hidden at ${width}: ${JSON.stringify(opening)}`);
  await p.locator('.nt-job-inspection>summary').click();
  if(mode==='training')await p.locator('.nt-full-view-toggle').click();
  const initial=await verify(p);assert.equal(initial.step,0);
  if(mode==='generalization'){
   assert.equal(await p.getByRole('button',{name:'Training set',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('.nt-clue-observation').count(),0,'Do not reveal a learned clue before observation');
   assert.equal(await p.locator('.nt-clue-test').count(),0,'First action is Train');
   const optional=p.locator('.nt-clue-guess>summary');await optional.click();
   const heightGuess=p.getByRole('button',{name:'Box size',exact:true});await heightGuess.focus();await heightGuess.press('Enter');assert.equal(await heightGuess.getAttribute('aria-pressed'),'true');
   await p.getByRole('button',{name:'Weight',exact:true}).click();assert.equal(await heightGuess.getAttribute('aria-pressed'),'false');
   assert.deepEqual(await verify(p),initial,'Guessing must not change training state');
   assert.equal(await p.evaluate(()=>localStorage.length),0,'Optional guess must stay ephemeral');await optional.click();
  }
  const map=p.locator('.nt-training .nw-map svg');await map.focus();await map.press('ArrowLeft');const probeMoved=await verify(p);assert.equal(probeMoved.step,0);assert(probeMoved.probe.x<initial.probe.x);if(mode==='generalization'){const bounds=await map.boundingBox();assert(bounds);await map.click({position:{x:bounds.width*178/340,y:bounds.height*154/340}});assert.equal((await verify(p)).probe.target,'boundary');}
  await p.getByRole('button',{name:'One update',exact:true}).click();assert.equal((await verify(p)).step,1);
  await p.getByRole('button',{name:'Reset weights',exact:true}).click();
  for(let i=0;i<10;i++)await p.getByRole('button',{name:'100 updates',exact:true}).click();
  const fitted=await verify(p);assert.equal(fitted.step,1000);assert.deepEqual(fitted.scores,mode==='training'?['100%','92%']:['100%','60%']);
  if(mode==='generalization'){
   assert.equal(await p.locator('.nt-clue-guess button[aria-pressed=true]').count(),0,'Reset clears the temporary guess');
   const beforeInspect=await snapshot(p);await p.getByRole('button',{name:/Try examples where the clues disagree/}).click();
   assert.deepEqual(await snapshot(p),beforeInspect,'Inspecting unseen examples must not update weights');
   assert.equal(await p.getByRole('button',{name:'Held-out set',exact:true}).getAttribute('aria-pressed'),'true');
   assert((await p.locator('.nt-clue-observation').innerText()).includes(`60% match weight; ${fitted.heightScore} match box size`),'Observation must match the independently reconstructed model');
   assert.match(await p.locator('.nt-clue-observation').innerText(),/follow box size more closely/);
   await p.getByRole('button',{name:'Diverse · sizes vary freely',exact:true}).click();assert.equal((await verify(p)).step,0);assert.equal(await p.locator('.gc-comparison').getAttribute('data-earlier-step'),'1000');assert.match(await p.locator('.gc-comparison>summary').innerText(),/Earlier 60%/);
   for(let i=0;i<10;i++)await p.getByRole('button',{name:'100 updates',exact:true}).click();assert.deepEqual((await verify(p)).scores,['100%','100%']);
   await p.getByRole('button',{name:/Try examples where the clues disagree/}).click();assert.match(await p.locator('.nt-clue-observation').innerText(),/follow weight more closely/);
  }
  await p.getByRole('button',{name:'Reset weights',exact:true}).click();await train.click();assert.equal((await snapshot(p)).step,100,'Reduced motion computes one finite batch');await p.waitForTimeout(200);assert.equal((await snapshot(p)).step,100,'Reduced motion must not keep training');
  await p.emulateMedia({reducedMotion:'no-preference'});await p.getByRole('button',{name:'Reset weights',exact:true}).click();await train.click();await p.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>0);await p.locator('.nt-transport').getByRole('button',{name:/Pause training/}).click();const paused=await snapshot(p);await p.waitForTimeout(200);assert.deepEqual(await snapshot(p),paused);
  {const selectors=mode==='training'?['.tj-machine','.tj-destinations','.tj-verdict','.tj-route-controls']:['.gparcel-single','.gparcel-result','.gparcel-action'];await p.locator(selectors[0]).evaluate(el=>el.scrollIntoView({block:'start'}));const boxes=await Promise.all(selectors.map(selector=>p.locator(selector).boundingBox()));assert(boxes.every(b=>b&&b.y>=0&&b.y+b.height<=p.viewportSize()!.height),`Job calculation, destination and action not together at ${width}: ${JSON.stringify(boxes)}`);}
  await train.click();await p.waitForTimeout(120);await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(150);const offscreen=await snapshot(p);await p.waitForTimeout(200);assert.deepEqual(await snapshot(p),offscreen);await p.locator('.nt-live-console').scrollIntoViewIfNeeded();await p.waitForTimeout(150);assert.deepEqual(await snapshot(p),offscreen,'Scrolling back must not restart training');
  await train.click();await p.waitForTimeout(100);await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await p.waitForTimeout(100);const hidden=await snapshot(p);await p.waitForTimeout(200);assert.deepEqual(await snapshot(p),hidden);await p.evaluate(()=>{delete (document as unknown as Record<string,unknown>).hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await p.locator('.nt-setup>summary').click();await p.locator('.nw-choice-group').filter({hasText:'Hidden layer size'}).getByRole('button',{name:'2',exact:true}).click();assert.equal((await verify(p)).width,2);
  if(mode==='training'){await p.getByRole('button',{name:'Parcel weight · straight boundary',exact:true}).click();await p.locator('.nw-choice-group').filter({hasText:'Hidden bend'}).getByRole('button',{name:'Off',exact:true}).click();assert.equal((await verify(p)).linear,true);}
  const dimensions=await p.evaluate(()=>({body:document.body.scrollWidth,doc:document.documentElement.scrollWidth}));assert(dimensions.body<=width+1&&dimensions.doc<=width+1);
  await p.getByRole('button',{name:'One update',exact:true}).click();await verify(p);
  if(width===390){await p.locator('.nt-live-console').evaluate(el=>el.scrollIntoView({block:'start'}));await p.screenshot({path:`${out}/${mode}-390.jpg`,type:'jpeg',quality:85});}
  receipts.push({width,mode,opening,initial,fitted,paused,offscreen,hidden,dimensions});
  await p.emulateMedia({reducedMotion:'reduce'});
 }
 assert.equal(await p.evaluate(()=>localStorage.length),0,'Training must not write learning credit');await context.close();
}
assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
}catch(error){failure=error instanceof Error?error.message:String(error);throw error;}finally{await writeFile(`${out}/receipt.json`,JSON.stringify({base,receipts,errors,blocked,passed:!failure,failure},null,2));await browser.close();}
console.log(JSON.stringify({passed:receipts.length,errors,blocked,out}));
