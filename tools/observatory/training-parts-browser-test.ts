/** Local, deterministic training lesson verification. No hosted work or provider calls. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,dataset,forward,metrics,trainStep,type Network,type Task} from '../../src/observatory/neural/model.ts';
import {trainingPartScale,trainingParts} from '../../src/observatory/neural/training-parts-model.ts';

const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const out=process.env.TRAINING_QA_OUT??'out/observatory-qa/twentyeighth-training-audit';
const receipts:unknown[]=[],errors:string[]=[],blocked:string[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
let page:Page|undefined,failure:string|undefined;
const close=(actual:number,expected:number,label:string)=>assert(Math.abs(actual-expected)<1e-11,`${label}: ${actual} != ${expected}`);
function rebuild(task:Task,width:number,steps:number,linear=false,rate=.6) {
  let network=createNetwork(width,21,linear);for(let i=0;i<steps;i++)network=trainStep(network,dataset(task,'train'),rate);return network;
}
async function state(p:Page) {
  return p.locator('.nt-training').evaluate(el=>({task:el.getAttribute('data-task') as Task,width:Number(el.getAttribute('data-width')),step:Number(el.getAttribute('data-step')),linear:el.getAttribute('data-linear')==='true',rate:Number(el.getAttribute('data-rate'))}));
}
async function verify(p:Page,before?:Network) {
  const s=await state(p),n=rebuild(s.task,s.width,s.step,s.linear,s.rate);
  const probe=await p.locator('.nt-probe').evaluate(el=>({x:Number(el.getAttribute('data-x')),y:Number(el.getAttribute('data-y')),p:Number(el.getAttribute('data-probability'))}));
  const values=n.w.map((w,j)=>(n.linear?w[0]*probe.x+w[1]*probe.y+n.b[j]:Math.tanh(w[0]*probe.x+w[1]*probe.y+n.b[j]))*n.v[j]);
  close(probe.p,1/(1+Math.exp(-(n.c+values.reduce((a,b)=>a+b,0)))),'output score');
  const shown=await p.locator('.nt-piece').evaluateAll(els=>els.map(el=>Number(el.getAttribute('data-contribution'))));
  values.forEach((value,j)=>close(shown[j],value,`piece ${j+1}`));
  const combination=await p.locator('.nt-piece-combination').evaluate(el=>({piece:Number(el.getAttribute('data-piece')),other:Number(el.getAttribute('data-other')),total:Number(el.getAttribute('data-total')),p:Number(el.getAttribute('data-probability'))}));
  close(combination.p,probe.p,'linked probability');close(combination.piece+combination.other,combination.total,'contribution addition');
  const totalText=await p.locator('.nt-parts .nt-piece-total b').innerText();
  assert.ok(Math.abs(Number(totalText.replace('−','-'))-combination.total)<=.0051,'The signed total is visible before its color conversion');
  assert.equal(await p.locator('.nt-conversion-score').innerText(),`${Math.round(probe.p*100)}% teal`);
  assert.match(await p.locator('.nt-piece-conversion').innerText(),/negative total.*less than 50%.*zero gives 50%.*positive total.*more/s);
  const scale=Number(await p.locator('.nt-parts').getAttribute('data-scale'));
  close(scale,trainingPartScale(n,before),'shared scale');
  const sampled=await p.locator('.nt-parts .nt-piece-map g:first-child rect').evaluateAll(els=>els.map(el=>Number(el.getAttribute('data-value'))));
  for(let j=0;j<s.width;j++)for(let row=0;row<18;row++)for(let col=0;col<18;col++){
    const x=(col+.5)/18*2-1,y=1-(row+.5)/18*2,z=n.w[j][0]*x+n.w[j][1]*y+n.b[j],expected=(n.linear?z:Math.tanh(z))*n.v[j];
    close(sampled[j*324+row*18+col],expected,`map ${j+1}/${row}/${col}`);assert(Math.abs(expected)<=scale+1e-11);
  }
  const scores=[metrics(n,dataset(s.task,'train')).accuracy,metrics(n,dataset(s.task,'test',96)).accuracy].map(v=>`${Math.round(v*100)}%`);
  assert.deepEqual(await p.locator('.nw-scoreboard strong').allTextContents(),scores);
  if(before){const change=await p.locator('.nt-batch-change').evaluate(el=>({before:Number(el.getAttribute('data-before')),after:Number(el.getAttribute('data-after'))}));close(change.before,forward(before,probe.x,probe.y).p,'actual prior snapshot');close(change.after,probe.p,'actual current snapshot');}
  return {...s,probe,values,scale,scores};
}

try {
  // Check the corner-derived color domain over nonlinear and linear trained networks.
  for(const linear of [false,true])for(const width of [2,4,6]){
    const n=rebuild('xor',width,800,linear);const scale=trainingPartScale(n);
    for(let x=-1;x<=1;x+=.1)for(let y=-1;y<=1;y+=.1)for(const value of trainingParts(n,x,y).parts)assert(Math.abs(value)<=scale+1e-11);
  }
  for(const width of [1440,768,390,320]) {
    const context=await browser.newContext({viewport:{width,height:width>900?1080:844},reducedMotion:'reduce',serviceWorkers:'block'});
    await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||route.request().method()!=='GET'){blocked.push(url.pathname);return route.abort();}return route.continue();});
    page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${base}#/learn/training`);await page.locator('.nt-training').waitFor();await page.evaluate(()=>document.fonts.ready);
    if(width<=900){await page.locator('.nt-full-view-toggle').click();await page.locator('.nt-live-console').evaluate(el=>el.scrollIntoView({block:'start'}));}
    await page.locator('.nt-parts').waitFor();
    const initial=await verify(page),train=page.getByRole('button',{name:/Train the network/});
    const box=await train.boundingBox();assert(box&&box.y>=0&&box.y+box.height<844,'First action visible');
    await page.getByRole('button',{name:'One update',exact:true}).click();const one=await verify(page,createNetwork(6));assert.equal(one.step,1);
    await page.getByRole('button',{name:'Inspect piece 4',exact:true}).focus();await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('button',{name:'Inspect piece 4',exact:true}).getAttribute('aria-pressed'),'true');
    const selected=await state(page);await page.locator('.nw-map svg').focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowUp');assert.deepEqual(await state(page),selected,'Looking inside never trains');await verify(page,createNetwork(6));
    await page.locator('.nt-parts-exact>summary').click();assert.match(await page.locator('.nt-parts-exact').innerText(),/held-out dots.*never enter the update/s);await page.locator('.nt-parts-exact>summary').click();
    await page.getByRole('button',{name:'Reset weights',exact:true}).click();assert.equal(await page.locator('.nt-batch-change').count(),0);
    await train.click();assert.equal((await state(page)).step,100);await page.waitForTimeout(300);assert.equal((await state(page)).step,100,'Reduced motion stops after one batch');
    let previous=createNetwork(6);let fitted=await verify(page,previous);
    for(let batch=1;batch<8;batch++){previous=rebuild('xor',6,batch*100);await page.getByRole('button',{name:'100 updates',exact:true}).click();}
    fitted=await verify(page,previous);assert.equal(fitted.step,800);assert.equal(fitted.scores[0],'100%');
    const labelsBefore=await page.locator('.nw-map circle').evaluateAll(els=>els.map(el=>[el.getAttribute('cx'),el.getAttribute('cy'),el.getAttribute('fill')]));
    await page.getByRole('button',{name:'100 updates',exact:true}).click();assert.deepEqual(await page.locator('.nw-map circle').evaluateAll(els=>els.map(el=>[el.getAttribute('cx'),el.getAttribute('cy'),el.getAttribute('fill')])),labelsBefore,'Training preserves example coordinates and answers');
    await verify(page,rebuild('xor',6,800));
    const dimensions=await page.evaluate(()=>({body:document.body.scrollWidth,doc:document.documentElement.scrollWidth}));assert(dimensions.body<=width+1&&dimensions.doc<=width+1,`Overflow at ${width}`);
    const targets=await page.locator('.nt-piece').evaluateAll(els=>els.map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height})));assert(targets.every(b=>b.w>=44&&b.h>=44));
    if(width===1440){await page.locator('.nt-live-console').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/training-desktop.jpg`,type:'jpeg',quality:86});}
    if(width===390){await page.locator('.nt-parts').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/training-pieces-390.jpg`,type:'jpeg',quality:86});}
    if(width===320){await page.locator('.nt-probe').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/training-map-320.jpg`,type:'jpeg',quality:86});}
    // The optional full overview remains a live view of the same training run.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.getByRole('button',{name:'Reset weights',exact:true}).click();
    await train.click();
    await page.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>=20);
    await page.locator('.nt-piece-grid').scrollIntoViewIfNeeded();
    const piecesStart=(await state(page)).step;
    await page.waitForFunction(previous=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>previous,piecesStart);
    await page.getByRole('button',{name:'Pause training',exact:true}).click();
    const piecePaused=await state(page);await page.waitForTimeout(200);assert.deepEqual(await state(page),piecePaused,'Local pause stops the same network');
    await page.getByRole('button',{name:'Train network',exact:true}).click();
    await page.waitForFunction(previous=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>previous,piecePaused.step);
    await page.locator('.nt-parts-exact>summary').click();
    const reading=await state(page);await page.waitForTimeout(200);assert.deepEqual(await state(page),reading,'Reading exact arithmetic freezes its numbers');
    await page.locator('.nt-parts-exact>summary').click();
    // Normal-motion training stops on all three environmental boundaries and never restarts itself.
    await page.emulateMedia({reducedMotion:'no-preference'});await page.getByRole('button',{name:'Reset weights',exact:true}).click();await train.click();await page.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>0);
    await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(100);const reduced=await state(page);await page.waitForTimeout(180);assert.deepEqual(await state(page),reduced);
    await page.emulateMedia({reducedMotion:'no-preference'});await train.click();await page.waitForTimeout(100);await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(100);const hidden=await state(page);await page.waitForTimeout(180);assert.deepEqual(await state(page),hidden);
    await page.evaluate(()=>{delete (document as unknown as Record<string,unknown>).hidden;document.dispatchEvent(new Event('visibilitychange'));});await train.click();await page.waitForTimeout(100);await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(120);const offscreen=await state(page);await page.waitForTimeout(180);assert.deepEqual(await state(page),offscreen);await train.scrollIntoViewIfNeeded();await page.waitForTimeout(180);assert.deepEqual(await state(page),offscreen);
    await page.locator('.nt-setup>summary').click();await page.getByRole('button',{name:'Off',exact:true}).click();assert.equal((await state(page)).step,0);await page.getByRole('button',{name:'100 updates',exact:true}).click();await verify(page,createNetwork(6,21,true));
    assert.equal(await page.evaluate(()=>localStorage.length),0,'No learning credit written');receipts.push({width,initial,one,fitted,dimensions,targets,reduced,hidden,offscreen});await context.close();page=undefined;
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
} catch(error) {failure=error instanceof Error?error.stack??error.message:String(error);if(page)await page.screenshot({path:`${out}/failure.jpg`,type:'jpeg',quality:86}).catch(()=>{});throw error;}
finally {await writeFile(`${out}/receipt.json`,JSON.stringify({base,passed:!failure,receipts,errors,blocked,failure},null,2));await browser.close();}
console.log(JSON.stringify({passed:true,widths:receipts.length,out}));
