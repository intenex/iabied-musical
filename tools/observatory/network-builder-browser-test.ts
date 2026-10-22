/** Manual, isolated UI verification. No hosted job, provider or user browser. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,forward,type Network} from '../../src/observatory/neural/model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirteenth-network-build';
const origin=new URL(base).origin,errors:string[]=[],blocked:string[]=[],records:unknown[]=[];
const format=(value:number,places=2)=>(Math.abs(value)<.5*10**-places?0:value).toFixed(places).replace('-','−');
const signed=(value:number,places=3)=>`${value>=0?'+':''}${format(value,places)}`;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function state(page:Page){const root=page.locator('.nb-workbench');return {network:JSON.parse(await root.getAttribute('data-network')??'{}') as Network,point:JSON.parse(await root.getAttribute('data-point')??'[]') as [number,number],selected:Number(await root.getAttribute('data-selected'))};}
async function check(page:Page){
 const s=await state(page),f=forward(s.network,...s.point),own=f.h[s.selected]*s.network.v[s.selected],rest=f.h.reduce((sum,h,i)=>sum+(i===s.selected?0:h*s.network.v[i]),s.network.c);
 assert.equal(await page.locator('.nb-hidden-total b').textContent(),format(f.z[s.selected],3));
 assert.equal(await page.locator('.nb-hidden-value').textContent(),format(f.h[s.selected],3));
 assert.equal(await page.locator('.nb-contribution>b').textContent(),signed(own));
 assert.equal(await page.locator('.nb-other>b').textContent(),signed(rest));
 assert.equal(await page.locator('.nb-logit>output').textContent(),format(f.logit,3));
 assert.equal(await page.locator('.nb-output-core>output').textContent(),`${Math.round(f.p*100)}%`);
 assert(Math.abs(Number(await page.locator('.nb-workbench').getAttribute('data-output'))-f.p)<1e-12);
 const crosshair=await page.locator('.nb-field').first().locator('.nb-crosshair').getAttribute('transform');
 assert.equal(crosshair,`translate(${(s.point[0]+1)*80},${(1-s.point[1])*80})`);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal document overflow');
 return {...s,hidden:f.h,own,rest,logit:f.logit,p:f.p};
}
async function choose(page:Page,id:string){await page.getByRole('combobox',{name:'Choose a network control'}).selectOption(id);return page.locator('.nb-tuner input');}
try{
 for(const width of [1440,768,390,320]){
  const page=await browser.newPage({viewport:{width,height:width>760?1000:844},reducedMotion:'reduce'});
  await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||request.method()!=='GET'){blocked.push(request.url());return route.abort();}return route.continue();});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base}#/learn/network`);await page.locator('.nb-workbench').waitFor();await page.evaluate(()=>document.fonts.ready);
  await page.locator('.nb-full-builder>summary').click();await page.locator('.nb-console').scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>JSON.stringify(localStorage)),initial=await check(page);
  assert.deepEqual(initial.network,createNetwork(4,21));assert.deepEqual(initial.point,[.5,-.4]);assert.equal(initial.selected,0);
  const first=await page.locator('.nb-workbench').evaluate(e=>Object.fromEntries(['.nb-mechanism','.nb-tuner input','.nb-field'].map(selector=>[selector,e.querySelector(selector)!.getBoundingClientRect().toJSON()])));
  if(width<=760)for(const rect of Object.values(first))assert(rect.top>=0&&rect.bottom<=844,`${width} opened builder viewport has complete mechanism, map and native control: ${JSON.stringify(first)}`);
  await page.screenshot({path:`${out}/${width}-first.png`});
  const cases=[];
  for(const [id,min,max] of [['wx',-4,4],['wy',-4,4],['bias',-4,4],['out',-4,4],['x',-1,1],['y',-1,1],['c',-4,4]] as const){
   const slider=await choose(page,id);assert.equal(await slider.getAttribute('min'),String(min));assert.equal(await slider.getAttribute('max'),String(max));assert.equal(await slider.getAttribute('step'),'.05');
   const rect=await slider.boundingBox();assert(rect&&rect.height>=44,'Native slider target is at least 44px');
   await slider.press('Home');assert.equal(Number(await slider.inputValue()),min);cases.push(await check(page));
   await slider.press('End');assert.equal(Number(await slider.inputValue()),max);cases.push(await check(page));
   await slider.press('ArrowLeft');assert(Math.abs(Number(await slider.inputValue())-(max-.05))<1e-12);cases.push(await check(page));
   await page.getByRole('button',{name:'Reset',exact:true}).click();
  }
  // Positive h1 activation can reduce output: its outgoing weight is negative at seed 21.
  await (await choose(page,'wx')).press('End');const reversed=await check(page);assert(reversed.hidden[0]>initial.hidden[0]);assert(reversed.p<initial.p);assert(reversed.own<initial.own);
  await page.screenshot({path:`${out}/${width}-signed-route.png`});
  await page.getByRole('button',{name:'Reset',exact:true}).click();
  const map=page.getByRole('group',{name:'Combined network output map'});await map.press('ArrowLeft');await map.press('ArrowUp');const probed=await check(page);assert(Math.abs(probed.point[0]-.45)<1e-10&&Math.abs(probed.point[1]+.35)<1e-10);
  const box=await map.boundingBox();assert(box);await page.mouse.move(box.x+box.width*.1,box.y+box.height*.15);await page.mouse.down();await page.mouse.move(box.x+box.width*.8,box.y+box.height*.7);await page.mouse.up();const dragged=await check(page);assert(Math.abs(dragged.point[0]-.6)<.02&&Math.abs(dragged.point[1]+.4)<.02);
  for(const widthValue of [1,2,4,6]){await page.getByRole('group',{name:'Build a hidden layer',exact:true}).getByRole('button',{name:String(widthValue),exact:true}).click();assert.deepEqual((await check(page)).network,createNetwork(widthValue,21));await page.getByRole('button',{name:`Inspect hidden neuron ${widthValue}`,exact:true}).click();assert.equal((await check(page)).selected,widthValue-1);}
  await page.getByRole('button',{name:'Off · straight',exact:true}).click();const straight=await check(page);assert(straight.network.linear);await page.getByRole('group',{name:'Build a hidden layer',exact:true}).getByRole('button',{name:'2',exact:true}).click();assert.deepEqual((await check(page)).network,createNetwork(2,21,true));
  await page.getByRole('button',{name:'Load four-corner example',exact:false}).click();const example=await check(page);assert.deepEqual(example.network,{w:[[3,3],[-3,-3]],b:[-3,-3],v:[3,3],c:3,linear:false});
  const corners=[[-1,1],[1,1],[-1,-1],[1,-1]].map(([x,y])=>forward(example.network,x,y).p);assert(corners[0]<.1&&corners[1]>.9&&corners[2]>.9&&corners[3]<.1);const nonlinearContour=await page.locator('.nb-boundary').first().getAttribute('d');assert(nonlinearContour&&nonlinearContour.length>100);
  await page.locator('.nb-console').scrollIntoViewIfNeeded();await page.locator('.nb-workbench').screenshot({path:`${out}/${width}-four-corners-tanh.png`});
  await page.getByRole('button',{name:'Off · straight',exact:true}).click();const collapsed=await check(page);for(const [x,y] of [[-1,1],[1,1],[-1,-1],[1,-1],[0,0]])assert.equal(forward(collapsed.network,x,y).logit,-15);assert.equal(await page.locator('.nb-boundary').first().getAttribute('d'),'');
  await page.locator('.nb-workbench').screenshot({path:`${out}/${width}-four-corners-straight.png`});
  await page.locator('.nb-inspection>summary').click();await check(page);assert(await page.getByRole('group',{name:'Hidden neuron 1 activation map'}).isVisible());assert((await page.locator('.nb-exact-weights code').innerText()).includes('"c":3'));
  await page.getByRole('button',{name:'Reset',exact:true}).click();const reset=await check(page);assert.deepEqual(reset.network,createNetwork(4,21));assert.deepEqual(reset.point,[.5,-.4]);assert.equal(reset.selected,0);
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before,'Manipulating the network does not award progress or write storage');
  records.push({width,first,initial,cases:cases.length,signedRoute:reversed,pointer:dragged.point,corners,straightLogit:collapsed.logit,storage:'unchanged'});await page.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(`${out}/browser-report.json`,JSON.stringify({base,records,errors,blocked},null,2));
 console.log(JSON.stringify({viewports:records.length,nativeParameterCases:84,errors,blocked,out}));
}finally{await browser.close();}
