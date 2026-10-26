/** Manual local verification: exact decoder trace, reversible omissions and accessible layouts. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createDictionary,dictionaryData,dictionaryForward,trainDictionary,type DictionaryModel,type Vec3} from '../../src/observatory/neural/dictionary-model.ts';
import {dictionaryRebuildPosition,dictionaryRoomProject,type DictionaryRoomView} from '../../src/observatory/neural/dictionary-rebuild-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/twentyfifth-neural-audit/rebuild';
const origin=new URL(base).origin,errors:string[]=[],blocked:string[]=[],records:unknown[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const data=dictionaryData();
const close=(a:number,b:number)=>assert(Math.abs(a-b)<1e-12,`${a} != ${b}`);
async function check(page:Page,model:DictionaryModel,sample:number){
 const root=page.locator('.dr-rebuild'),get=async(key:string)=>JSON.parse(await root.getAttribute(`data-${key}`)??'null');
 const f=dictionaryForward(model,data.heldout[sample].h),step=Number(await root.getAttribute('data-step')),omitted=await root.getAttribute('data-omitted');
 assert.deepEqual(await get('input'),data.heldout[sample].h);assert.deepEqual(await get('strengths'),f.z);assert.deepEqual(await get('bias'),model.decoderBias);assert.deepEqual(await get('original'),f.reconstructed);
 const contributions=model.decoder.map((v,j)=>v.map(n=>n*f.z[j]));assert.deepEqual(await get('contributions'),JSON.parse(JSON.stringify(contributions)));
 const path:Vec3[]=[[...model.decoderBias]];
 for(let j=0;j<6;j++)path.push(path[j].map((n,k)=>n+(omitted===String(j)?0:contributions[j][k])) as Vec3);
 const rebuilt=path[6],progress=Number(await root.getAttribute('data-progress')),current=dictionaryRebuildPosition(path,progress);
 assert.deepEqual(await get('current'),current);assert.deepEqual(await get('rebuilt'),rebuilt);
 close(Number(await root.getAttribute('data-original-error')),data.heldout[sample].h.reduce((sum,n,k)=>sum+(n-f.reconstructed[k])**2/3,0));
 close(Number(await root.getAttribute('data-rebuilt-error')),data.heldout[sample].h.reduce((sum,n,k)=>sum+(n-rebuilt[k])**2/3,0));
 const input=data.heldout[sample].h,target=page.locator('.dr-target'),extent=Number(await root.getAttribute('data-extent')),view=await root.getAttribute('data-view') as DictionaryRoomView;
 const projected=dictionaryRoomProject(input,extent,view),drawn=dictionaryRoomProject(current,extent,view);
 close(Number(await target.getAttribute('cx')),projected[0]);close(Number(await target.getAttribute('cy')),projected[1]);
 const result=(await page.locator('.dr-result').getAttribute('transform'))!.match(/translate\(([^,]+),([^\)]+)\)/)!;
 close(Number(result[1]),drawn[0]);close(Number(result[2]),drawn[1]);
 assert.equal(await page.locator('.dr-room-axis').count(),3,'All three coordinates are drawn');
 assert.equal(await page.locator('.dr-block-grid button').count(),6,'All six learned moves remain inspectable');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return {step,progress,omitted,current,rebuilt};
}
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(u.origin!==origin||u.pathname.startsWith('/api/')||r.method()!=='GET'){blocked.push(r.url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/learn/dictionary');await page.locator('.dr-rebuild').waitFor();await page.evaluate(()=>document.fonts.ready);
  const initialStorage=await page.evaluate(()=>JSON.stringify(localStorage));
  let model=createDictionary(),sample=3;await check(page,model,sample);
  assert.equal(await page.locator('.dl-deep-inspection').getAttribute('open'),null,'Expert inspection begins folded');
  assert.equal(await page.locator('.dr-exact').getAttribute('open'),null,'Exact arithmetic begins folded');
  await page.screenshot({path:`${out}/${width}-first.png`});
  for(let step=1;step<=8;step++){await page.getByRole('button',{name:'Step →',exact:true}).click();assert.equal((await check(page,model,sample)).step,step);}
  await page.getByRole('button',{name:'View reconstruction room from the right',exact:true}).click();await check(page,model,sample);
  await page.getByRole('button',{name:'View reconstruction room from the left',exact:true}).click();await check(page,model,sample);
  const beforeDisclosure=await check(page,model,sample);await page.locator('.dr-exact>summary').click();await check(page,model,sample);await page.locator('.dr-exact>summary').click();assert.deepEqual(await check(page,model,sample),beforeDisclosure,'Folding exact arithmetic preserves the current reconstruction');
  const startUpdates=await page.locator('.dl-lab').getAttribute('data-updates');
  const unchangedTarget=await page.locator('.dr-target').getAttribute('cx');
  const omissions=[];
  for(let j=0;j<6;j++){
   await page.getByRole('button',{name:new RegExp(`^Select rebuilding block ${j+1},`)}).click();
   await page.getByRole('button',{name:`Leave out block ${j+1}`,exact:true}).click();const omitted=await check(page,model,sample);assert.equal(omitted.omitted,String(j));
   assert.equal(await page.locator('.dr-target').getAttribute('cx'),unchangedTarget,'Omitting a block preserves the plot scale and target');
   assert.equal(await page.locator('.dl-lab').getAttribute('data-updates'),startUpdates,'Omission supplies no training updates');
   omissions.push(omitted);
   await page.getByRole('button',{name:`Restore block ${j+1}`,exact:true}).click();assert.equal((await check(page,model,sample)).omitted,'none');
  }
  await page.getByRole('button',{name:'100 updates',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.dr-rebuild')?.getAttribute('data-step')==='8');model=trainDictionary(model,data.train,.035,0,100).model;assert.equal((await check(page,model,sample)).step,8,'Changed weights leave the trained reconstruction visible');
  await page.getByRole('button',{name:'Show full rebuild',exact:true}).click();assert.equal((await check(page,model,sample)).step,8,'Reduced motion reveals the final calculation without timed animation');
  await page.getByRole('button',{name:'Next rebuild input',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.dr-rebuild')?.getAttribute('data-step')==='8');sample=4;assert.equal((await check(page,model,sample)).step,8);await page.getByRole('button',{name:'Previous rebuild input',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.dr-rebuild')?.getAttribute('data-step')==='8');sample=3;await check(page,model,sample);
  await page.getByRole('button',{name:'Show full rebuild',exact:true}).click();
  await page.getByRole('button',{name:/^Select rebuilding block 3,/}).focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Leave out block 3',exact:true}).click();await check(page,model,sample);
  await page.locator('.dr-rebuild').screenshot({path:`${out}/${width}-omit.png`});
  for(const selector of ['.dr-sample button','.dr-transport button','.dr-block-grid button','.dr-intervention button'])for(const box of await page.locator(selector).evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON())))assert(box.height>=44,`${selector} is at least 44px tall`);
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),initialStorage,'Rebuild interaction does not write progress or notebook data');
  records.push({width,steps:9,omissions:omissions.length,exactArithmetic:true,storage:'unchanged'});await context.close();
 }
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 await context.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin&&!u.pathname.startsWith('/api/')&&r.request().method()==='GET'?r.continue():r.abort();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#/learn/dictionary');await page.getByRole('button',{name:'Watch rebuild',exact:true}).click();
 await page.waitForFunction(()=>Number(document.querySelector('.dr-rebuild')?.getAttribute('data-progress'))>4.2);
 await page.getByRole('button',{name:'Pause rebuild',exact:true}).click();const paused=await check(page,createDictionary(),3);
 assert(paused.progress>4&&paused.progress<8,'Pause stops part way through the real path');await page.waitForTimeout(350);
 assert.equal(Number(await page.locator('.dr-rebuild').getAttribute('data-progress')),paused.progress,'Pause holds the same fractional sum');
 await page.getByRole('button',{name:'Resume rebuild',exact:true}).click();await page.waitForTimeout(180);assert(Number(await page.locator('.dr-rebuild').getAttribute('data-progress'))>paused.progress,'Resume continues from its held position');
 await page.locator('.dl-experiments').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.dr-rebuild')?.getAttribute('data-playing')==='false');
 const offscreen=Number(await page.locator('.dr-rebuild').getAttribute('data-progress'));await page.waitForTimeout(250);assert.equal(Number(await page.locator('.dr-rebuild').getAttribute('data-progress')),offscreen,'Offscreen reconstruction stops');
 await page.getByRole('button',{name:'Resume rebuild',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.dr-rebuild')?.getAttribute('data-step')==='8');await page.waitForTimeout(850);assert.equal(await page.locator('.dr-rebuild').getAttribute('data-step'),'8','Replay ends and stays finished');await check(page,createDictionary(),3);await context.close();
 const live=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 await live.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin&&!u.pathname.startsWith('/api/')&&r.request().method()==='GET'?r.continue():r.abort();});
 const livePage=await live.newPage();livePage.on('pageerror',e=>errors.push(e.message));
 await livePage.goto(base+'#/learn/dictionary');await livePage.getByRole('button',{name:'Watch rebuild',exact:true}).click();
 await livePage.waitForFunction(()=>Number(document.querySelector('.dr-rebuild')?.getAttribute('data-step'))>=1);
 await livePage.emulateMedia({reducedMotion:'reduce'});await livePage.getByRole('button',{name:'Show full rebuild',exact:true}).waitFor();
 const frozen=await livePage.locator('.dr-rebuild').getAttribute('data-step');await livePage.waitForTimeout(1700);
 assert.equal(await livePage.locator('.dr-rebuild').getAttribute('data-step'),frozen,'Enabling reduced motion pauses an active trace');
 await live.close();
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);await writeFile(`${out}/report.json`,JSON.stringify({base,records,finiteReplay:true,continuousPauseResume:true,offscreenPause:true,liveReducedMotion:true,errors,blocked},null,2));console.log(JSON.stringify({viewports:records.length,exactTraceSteps:27,omissionCases:18,finiteReplay:true,continuousPauseResume:true,offscreenPause:true,liveReducedMotion:true,errors,blocked,out}));
}finally{await browser.close();}
