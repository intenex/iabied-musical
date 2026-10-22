/** Manual local-only topology acceptance. No hosted job or model-provider requests. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {forward,type Network} from '../../src/observatory/neural/model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/twentieth-network-topology';
const origin=new URL(base).origin,checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
await mkdir(out,{recursive:true});
async function localPage(width:number,motion:'reduce'|'no-preference'='reduce'){
  const context=await browser.newContext({viewport:{width,height:width>760?1000:844},reducedMotion:motion});
  await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(u.origin!==origin||r.method()!=='GET'||u.pathname.startsWith('/api/')){blocked.push(r.url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.stack??e.message));
  await page.goto(`${base}#/learn/network`);await page.locator('.nb-workbench').waitFor();await page.locator('.nb-full-builder>summary').click();await page.locator('.nb-topology').waitFor();await page.evaluate(()=>document.fonts.ready);await page.locator('.nb-console').scrollIntoViewIfNeeded();
  return {context,page};
}
async function calculated(page:Page){
  const root=page.locator('.nb-workbench'),network=JSON.parse(await root.getAttribute('data-network')??'{}') as Network,point=JSON.parse(await root.getAttribute('data-point')??'[]') as [number,number],f=forward(network,...point);
  assert.equal(await page.locator('.nb-topology-neuron').count(),network.w.length);
  assert.equal(await page.locator('.nb-topology-wires path').count(),network.w.length*3);
  for(let j=0;j<network.w.length;j++){
    assert(Math.abs(Number(await page.locator('.nb-topology-neuron').nth(j).getAttribute('data-activation'))-f.h[j])<1e-12);
    for(let i=0;i<2;i++)assert.equal(Number(await page.locator(`[data-route="input-${i}-hidden-${j}"]`).getAttribute('data-weight')),network.w[j][i]);
    const edge=page.locator(`[data-route="hidden-${j}-output"]`);
    assert.equal(Number(await edge.getAttribute('data-weight')),network.v[j]);assert(Math.abs(Number(await edge.getAttribute('data-contribution'))-f.h[j]*network.v[j])<1e-12);
  }
  assert(Math.abs(Number(await root.getAttribute('data-output'))-f.p)<1e-12);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No document overflow');
  return {network,point,f};
}
try{
  for(const width of (process.env.OBSERVATORY_QA_WIDTH?[Number(process.env.OBSERVATORY_QA_WIDTH)]:[1440,768,390,320])){
    const {context,page}=await localPage(width);
    const initial=await calculated(page);
    const first=await page.locator('.nb-workbench').evaluate(e=>Object.fromEntries(['.nb-mechanism','.nb-tuner input','.nb-field'].map(selector=>[selector,e.querySelector(selector)!.getBoundingClientRect().toJSON()])));
    await page.screenshot({path:`${out}/${width}-first.png`});
    if(width<=760)for(const bounds of Object.values(first))assert(bounds.top>=0&&bounds.bottom<=844,`${width}px opened builder shows topology, map and slider: ${JSON.stringify(first)}`);
    for(const size of [1,2,4,6]){
      await page.getByRole('group',{name:'Build a hidden layer',exact:true}).getByRole('button',{name:String(size),exact:true}).click();await calculated(page);
      const nodes=page.locator('.nb-topology-neuron');
      for(let i=0;i<size;i++){
        const b=await nodes.nth(i).boundingBox();assert(b&&b.width>=44&&b.height>=44);if(i){const prev=await nodes.nth(i-1).boundingBox();assert(prev&&prev.y+prev.height<=b.y+1,'Node controls do not overlap');}
        assert.equal(await nodes.nth(i).locator('.nb-neuron-tile rect').count(),144,'Every tile samples the actual response field');
        assert(await nodes.nth(i).evaluate(button=>{const bounds=button.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(button.querySelector('strong')!);const text=range.getBoundingClientRect();return text.left>=bounds.left&&text.right<=bounds.right&&text.top>=bounds.top&&text.bottom<=bounds.bottom;}),'The rendered activation text fits within its native button');
      }
      await nodes.last().focus();await page.keyboard.press('Space');assert.equal(await page.locator('.nb-workbench').getAttribute('data-selected'),String(size-1));assert.equal(await nodes.last().getAttribute('aria-pressed'),'true');
      assert((await page.getByRole('combobox',{name:'Choose a network control'}).innerText()).includes(`h${size} · weight from x`));
    }
    await page.getByRole('combobox',{name:'Choose a network control'}).selectOption('out');
    const slider=page.locator('.nb-tuner input');await slider.focus();await page.keyboard.press('Home');for(let i=0;i<80;i++)await page.keyboard.press('ArrowRight');
    const zero=await calculated(page);assert.equal(zero.network.v[5],0);assert.equal(await page.locator('[data-route="hidden-5-output"]').getAttribute('data-zero'),'true');assert.equal(await page.locator('[data-route="hidden-5-output"]').getAttribute('stroke-dasharray'),'3 5');
    await page.locator('.nb-topology').scrollIntoViewIfNeeded();
    await page.getByRole('button',{name:'Step signal',exact:true}).click();assert.equal(await page.locator('.nb-topology').getAttribute('data-phase'),'0');assert.equal(await page.locator('.nb-topology').getAttribute('data-playing'),'false');
    await page.getByRole('button',{name:'Step signal',exact:true}).click();assert.equal(await page.locator('.nb-topology').getAttribute('data-phase'),'1');
    const after=await calculated(page);assert.deepEqual(after.network,zero.network);assert.deepEqual(after.point,zero.point);
    checks.push({width,first,initialOutput:initial.f.p,sizes:[1,2,4,6],zeroWeight:true,nativeSelection:true,reducedMotionManual:true});await context.close();
  }
  const {context,page}=await localPage(1440,'no-preference');
  await page.getByRole('button',{name:'Trace signal',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.nb-topology')?.getAttribute('data-phase')==='1');
  await page.getByRole('button',{name:'Pause trace',exact:true}).click();await page.waitForTimeout(1600);assert.equal(await page.locator('.nb-topology').getAttribute('data-phase'),'1');
  await page.getByRole('button',{name:'Resume trace',exact:true}).click();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForFunction(()=>document.querySelector('.nb-topology')?.getAttribute('data-playing')==='false');
  const phase=await page.locator('.nb-topology').getAttribute('data-phase');await page.waitForTimeout(1600);assert.equal(await page.locator('.nb-topology').getAttribute('data-phase'),phase);checks.push({animation:'Actual forward-pass phases pause, resume and stop offscreen without model updates'});await context.close();
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  console.log(JSON.stringify({status:'passed',checks:checks.length,errors,blocked,out}));
}catch(error){await writeFile(`${out}/failure.json`,JSON.stringify({error:String(error),checks,errors,blocked},null,2));throw error;}
finally{await browser.close();await writeFile(`${out}/report.json`,JSON.stringify({base,checks,errors,blocked,paidCalls:0},null,2));}
