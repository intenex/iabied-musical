/** Manual local integration checks. Native controls drive the production numerical model. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createRun,trainChunk,probeDecomposition,summarize,mostOpposingPair,type Run} from '../../src/observatory/neural/representation-model.ts';
import {LEARNING_KEY} from '../../src/observatory/learning-model.ts';

const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const output=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/learned-representation-browser';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],external:string[]=[],writes:string[]=[];
const root=(page:Page)=>page.getByTestId('learned-representation');
const close=(actual:number,expected:number,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);
async function snapshot(page:Page){return root(page).evaluate(element=>({updates:Number(element.getAttribute('data-updates')),running:element.getAttribute('data-running')==='true',seed:Number(element.getAttribute('data-seed')),ratio:Number(element.getAttribute('data-ratio')),theta:[JSON.parse(element.getAttribute('data-dense-theta')!),JSON.parse(element.getAttribute('data-sparse-theta')!)] as number[][],input:JSON.parse(element.getAttribute('data-probe')!) as number[]}));}
function replay(seed:number,ratio:number,updates:number):[Run,Run]{const pair:[Run,Run]=[createRun({seed,ratio,p:1}),createRun({seed,ratio,p:.05})];for(const run of pair)while(run.updates<updates)trainChunk(run,Math.min(64,updates-run.updates));return pair;}
async function verifyBinding(page:Page,label:string){
 const actual=await snapshot(page),expected=replay(actual.seed,actual.ratio,actual.updates);
 for(let model=0;model<2;model++){
  actual.theta[model].forEach((value,index)=>close(value,expected[model].theta[index]));
  const probe=probeDecomposition(expected[model].theta,actual.input,expected[model].importance),summary=summarize(expected[model]);
  const card=root(page).locator('.lr-model-card').nth(model);
  const outputs=await card.locator('.lr-output-row output').evaluateAll(elements=>elements.map(element=>element.getAttribute('aria-label')!));
  for(let i=0;i<5;i++){const number=Number(outputs[i].split('reconstructed output ')[1].replace('−','-'));close(number,probe.output[i],.000501);}
  const ratio=Number((await card.locator('.lr-model-score strong').textContent())!.replace('×','').replace('−','-'));
  close(ratio,summary.relativeToDrop!, .00501);
 }
 const memory=root(page).getByTestId('representation-memory'),model=Number(await memory.getAttribute('data-model'));
 const selected=probeDecomposition(expected[model].theta,actual.input,expected[model].importance);
 const hidden=JSON.parse((await memory.getAttribute('data-hidden'))!);
 const output=JSON.parse((await memory.getAttribute('data-output'))!);
 selected.hidden.forEach((value,axis)=>close(hidden[axis],value));selected.output.forEach((value,i)=>close(output[i],value));
 assert.equal(await memory.locator('.lr-memory-input').count(),5);assert.equal(await memory.locator('.lr-memory-output').count(),5);
 checks.push(`${label}: native weights, the primary two-number memory, five reconstructions and references match replay`);
 return actual;
}
async function noOverflow(page:Page,width:number){assert.ok(await page.evaluate(w=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)<=w+1,width),`${width}px page overflow`);}
try{
 for(const width of [1440,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:width<600?844:1000},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(request.method()!=='GET'){writes.push(request.url());return route.abort();}if(url.origin!==new URL(base).origin){external.push(request.url());return route.abort();}if(url.pathname.startsWith('/api/'))return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});return route.continue();});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  try{
   await page.goto(`${base}#/learn/superposition`);await root(page).waitFor();
   const initial=await verifyBinding(page,`${width}px initial`);assert.equal(initial.updates,0);assert.deepEqual(initial.theta[0],initial.theta[1]);
   await page.waitForTimeout(150);assert.equal((await snapshot(page)).updates,0,'No automatic training');
   await root(page).getByRole('button',{name:'Step 64',exact:true}).focus();await page.keyboard.press('Enter');
   assert.equal((await snapshot(page)).updates,64);await verifyBinding(page,`${width}px native keyboard step`);
   await root(page).getByRole('button',{name:'Probe E alone',exact:true}).click();assert.deepEqual((await snapshot(page)).input,[0,0,0,0,1]);await verifyBinding(page,`${width}px E probe`);
   await root(page).getByRole('button',{name:'Probe most opposing pair',exact:false}).click();
   const paired=await snapshot(page),pair=mostOpposingPair(paired.theta[1]);assert.deepEqual(paired.input,Array.from({length:5},(_,i)=>pair.features.includes(i)?1:0));await verifyBinding(page,`${width}px collision probe`);
   await root(page).locator('.lr-custom-probe>summary').click();const slider=root(page).getByRole('slider',{name:'Test input feature A'});await slider.focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');close((await snapshot(page)).input[0],.1);await verifyBinding(page,`${width}px native range`);
   await root(page).locator('.lr-setup>summary').click();await root(page).getByRole('combobox',{name:/Starting seed/}).selectOption('12');assert.equal((await snapshot(page)).updates,0);assert.deepEqual((await snapshot(page)).input,[1,0,0,0,0]);await verifyBinding(page,`${width}px seed reset`);
   await root(page).getByRole('combobox',{name:/Importance from A/}).selectOption('1');await root(page).getByRole('button',{name:'Step 64',exact:true}).click();await verifyBinding(page,`${width}px equal-importance setup`);
   await root(page).getByRole('button',{name:'Resume teaching',exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector('[data-testid="learned-representation"]')?.getAttribute('data-updates'))>=128);await root(page).getByRole('button',{name:'Pause',exact:true}).click();
   const frozen=await snapshot(page);await page.waitForTimeout(150);assert.deepEqual(await snapshot(page),frozen);await verifyBinding(page,`${width}px pause freezes actual weights`);
   if(width<600){await root(page).locator('.lr-geometry>summary').click();const choices=root(page).getByRole('group',{name:'Choose model to view'});await choices.getByRole('button',{name:'Dense · 100% present',exact:true}).click();assert.ok(await root(page).locator('.lr-dense').isVisible());assert.ok(!await root(page).locator('.lr-sparse').isVisible());await choices.getByRole('button',{name:'Sparse · 5% present',exact:true}).click();assert.ok(await root(page).locator('.lr-sparse').isVisible());}
   await noOverflow(page,width);assert.equal(await page.evaluate(key=>localStorage.getItem(key),LEARNING_KEY),null,'Exploration must not grant credit');
   await root(page).getByRole('button',{name:'Reset',exact:true}).click();await verifyBinding(page,`${width}px explicit reset`);
   await root(page).locator('.lr-setup>summary').click();
   const geometry=root(page).locator('.lr-geometry');if(await geometry.getAttribute('open')!==null)await geometry.locator(':scope>summary').click();
   await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`${output}/initial-${width}.png`});
   checks.push(`${width}px: no automatic run, pause, native controls, setup reset, local progress boundary and document fit`);
  }finally{await context.close();}
 }
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET'||u.origin!==new URL(base).origin||u.pathname.startsWith('/api/'))return route.abort();return route.continue();});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto(`${base}#/learn/superposition`);await root(page).waitFor();
  await root(page).getByRole('button',{name:'Teach the machine',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-testid="learned-representation"]')?.getAttribute('data-updates')==='6000',null,{timeout:45000});
  const final=await verifyBinding(page,'Full 6000-update pair');assert.equal(final.running,false);assert.ok(await root(page).getByRole('button',{name:'Step 64',exact:true}).isDisabled());await page.waitForTimeout(120);assert.deepEqual(await snapshot(page),final);
  await root(page).getByRole('button',{name:'Probe E alone',exact:true}).click();await verifyBinding(page,'Preserved seed-1 missed E');const sparseE=probeDecomposition(final.theta[1],[0,0,0,0,1]);assert.ok(sparseE.output[4]<.1,'Default seed failure must remain visible');
  await root(page).getByRole('button',{name:'Probe most opposing pair',exact:false}).click();const probeState=await verifyBinding(page,'Actual trained collision');const collision=probeDecomposition(probeState.theta[1],probeState.input);assert.ok(collision.weightedLoss>.5,'Default trained opposing pair should expose collision');
  await root(page).locator('.lr-diagnostics>summary').click();const diagnostic=root(page).locator('.lr-diagnostic-table');const sparse=summarize(replay(1,.7,6000)[1]);const rows=await diagnostic.locator('tbody tr').allTextContents();assert.equal(rows.length,5);assert.match(rows[4],new RegExp(sparse.heldout.per[4].activeMse!.toFixed(4).replace('.','\\.')));
  await root(page).getByText('How many held-out examples contain a collision?',{exact:true}).click();assert.deepEqual(await root(page).locator('.lr-count-table tbody tr td:nth-child(2)').allTextContents(),['3,149','848','97','2','0','0']);
  await root(page).getByText('Trace the readout: self, interference, bias, ReLU',{exact:true}).click();await root(page).getByRole('combobox',{name:/Output to inspect/}).selectOption('2');const expected=probeDecomposition(probeState.theta[1],probeState.input).rows[2];const rendered=(await root(page).locator('.lr-arithmetic dd').allTextContents()).map(v=>Number(v.replace('−','-')));[expected.self,expected.interference,expected.bias,expected.pre,expected.output,probeState.input[2]].forEach((v,i)=>close(rendered[i],v,.000501));
  await page.screenshot({path:`${output}/trained-desktop.png`,fullPage:true});
  await page.locator('#nw-chapter-picker').selectOption('dictionary');await page.locator('.dl-lab').waitFor();assert.equal(await root(page).count(),0);await page.locator('#nw-chapter-picker').selectOption('superposition');await root(page).waitFor();assert.equal((await snapshot(page)).updates,0,'Chapter re-entry creates fresh memory-only runs');
  checks.push('Complete cap, retained missed feature, actual collision, conditional diagnostics, counts, signed decomposition and route lifecycle');
 }finally{await context.close();}
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(writes,[]);
 await writeFile(`${output}/results.json`,JSON.stringify({base,checks,errors,external,writes,limits:'Isolated desktop Chromium with responsive widths; no physical-device or learning-efficacy claim.'},null,2)+'\n');
 console.log(JSON.stringify({passed:checks.length,errors,external,writes,output},null,2));
}finally{await browser.close();}
