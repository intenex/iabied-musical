/** Manual, isolated local acceptance for the guided color calculation. No hosted job. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,forward,type Network} from '../../src/observatory/neural/model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/twentysixth-neural-audit/signal';
const origin=new URL(base).origin,records:unknown[]=[],errors:string[]=[],blocked:string[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function open(width:number,motion:'reduce'|'no-preference'='reduce'){
  const context=await browser.newContext({viewport:{width,height:width===375?667:width>760?1000:844},reducedMotion:motion});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||request.method()!=='GET'){blocked.push(request.url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(`${base}#/learn/network`);await page.locator('.nshape-story').waitFor();await page.getByRole('button',{name:'Open the free-position walkthrough →',exact:true}).click();await page.locator('.ns-point').waitFor();await page.evaluate(()=>document.fonts.ready);return {context,page};
}
async function check(page:Page){
  const root=page.locator('.nb-workbench'),story=page.locator('.ns-story'),network=JSON.parse(await root.getAttribute('data-network')??'{}') as Network,point=JSON.parse(await root.getAttribute('data-point')??'[]') as [number,number],selected=Number(await root.getAttribute('data-selected'));
  const f=forward(network,...point),omitted=await story.getAttribute('data-omitted')==='true',shown=forward(network,...point,omitted?selected:-1);
  for(const [attr,value] of [['data-sum',f.z[selected]],['data-signal',f.h[selected]],['data-contribution',f.h[selected]*network.v[selected]],['data-full-output',f.p],['data-shown-output',shown.p]] as const)assert(Math.abs(Number(await story.getAttribute(attr))-value)<1e-12,attr);
  const p=shown.p*100;assert.equal(await story.locator('.ns-color>output').getAttribute('aria-label'),`Displayed color: ${p.toFixed(1)} percent teal`);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No document overflow');
  return {network,point,selected,p:f.p,shown:shown.p,omitted,step:Number(await story.getAttribute('data-step'))};
}
try{
  for(const width of [1440,768,390,375,320]){
    const {context,page}=await open(width),before=await page.evaluate(()=>JSON.stringify(localStorage)),initial=await check(page);
    assert.deepEqual(initial.network,createNetwork(4,21));assert.deepEqual(initial.point,[.5,-.4]);assert.equal(initial.selected,0);assert.equal(initial.step,0);
    assert.equal(await page.locator('.nb-full-builder').getAttribute('open'),null);assert.equal(await page.getByRole('button',{name:'Previous signal step'}).isDisabled(),true);
    const first=await page.locator('.ns-story').evaluate(e=>Object.fromEntries(['.ns-transport','.ns-point>svg','.ns-live-position','.ns-color'].map(selector=>[selector,e.querySelector(selector)!.getBoundingClientRect().toJSON()])));
    const viewportHeight=page.viewportSize()!.height;
    assert(first['.ns-point>svg'].top<viewportHeight&&first['.ns-color'].top<viewportHeight,'First screen reaches the concrete dot/color task');
    if(width===390)assert(first['.ns-live-position'].top>=0&&first['.ns-live-position'].bottom<=844&&first['.ns-color'].bottom<=844,'Phone shows changing coordinates and their color result together');
    await page.screenshot({path:`${out}/${width}-first.png`});
    const map=page.getByRole('group',{name:/Dot position:/});await map.press('ArrowLeft');await map.press('ArrowUp');let s=await check(page);assert(Math.abs(s.point[0]-.45)<1e-12&&Math.abs(s.point[1]+.35)<1e-12);assert.deepEqual(s.network,initial.network);
    const box=await map.boundingBox();assert(box);await page.mouse.move(box.x+box.width*.15,box.y+box.height*.2);await page.mouse.down();await page.mouse.move(box.x+box.width*.8,box.y+box.height*.7);await page.mouse.up();s=await check(page);assert(Math.abs(s.point[0]-.6)<.02&&Math.abs(s.point[1]+.4)<.02);
    const stages=[];
    for(let stage=1;stage<=4;stage++){
      await page.getByRole('button',{name:'Next step →',exact:true}).click();s=await check(page);assert.equal(s.step,stage);stages.push(s.step);
      if(width<=760){
        await page.waitForFunction(()=>{const r=document.querySelector('.ns-transport')!.getBoundingClientRect();return r.top>=0&&r.top<30;});
        const frame=await page.locator('.ns-story').evaluate(e=>({transport:e.querySelector('.ns-transport')!.getBoundingClientRect().toJSON(),detail:e.querySelector('.ns-detail')!.getBoundingClientRect().toJSON()}));
        assert(frame.detail.top>=frame.transport.bottom&&frame.detail.top-frame.transport.bottom<20,'Next action sits directly beside current calculation');
        assert(frame.detail.bottom<=viewportHeight,`${width}px step ${stage+1}: entire calculation and transport visible together`);
      }
      if(stage===2){const curve=page.locator('.ns-bending>svg');assert(await curve.isVisible());assert((await curve.getAttribute('aria-label'))?.includes('Smooth tanh bend'));}
      if(width===390||width===1440)await page.locator('.ns-story').screenshot({path:`${out}/${width}-step-${stage+1}.png`});
    }
    for(let selected=0;selected<4;selected++){
      await page.getByRole('button',{name:`Follow calculation ${selected+1}`,exact:true}).click();const full=await check(page);assert.equal(full.selected,selected);
      await page.getByRole('button',{name:`Leave out calculation ${selected+1}`,exact:true}).click();const omitted=await check(page);assert(omitted.omitted);assert.equal(omitted.shown,forward(full.network,...full.point,selected).p);assert.deepEqual(omitted.network,full.network);assert.deepEqual(omitted.point,full.point);
      await page.getByRole('button',{name:`Restore calculation ${selected+1}`,exact:true}).click();const restored=await check(page);assert(!restored.omitted);assert.equal(restored.shown,full.p);
    }
    await page.getByRole('button',{name:'Previous signal step',exact:true}).click();assert.equal((await check(page)).step,3);
    await page.getByRole('button',{name:'Step calculation',exact:true}).click();assert.equal((await check(page)).step,4);assert.equal(await page.locator('.ns-story').getAttribute('data-playing'),'false');
    await page.locator('.nb-full-builder>summary').click();await page.getByRole('group',{name:'Build a hidden layer',exact:true}).getByRole('button',{name:'6',exact:true}).click();s=await check(page);assert.deepEqual(s.network,createNetwork(6,21));assert.equal(await page.locator('.ns-route button').count(),6);
    for(const button of await page.locator('.ns-route button').all()){const bounds=await button.boundingBox();assert(bounds&&bounds.width>=44&&bounds.height>=44,`Calculation target is at least 44px at ${width}`);}
    await page.getByRole('button',{name:'Off · straight',exact:true}).click();await page.getByRole('button',{name:'Previous signal step',exact:true}).click();await page.getByRole('button',{name:'Previous signal step',exact:true}).click();assert.equal((await check(page)).step,2);assert((await page.locator('.ns-instruction').innerText()).includes('bend switched off'));
    await page.getByRole('button',{name:'Reset',exact:true}).click();s=await check(page);assert.deepEqual(s.network,initial.network);assert.deepEqual(s.point,initial.point);
    assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before,'No progress or user-storage writes');records.push({width,first,stages,exactNumbers:true,arrowAndPointer:true,allOmissionsRestored:true,sixAccessibleTargets:true,straightMode:true,storage:'unchanged'});await context.close();
  }
  const {context,page}=await open(1440,'no-preference');const initial=await check(page);await page.getByRole('button',{name:'Watch calculation',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.ns-story')?.getAttribute('data-step')==='1');await page.getByRole('button',{name:'Pause',exact:true}).click();await page.waitForTimeout(2300);assert.equal((await check(page)).step,1);assert.deepEqual((await check(page)).network,initial.network);
  await page.getByRole('button',{name:'Watch calculation',exact:true}).click();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForFunction(()=>document.querySelector('.ns-story')?.getAttribute('data-playing')==='false');const paused=(await check(page)).step;await page.waitForTimeout(2300);assert.equal((await check(page)).step,paused);records.push({animation:'User-started trace pauses and stops offscreen; model unchanged'});await context.close();
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);console.log(JSON.stringify({status:'passed',records:records.length,errors,blocked,out}));
}catch(error){await writeFile(`${out}/failure.json`,JSON.stringify({error:String(error),records,errors,blocked},null,2));throw error;}
finally{await browser.close();await writeFile(`${out}/report.json`,JSON.stringify({base,records,errors,blocked,paidCalls:0},null,2));}
