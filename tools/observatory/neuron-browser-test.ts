/** Manual local UI verification. No provider, hosted job or user browser. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/twelfth-neuron';
const origin=new URL(base).origin,errors:string[]=[],blocked:string[]=[],records:unknown[]=[];
const labels=['Input 1','Input 2','Weight 1','Weight 2','Bias'];
const mins=[-1,-1,-3,-3,-2],maxs=[1,1,3,3,2];
const f=(v:number,d=2)=>(Math.abs(v)<.5*10**-d?0:v).toFixed(d).replace('-','−');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function check(page:Page){
  const values=JSON.parse(await page.locator('.nn-workbench').getAttribute('data-values')??'[]') as number[];
  const total=values[0]*values[2]+values[1]*values[3]+values[4],output=1/(1+Math.exp(-Math.max(-30,Math.min(30,total))));
  assert.equal(await page.locator('.nn-soma>output').innerText(),f(total,3));
  assert.equal(await page.locator('.nn-output-lens>output').innerText(),`${Math.round(output*100)}%`);
  const point=page.locator('.nn-bend-window circle');
  assert(Math.abs(Number(await point.getAttribute('cx'))-(6+(total+8)*5.5))<1e-10);
  assert(Math.abs(Number(await point.getAttribute('cy'))-(57-output*48))<1e-10);
  for(let i=0;i<2;i++){
    const product=values[i]*values[i+2];
    assert.equal(await page.locator('.nn-input>output').nth(i).innerText(),`${product>=0?'+':''}${f(product,3)}`);
    const bar=await page.locator('.nn-signed-track i').nth(i).evaluate(e=>({left:parseFloat((e as HTMLElement).style.left),width:parseFloat((e as HTMLElement).style.width)}));
    assert(Math.abs(bar.left-(50+Math.min(0,product)/6*100))<1e-4);
    assert(Math.abs(bar.width-Math.abs(product)/6*100)<1e-4);
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  return {values,total,output};
}
async function choose(page:Page,index:number){await page.getByRole('combobox',{name:'Choose a neuron control'}).selectOption(String(index));return page.getByRole('slider',{name:labels[index],exact:true});}
try{
 for(const width of [1440,768,390,320]){
  const page=await browser.newPage({viewport:{width,height:width>760?1000:844},reducedMotion:'reduce'});
  await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||request.method()!=='GET'){blocked.push(request.url());return route.abort();}return route.continue();});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}#/learn/neuron`);await page.locator('.nn-workbench').waitFor();await page.evaluate(()=>document.fonts.ready);
  const before=await page.evaluate(()=>JSON.stringify(localStorage));
  const first=await page.locator('.nn-workbench').evaluate(e=>Object.fromEntries(['.nn-mechanism','.nn-range-label input','.nn-bend-window'].map(s=>[s,e.querySelector(s)!.getBoundingClientRect().toJSON()])));
  for(const rect of Object.values(first)){assert(rect.top>=0&&rect.bottom<=page.viewportSize()!.height,`${width} initial mechanism/control visible ${JSON.stringify(first)}`);}
  assert.deepEqual((await check(page)).values,[.75,.35,1.7,-1.2,-.15]);
  await page.screenshot({path:`${out}/${width}-first-final.png`});
  const cases=[];
  for(let i=0;i<5;i++){
    const slider=await choose(page,i);
    await slider.press('Home');assert.equal(Number(await slider.inputValue()),mins[i]);cases.push(await check(page));
    await slider.press('End');assert.equal(Number(await slider.inputValue()),maxs[i]);cases.push(await check(page));
    await slider.press('ArrowLeft');assert.equal(Number(await slider.inputValue()),maxs[i]-.05);cases.push(await check(page));
    await page.getByRole('button',{name:'Reset',exact:true}).click();
  }
  // Two native keyboard routes to a half-strength output: zero signals, or opposing weights.
  for(const [i,count] of [[0,20],[1,20],[4,40]]){const slider=await choose(page,i);await slider.press('Home');for(let j=0;j<count;j++)await slider.press('ArrowRight');}
  assert.equal((await check(page)).output,.5);
  for(const [i,value] of [[0,1],[1,1],[2,3],[3,-3]]){const slider=await choose(page,i);await slider.press(value<0?'Home':'End');}
  assert.equal((await check(page)).output,.5);
  await page.locator('.nn-trace>summary').click();
  for(const name of ['Multiply','Add','Bend','Output']){await page.getByRole('button',{name:new RegExp(name)}).click();await check(page);}
  await page.locator('.nn-workbench').screenshot({path:`${out}/${width}-trace-final.png`});
  await page.clock.install();await page.getByRole('button',{name:'Trace signal',exact:true}).click();
  await page.clock.fastForward(2700);assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'1');
  await page.getByRole('button',{name:'Pause trace',exact:true}).click();await page.clock.fastForward(10000);assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'1');
  await page.getByRole('button',{name:'Trace signal',exact:true}).click();await page.locator('.nn-trace>summary').click();await page.getByRole('button',{name:'Trace signal',exact:true,includeHidden:true}).waitFor({state:'attached'});await page.clock.fastForward(10000);assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'0');
  await page.locator('.nn-trace>summary').click();await page.getByRole('button',{name:'Trace signal',exact:true}).click();
  for(let i=0;i<4;i++)await page.clock.fastForward(2700);
  assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'3');assert(await page.getByRole('button',{name:'Trace signal',exact:true}).isVisible());
  await page.getByRole('button',{name:'Reset',exact:true}).click();assert.deepEqual((await check(page)).values,[.75,.35,1.7,-1.2,-.15]);
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before,'Browsing or manipulating a neuron must not award progress');
  records.push({width,first,cases,cancellation:'two native keyboard cancellations',playback:'explicit start, pause, disclosure close, final stop',storage:'unchanged'});
  await page.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(`${out}/browser-report.json`,JSON.stringify({base,records,errors,blocked},null,2));
 console.log(JSON.stringify({viewports:records.length,nativeParameterCases:60,errors,blocked,out}));
}finally{await browser.close();}
