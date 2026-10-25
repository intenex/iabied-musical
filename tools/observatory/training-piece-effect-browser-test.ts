/** Manual, deterministic local acceptance. No hosted work, API calls or persistence. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,dataset,forward,trainStep,type Task} from '../../src/observatory/neural/model.ts';
import {trainingPieceEffect} from '../../src/observatory/neural/training-piece-effect-model.ts';

const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-fifth-neural';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];let page:Page|undefined,failure:string|undefined;
const near=(a:number,b:number,label:string)=>assert(Math.abs(a-b)<1e-11,`${label}: ${a} != ${b}`);
async function state(p:Page){return p.locator('.nt-training').evaluate(el=>({task:el.getAttribute('data-task') as Task,step:Number(el.getAttribute('data-step')),width:Number(el.getAttribute('data-width')),linear:el.getAttribute('data-linear')==='true',rate:Number(el.getAttribute('data-rate'))}));}
async function verify(p:Page){
 await p.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const s=await state(p),a=await p.locator('.nt-continuity').evaluate(el=>({step:Number(el.getAttribute('data-checkpoint')),piece:Number(el.getAttribute('data-selected')),x:Number(el.getAttribute('data-x')),y:Number(el.getAttribute('data-y'))}));
 let network=createNetwork(s.width,21,s.linear);const data=dataset(s.task,'train');for(let i=0;i<a.step;i++)network=trainStep(network,data,s.rate);
 const expected=trainingPieceEffect(network,data,a.x,a.y,a.piece),panel=p.locator('.nt-effect-body');
 for(const [attr,value] of Object.entries({step:a.step,piece:a.piece,complete:expected.complete.p,without:expected.without.p,contribution:expected.contribution,difference:expected.difference}))near(Number(await panel.getAttribute(`data-${attr}`)),value,attr);
 assert.deepEqual(await panel.locator('.nt-effect-fields output').allTextContents(),[expected.complete.p,expected.without.p].map(v=>`${Math.round(v*100)}% teal`));
 assert.deepEqual(await panel.locator('.nt-effect-fields small').allTextContents(),[expected.completeAccuracy,expected.withoutAccuracy].map(v=>`${Math.round(v*100)}% dots match`));
 const maps=panel.locator('.nt-effect-fields svg');
 for(let which=0;which<2;which++){
  const cells=await maps.nth(which).locator('>g:first-of-type>rect').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value'))));assert.equal(cells.length,676);
  cells.forEach((value,i)=>near(value,forward(network,(i%26+.5)/13-1,1-(Math.floor(i/26)+.5)/13,which?a.piece:-1).p,`map ${which}/${i}`));
 }
 const dots=await maps.evaluateAll(es=>es.map(e=>[...e.querySelectorAll('circle')].map(dot=>[dot.getAttribute('cx'),dot.getAttribute('cy'),dot.getAttribute('fill')])));assert.deepEqual(dots[0],dots[1]);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No document overflow');
 return {...s,...a,complete:expected.complete.p,without:expected.without.p,difference:expected.difference};
}
try{
for(const width of [320,390,1440]){
 const context=await browser.newContext({viewport:{width,height:width>1000?1000:844},reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(u.origin!==base.origin||u.pathname.startsWith('/api/')||q.method()!=='GET'){blocked.push(q.url());return r.abort();}return r.continue();});
 page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}#/learn/training`);await page.locator('.nt-training').waitFor();await page.evaluate(()=>document.fonts.ready);
 await page.locator('.nt-job-inspection>summary').click();
 const summary=page.locator('.nt-effect>summary');await summary.focus();await page.keyboard.press('Enter');const initial=await verify(page);assert.equal(initial.step,0);
 for(let batch=0;batch<8;batch++)await page.getByRole('button',{name:'100 updates',exact:true}).click();
 await page.locator('.nt-effect select').selectOption('3');const trained=await verify(page);assert.equal(trained.step,800);assert.equal(trained.piece,3);
 const beforeState=await state(page),storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
 const map=page.getByRole('group',{name:'Complete network comparison map',exact:true});await map.focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowUp');const moved=await verify(page);near(moved.x,trained.x-.05,'keyboard x');near(moved.y,trained.y+.05,'keyboard y');assert.deepEqual(await state(page),beforeState);
 const right=page.getByRole('group',{name:'Comparison map without piece 4',exact:true}),r=await right.boundingBox();assert(r);assert(r.width>=110,`Readable maps at ${width}: ${r.width}`);await right.click({position:{x:r.width*.65,y:r.height*.35}});await verify(page);assert.deepEqual(await state(page),beforeState);
 await page.locator('.nt-effect-heading').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/effect-${width}.jpg`,type:'jpeg',quality:86});
 await page.locator('.nt-replay>summary').click();await page.getByRole('button',{name:'Starting weights',exact:true}).click();const replay=await verify(page);assert.equal(replay.step,0);assert.equal(await page.locator('.nt-effect-body').getAttribute('data-replaying'),'true');
 await page.locator('.nt-effect select').selectOption('5');await verify(page);assert.deepEqual(await state(page),beforeState,'Replay inspection never rewinds training');
 await page.locator('.nt-replay>summary').click();const restored=await verify(page);assert.equal(restored.step,800);assert.equal(restored.piece,5);
 await page.getByRole('button',{name:'One update',exact:true}).click();assert.equal((await verify(page)).step,801,'Training continues from latest, never replay');
 for(let i=0;i<2;i++)await page.getByRole('button',{name:'100 updates',exact:true}).click();assert.equal((await verify(page)).step,1000);assert(await page.getByRole('button',{name:'One update',exact:true}).isDisabled());
 // Separate sessions and original evidence-reader behavior survive the new inspection.
 await page.locator('#nw-chapter-picker').selectOption('generalization');assert.equal((await state(page)).step,0);await page.getByRole('button',{name:'100 updates',exact:true}).click();await page.locator('.nw-sources>summary').click();await page.locator('.nw-research-link').click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');assert.equal((await state(page)).step,100);
 await page.locator('#nw-chapter-picker').selectOption('training');assert.equal((await state(page)).step,1000);assert.equal(await page.locator('.nt-effect-body').count(),0,'Optional inspection closes on chapter change');
 assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage,'No credit or storage writes');
 await page.locator('.nt-job-inspection>summary').click();await summary.click();await page.getByRole('button',{name:'Reset weights',exact:true}).click();assert.equal((await verify(page)).step,0);
 if(width===1440){
  await page.locator('.nt-setup>summary').click();
  for(const neurons of [2,4,6]){await page.locator('.nw-choice-group').filter({hasText:'Hidden layer size'}).getByRole('button',{name:String(neurons),exact:true}).click();await page.getByRole('button',{name:'Off',exact:true}).click();await page.getByRole('button',{name:'100 updates',exact:true}).click();await page.locator('.nt-effect select').selectOption(String(neurons-1));assert.equal((await verify(page)).width,neurons);}
  await page.getByRole('button',{name:'On',exact:true}).click();await page.locator('.nt-setup>summary').click();await summary.click();await page.emulateMedia({reducedMotion:'no-preference'});
  await page.getByRole('button',{name:/Train the network/}).click();await page.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>0);await summary.click();await page.waitForFunction(()=>document.querySelector('.nt-transport button')?.textContent?.includes('Train'));const paused=await state(page);await page.waitForTimeout(250);assert.deepEqual(await state(page),paused,'Opening comparison pauses active training');await verify(page);
  await page.getByRole('button',{name:/Train the network/}).click();await page.waitForFunction(previous=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>previous,paused.step);await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(160);const offscreen=await state(page);await page.waitForTimeout(180);assert.deepEqual(await state(page),offscreen,'Existing offscreen pause remains');
 }
 checks.push({width,initial,trained,moved,replay,restored,mapWidth:r.width,cap:1000,separateSession:true,sourceReturn:true,storageUnchanged:true});await context.close();page=undefined;
}
assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
}catch(error){failure=error instanceof Error?error.stack:String(error);if(page)await page.screenshot({path:`${out}/failure.jpg`,type:'jpeg',quality:82}).catch(()=>{});throw error;}
finally{const paths=['src/observatory/neural/TrainingContinuity.tsx','src/observatory/neural/TrainingPieceEffect.tsx','src/observatory/neural/training-piece-effect.css','src/observatory/neural/training-piece-effect-model.ts','src/observatory/neural/training-piece-effect-model.test.ts','tools/observatory/training-piece-effect-browser-test.ts'];const hashes=Object.fromEntries(await Promise.all(paths.map(async path=>[path,createHash('sha256').update(await readFile(path)).digest('hex')])));await writeFile(`${out}/effect-receipt.json`,JSON.stringify({base:String(base),passed:!failure,checks,errors,blocked,paidCalls:0,hashes,failure},null,2));await browser.close();}
console.log(JSON.stringify({passed:checks.length,out}));
