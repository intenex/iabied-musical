/** Manual, local generalization continuity check. No provider calls or real browser profile.
 * OBSERVATORY_QA_URL=http://127.0.0.1:5188/explore/ node_modules/.bin/tsx tools/observatory/generalization-browser-test.ts
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {color} from '../../src/observatory/neural/instruments.tsx';
import {createNetwork,dataset,forward,metrics,trainStep} from '../../src/observatory/neural/model.ts';
const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0],out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtysixth-generalization-build';
const errors:string[]=[],blocked:string[]=[],cases:unknown[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY,'--force-color-profile=srgb']});
async function paint(page:Page){await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));}
async function state(page:Page){return page.locator('.nt-training').evaluate(e=>({step:Number(e.getAttribute('data-step')),diverse:e.getAttribute('data-diverse')==='true',width:Number(e.getAttribute('data-width')),rate:Number(e.getAttribute('data-rate'))}));}
const close=(a:number,b:number)=>assert(Math.abs(a-b)<1e-11,`${a} != ${b}`);
async function verify(page:Page){
  const s=await state(page);let network=createNetwork(s.width,21);const train=dataset('shortcut','train',64,s.diverse),test=dataset('shortcut','test',96);
  for(let i=0;i<s.step;i++)network=trainStep(network,train,s.rate);
  const held=await page.getByRole('button',{name:'Held-out set',exact:true}).getAttribute('aria-pressed')==='true',dots=held?test:train;
  const circles=await page.locator('.nw-map svg>g>circle').evaluateAll(es=>es.filter(e=>e.getAttribute('r')==='4.1').map(e=>({x:Number(e.getAttribute('cx')),y:Number(e.getAttribute('cy')),fill:e.getAttribute('fill')})));
  assert.equal(circles.length,dots.length);dots.forEach((p,i)=>{close(circles[i].x,48+(p.x+1)*130);close(circles[i].y,24+(1-p.y)*130);assert.equal(circles[i].fill,p.label?'#b5fff0':'#ffd3aa');});
  const cells=await page.locator('.nw-map svg>rect').evaluateAll(es=>es.slice(0,676).map(e=>e.getAttribute('fill')));assert.equal(cells.length,676);
  for(const i of [0,25,338,675])assert.equal(cells[i],color(forward(network,(i%26+.5)/13-1,1-(Math.floor(i/26)+.5)/13).p));
  const probe=await page.locator('.nt-probe').evaluate(e=>({x:Number(e.getAttribute('data-x')),y:Number(e.getAttribute('data-y')),p:Number(e.getAttribute('data-probability'))}));close(probe.p,forward(network,probe.x,probe.y).p);
  const trainScore=metrics(network,train),testScore=metrics(network,test),scores=await page.locator('.nw-scoreboard strong').allTextContents();assert.deepEqual(scores,[`${Math.round(trainScore.accuracy*100)}%`,`${Math.round(testScore.accuracy*100)}%`]);
  return {...s,held,dots:dots.length,probe,scores,fieldHash:createHash('sha256').update(cells.join(',')).digest('hex'),dotsHash:createHash('sha256').update(JSON.stringify(circles)).digest('hex')};
}
async function together(page:Page){await page.locator('.gparcel-single').evaluate(el=>el.scrollIntoView({block:'start'}));await paint(page);const boxes=await page.locator('.gparcel-single,.gparcel-result,.gparcel-action').evaluateAll(es=>es.map(e=>({name:e.getAttribute('class'),box:e.getBoundingClientRect().toJSON()})));for(const {name,box} of boxes)assert(box.top>=-1&&box.bottom<=page.viewportSize()!.height+1,`${name} detached: ${JSON.stringify(boxes)}`);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),page.viewportSize()!.width);return boxes;}
async function unseenTogether(page:Page){
 await paint(page);const boxes=await page.locator('.gparcel-result,.gparcel-action').evaluateAll(es=>es.map(e=>({name:e.getAttribute('class'),box:e.getBoundingClientRect().toJSON()})));
 assert.equal(boxes.length,2);for(const {name,box} of boxes)assert(box.top>=-1&&box.bottom<=page.viewportSize()!.height+1,`${name} obscured after unseen reveal: ${JSON.stringify(boxes)}`);
 assert(await page.locator('.gparcel-result').evaluate(e=>document.activeElement===e),'The requested conclusion receives visible focus');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),page.viewportSize()!.width);return boxes;
}
let active:Page|undefined,failure:string|undefined;
try{
 const sizes=(process.env.GENERALIZATION_QA_VIEWPORTS??process.env.GENERALIZATION_QA_SIZES??'320,390,1440').split(',').map(size=>{const [width,height]=size.split('x').map(Number);return {width,height:height??(width===1440?1000:844)};});
 for(const {width,height} of sizes)for(const motion of ['reduce','no-preference'] as const){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:motion,deviceScaleFactor:1,serviceWorkers:'block'});
  try{
   await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(u.origin!==new URL(base).origin||/^\/api(?:\/|$)/.test(u.pathname)||!['GET','HEAD'].includes(q.method())){blocked.push(q.url());return r.abort();}return r.continue();});
   const page=await context.newPage();active=page;page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));await page.goto(`${base}#/learn/generalization`);await page.locator('.nt-training').waitFor({timeout:45000});await page.evaluate(()=>document.fonts.ready);
   await page.locator('.nt-job-inspection>summary').click();
   const storage=await page.evaluate(()=>JSON.stringify({...localStorage})),initial=await verify(page),biased=page.getByRole('button',{name:'Biased · big boxes are heavy',exact:true}),diverse=page.getByRole('button',{name:'Diverse · sizes vary freely',exact:true});
   assert.equal(initial.step,0);assert.equal(initial.diverse,false);
   if(process.env.GENERALIZATION_QA_UNSEEN_ONLY==='1'){
    const runs:unknown[]=[];
    for(const setting of ['biased','diverse']){
     if(setting==='diverse'){
      await diverse.focus();await page.keyboard.press('Space');await paint(page);assert(await diverse.evaluate(e=>document.activeElement===e));
      if(height>=760)await together(page);assert.equal((await state(page)).step,0);
     }
     await page.getByRole('button',{name:'100 updates',exact:true}).click();const trained=await verify(page);
     await page.getByRole('button',{name:'Try 96 new parcels →',exact:true}).click();const pointerGeometry=await unseenTogether(page),unseen=await verify(page);assert.equal(unseen.step,100);assert.equal(unseen.fieldHash,trained.fieldHash);assert.equal(unseen.dots,96);
     const trainingSet=page.getByRole('button',{name:'Show training parcels',exact:true});
     await trainingSet.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.gparcel').getAttribute('data-split'),'training');assert.equal((await verify(page)).fieldHash,trained.fieldHash);
     const heldOut=page.getByRole('button',{name:'Try 96 new parcels →',exact:true});await heldOut.focus();await page.keyboard.press('Enter');const keyboardGeometry=await unseenTogether(page);assert.equal((await verify(page)).fieldHash,trained.fieldHash);
     const stopped=await state(page);await page.waitForTimeout(120);assert.deepEqual(await state(page),stopped);runs.push({setting,trained,unseen,pointerGeometry,keyboardGeometry});
     if(setting==='biased'&&motion==='reduce'&&(height<700||width===390))await page.screenshot({path:`${out}/unseen-${width}x${height}.png`});
    }
    assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storage);cases.push({width,height,motion,runs});continue;
   }
   await page.getByRole('button',{name:'100 updates',exact:true}).click();const learnedBiased=await verify(page);assert.equal(learnedBiased.step,100);assert.notEqual(initial.fieldHash,learnedBiased.fieldHash);
   await page.getByRole('button',{name:'Try 96 new parcels →',exact:true}).click();const unseen=await verify(page);assert.equal(unseen.step,100);assert.equal(unseen.dots,96);assert.equal(unseen.fieldHash,learnedBiased.fieldHash,'Unseen data supplies no update');
   await diverse.click();const resetDiverse=await verify(page),pointerGeometry=await together(page);assert.equal(resetDiverse.step,0);assert.equal(resetDiverse.diverse,true);assert.equal(resetDiverse.fieldHash,initial.fieldHash,'Same seeded weights after data change');assert.notEqual(resetDiverse.dotsHash,initial.dotsHash,'Actual data changed');assert(await diverse.evaluate(e=>document.activeElement===e),'Pointer data choice retains native focus');assert.equal(await page.locator('.gc-comparison').getAttribute('data-earlier-step'),'100');assert.match(await page.locator('.gc-comparison>summary').innerText(),/Earlier/);
   if(motion==='reduce')await page.screenshot({path:`${out}/diverse-${width}.png`});
   await page.getByRole('button',{name:'100 updates',exact:true}).click();const learnedDiverse=await verify(page);assert.equal(learnedDiverse.step,100);assert.notEqual(learnedDiverse.fieldHash,learnedBiased.fieldHash);
   await biased.focus();await page.keyboard.press('Space');assert.equal((await verify(page)).step,0);assert(await biased.evaluate(e=>document.activeElement===e));const keyboardGeometry=await together(page);await page.keyboard.press('Tab');assert(await diverse.evaluate(e=>document.activeElement===e));await page.keyboard.press('Space');await together(page);assert.equal((await verify(page)).diverse,true);
   // Optional measurements remain operable; range ticks update their parameter without moving the viewport.
   await page.locator('.nt-generalization-measurement>summary').click();const rate=page.getByRole('slider',{name:'Learning rate · size of each adjustment'});await rate.focus();const scroll=await page.evaluate(()=>scrollY);await page.keyboard.press('ArrowRight');close((await state(page)).rate,.45);assert.equal(await page.evaluate(()=>scrollY),scroll);await page.keyboard.press('ArrowLeft');await page.locator('.nt-generalization-measurement>summary').click();
   // The map remains a native keyboard probe and does not train.
   const map=page.locator('.nw-map svg');await map.focus();const beforeArrow=await verify(page);await page.keyboard.press('ArrowLeft');const afterArrow=await verify(page);close(afterArrow.probe.x,beforeArrow.probe.x-.05);assert.equal(afterArrow.step,beforeArrow.step);assert.equal(afterArrow.fieldHash,beforeArrow.fieldHash);
   if(motion==='no-preference'&&width===390){const train=page.getByRole('button',{name:/Train the network/});await train.click();await page.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>0,undefined,{timeout:15000});await page.getByRole('button',{name:/Pause training/}).click();const paused=await state(page);await page.waitForTimeout(180);assert.deepEqual(await state(page),paused);await train.click();await page.waitForFunction(n=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>n,paused.step,{timeout:15000});await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(200);const stopped=await state(page);await page.waitForTimeout(200);assert.deepEqual(await state(page),stopped);}
   assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storage);cases.push({width,motion,initial,learnedBiased,unseen,resetDiverse,learnedDiverse,pointerGeometry,keyboardGeometry});
  }catch(e){if(active)await active.screenshot({path:`${out}/failure-${width}x${height}-${motion}.png`}).catch(()=>{});throw e;}finally{await context.close();active=undefined;}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
}catch(e){failure=e instanceof Error?e.stack??e.message:String(e);if(active)await active.screenshot({path:`${out}/failure.png`}).catch(()=>{});throw e;}
finally{await browser.close();const paths=['src/observatory/neural/learning-demos.tsx','src/observatory/neural/training-console.css','tools/observatory/generalization-browser-test.ts'];const hashes=Object.fromEntries(await Promise.all(paths.map(async p=>[p,createHash('sha256').update(await readFile(p)).digest('hex')])));await writeFile(`${out}/receipt.json`,JSON.stringify({base,passed:!failure,cases,errors,blocked,failure,hashes},null,2));}
console.log(JSON.stringify({passed:true,cases:cases.length,out}));
