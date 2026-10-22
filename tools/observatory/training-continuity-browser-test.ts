/** Manual local regression for the mobile teaching composition. Full model/grid checks remain in training-parts-browser-test.ts. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,dataset,forward,trainStep,type Task} from '../../src/observatory/neural/model.ts';
const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const out=process.env.TRAINING_QA_OUT??'out/observatory-qa/thirtythird-training-build';
const errors:string[]=[],blocked:string[]=[],receipts:unknown[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const close=(actual:number,expected:number,label:string)=>assert(Math.abs(actual-expected)<1e-11,`${label}: ${actual} != ${expected}`);
async function state(page:Page){return page.locator('.nt-training').evaluate(el=>({task:el.getAttribute('data-task') as Task,width:Number(el.getAttribute('data-width')),step:Number(el.getAttribute('data-step')),linear:el.getAttribute('data-linear')==='true',rate:Number(el.getAttribute('data-rate'))}));}
async function verify(page:Page){
  const s=await state(page);let n=createNetwork(s.width,21,s.linear);for(let i=0;i<s.step;i++)n=trainStep(n,dataset(s.task,'train',64),s.rate);
  const v=await page.locator('.nt-continuity').evaluate(el=>Object.fromEntries(['selected','x','y','piece','other','total','probability'].map(k=>[k,Number(el.getAttribute(`data-${k}`))])) as Record<'selected'|'x'|'y'|'piece'|'other'|'total'|'probability',number>);
  const f=forward(n,v.x,v.y),piece=f.h[v.selected]*n.v[v.selected];close(v.piece,piece,'Selected piece from current trained weights');close(v.total,f.logit,'Real combined total');close(v.probability,f.p,'Real final score');close(v.piece+v.other,v.total,'Selected piece plus every other contribution');
  const full=await page.locator('.nt-piece-combination').evaluate(el=>Object.fromEntries(['piece','other','total','probability'].map(k=>[k,Number(el.getAttribute(`data-${k}`))])));
  for(const key of ['piece','other','total','probability'] as const)close(v[key],full[key],`Compact/full agreement: ${key}`);
  const selectedCells=await page.locator('.nt-continuity .nt-piece-map rect').evaluateAll(es=>es.map(e=>e.getAttribute('data-value')));
  assert.deepEqual(selectedCells,await page.locator('.nt-parts .nt-piece').nth(v.selected).locator('.nt-piece-map rect').evaluateAll(es=>es.map(e=>e.getAttribute('data-value'))),'Compact piece is exactly the current selected full-size piece');
  const outputCells=await page.locator('.nt-focus-prediction>rect').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value'))));
  assert.equal(outputCells.length,676);for(const index of [0,25,338,675])close(outputCells[index],forward(n,(index%26+.5)/13-1,1-(Math.floor(index/26)+.5)/13).p,`Current prediction field ${index}`);
  assert.equal(await page.locator('.nt-focus-result strong').textContent(),`${Math.round(f.p*100)}%`);
  assert.deepEqual(await page.locator('.nt-continuity svg>g:last-child').evaluateAll(es=>es.map(e=>e.getAttribute('transform'))),Array(2).fill(`translate(${(v.x+1)*50},${(1-v.y)*50})`),'Both maps share the exact crosshair');
  return {...s,...v,outputHash:createHash('sha256').update(outputCells.join(',')).digest('hex'),pieceHash:createHash('sha256').update(selectedCells.join(',')).digest('hex')};
}
async function together(page:Page,width:number){
  await page.locator('.nt-live-console').evaluate(el=>el.scrollIntoView({block:'start'}));
  const selectors=width<=900?['.nt-transport','.nt-focus-fields','.nt-focus-calculation']:['.nt-transport','.nt-training .nw-map','.nt-parts .nt-piece-grid','.nt-piece-sum','.nt-conversion-score'];
  const boxes=await Promise.all(selectors.map(async selector=>({selector,box:await page.locator(selector).last().boundingBox()})));
  assert(boxes.every(({box})=>box&&box.y>=0&&box.y+box.height<=page.viewportSize()!.height),`Causal path separated at ${width}: ${JSON.stringify(boxes)}`);
  const size=await page.evaluate(()=>({body:document.body.scrollWidth,doc:document.documentElement.scrollWidth}));assert(size.body<=width+1&&size.doc<=width+1);
  return {boxes,size};
}
let failure:string|undefined,page:Page|undefined;
try{
 for(const width of [1440,768,390,320])for(const motion of ['reduce','no-preference'] as const){
  const context=await browser.newContext({viewport:{width,height:width>900?1080:844},reducedMotion:motion,serviceWorkers:'block'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==new URL(base).origin||u.pathname.startsWith('/api/')||route.request().method()!=='GET'){blocked.push(u.pathname);return route.abort();}return route.continue();});
  page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}#/learn/training`);await page.locator('.nt-training').waitFor();await page.evaluate(()=>document.fonts.ready);
  const train=page.getByRole('button',{name:/Train the network/}),initial=await verify(page);assert.equal(initial.step,0);
  if(width<=900){assert.equal(await page.locator('.nw-training-grid').isVisible(),false);await page.locator('.nt-live-console').evaluate(el=>el.scrollIntoView({block:'start'}));}
  const opening=await together(page,width);
  if(motion==='reduce'&&(width===390||width===320))await page.screenshot({path:`${out}/initial-${width}.png`});
  await train.click();
  if(motion==='no-preference'){await page.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>=30);await page.locator('.nt-transport').getByRole('button',{name:/Pause training/}).click();}
  const trained=await verify(page);assert(trained.step>0);assert.notEqual(trained.outputHash,initial.outputHash);assert.notEqual(trained.pieceHash,initial.pieceHash);
  await page.waitForTimeout(180);assert.deepEqual(await state(page),{task:trained.task,width:trained.width,step:trained.step,linear:trained.linear,rate:trained.rate});if(motion==='reduce')assert.equal(trained.step,100);
  const trainedGeometry=await together(page,width);
  if(width<=900){
    // macOS native popup handling is outside this headless harness. Verify native focus
    // and selected-option state here; the full overview's piece buttons are keyboard-tested below.
    const selector=page.getByRole('combobox',{name:'Follow a piece'});await selector.focus();assert(await selector.evaluate(el=>document.activeElement===el));await selector.selectOption('3');
    const selected=await verify(page);assert.equal(selected.selected,3);assert.equal(selected.step,trained.step);assert.equal(selected.outputHash,trained.outputHash);assert.notEqual(selected.pieceHash,trained.pieceHash);
    const map=page.getByRole('group',{name:'Combined prediction map'});await map.focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowUp');const moved=await verify(page);close(moved.x,trained.x-.05,'Keyboard input x');close(moved.y,trained.y+.05,'Keyboard input y');assert.equal(moved.outputHash,trained.outputHash,'Moving input does not train or replace the field');
    const box=await map.boundingBox();assert(box);await map.click({position:{x:box.width*.25,y:box.height*.75}});const tapped=await verify(page);assert(Math.abs(tapped.x+.5)<.03&&Math.abs(tapped.y+.5)<.03);assert.equal(tapped.step,trained.step);
    const dimensions=await selector.boundingBox();assert(dimensions&&dimensions.height>=44&&dimensions.width>=44);
    await page.locator('.nt-full-view-toggle').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.nw-training-grid').isVisible(),true);await page.getByRole('button',{name:'Inspect piece 6',exact:true}).focus();await page.keyboard.press('Enter');assert.equal((await verify(page)).selected,5);
    await page.locator('.nt-full-view-toggle').click();assert.equal(await selector.inputValue(),'5');assert.equal(await page.locator('.nw-training-grid').isVisible(),false);await together(page,width);
  }else{assert.equal(await page.locator('.nt-continuity').isVisible(),false);await page.getByRole('button',{name:'Inspect piece 4',exact:true}).click();await page.locator('.nw-map svg').focus();await page.keyboard.press('ArrowLeft');await verify(page);}
  await page.getByRole('button',{name:'Reset weights',exact:true}).click();const reset=await verify(page);assert.equal(reset.step,0);assert.equal(reset.selected,0);assert.equal(reset.outputHash,initial.outputHash);
  // Parameter reset changes both presentations without stale selection or stale patterns.
  await page.locator('.nt-setup>summary').click();await page.locator('.nw-choice-group').filter({hasText:'Hidden layer size'}).getByRole('button',{name:'2',exact:true}).click();assert.equal((await verify(page)).width,2);await page.getByRole('button',{name:'Off',exact:true}).click();assert.equal((await verify(page)).linear,true);await page.getByRole('button',{name:'One update',exact:true}).click();await verify(page);
  await page.getByRole('button',{name:'On',exact:true}).click();await page.locator('.nw-choice-group').filter({hasText:'Hidden layer size'}).getByRole('button',{name:'6',exact:true}).click();await page.locator('.nt-setup>summary').click();
  await page.getByRole('button',{name:'100 updates',exact:true}).click();await page.getByRole('button',{name:'100 updates',exact:true}).click();await verify(page);await together(page,width);
  if(motion==='reduce'&&(width===1440||width===390||width===320))await page.screenshot({path:`${out}/trained-${width}.png`});
  // The new visible compact scene keeps training alive; leaving all views stops it.
  if(motion==='no-preference'){await train.click();await page.waitForFunction(()=>Number(document.querySelector('.nt-training')?.getAttribute('data-step'))>200);await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(180);const offscreen=await state(page);await page.waitForTimeout(180);assert.deepEqual(await state(page),offscreen);await together(page,width);await page.waitForTimeout(180);assert.deepEqual(await state(page),offscreen,'Returning to the view never restarts training');}
  assert.equal(await page.evaluate(()=>localStorage.length),0);receipts.push({width,motion,initial,trained,opening,trainedGeometry,reset});await context.close();page=undefined;
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
}catch(error){failure=error instanceof Error?error.stack??error.message:String(error);if(page)await page.screenshot({path:`${out}/failure.png`}).catch(()=>{});throw error;}
finally{
 await browser.close();
 const paths=['src/observatory/neural/learning-demos.tsx','src/observatory/neural/TrainingParts.tsx','src/observatory/neural/TrainingContinuity.tsx','src/observatory/neural/training-console.css','src/observatory/neural/model.ts','src/observatory/neural/training-parts-model.ts','tools/observatory/training-continuity-browser-test.ts','tools/observatory/training-parts-browser-test.ts','tools/observatory/training-console-browser-test.ts'];
 const hashes=Object.fromEntries(await Promise.all(paths.map(async path=>[path,createHash('sha256').update(await readFile(path)).digest('hex')])));
 await writeFile(`${out}/receipt.json`,JSON.stringify({base,passed:!failure,receipts,errors,blocked,failure,hashes},null,2));
}
console.log(JSON.stringify({passed:true,cases:receipts.length,out}));
