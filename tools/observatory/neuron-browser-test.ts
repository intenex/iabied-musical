/** Manual local UI verification. No provider, hosted job or user browser. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/twentysecond-neuron-browser';
const origin=new URL(base).origin,errors:string[]=[],blocked:string[]=[],records:unknown[]=[];
let phase='launch',activeWidth=0;
const initial=[1,.35,3,-3,-1];
const labels=['Presence weight','Daylight weight','Bias'];
const f=(v:number,d=2)=>(Math.abs(v)<.5*10**-d?0:v).toFixed(d).replace('-','−');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function check(page:Page){
  const values=JSON.parse(await page.locator('.nn-workbench').getAttribute('data-values')??'[]') as number[];
  const total=values[0]*values[2]+values[1]*values[3]+values[4],output=1/(1+Math.exp(-Math.max(-30,Math.min(30,total))));
  assert([0,1].includes(values[0]),'Presence remains a binary reading, not a fractional person');
  assert(values[1]>=0&&values[1]<=1,'Daylight stays in its meaningful domain');
  assert.equal(await page.getByLabel('Lamp brightness command',{exact:true}).innerText(),`${Math.round(output*100)}%`);
  assert(Math.abs(Number(await page.locator('.ns-room .ns-lamp-light').first().getAttribute('opacity'))-output)<1e-12,'Visible lamp uses the actual output');
  assert.equal(Number(await page.locator('.ns-room .ns-person').getAttribute('opacity')),values[0]);
  if(await page.locator('.nn-trace-result').count()){
    assert.equal(await page.getByLabel('Trace lamp brightness',{exact:true}).innerText(),`${Math.round(output*100)}%`);
    assert(Math.abs(Number(await page.locator('.nn-trace-result').getAttribute('data-output'))-output)<1e-12);
    assert(Math.abs(Number(await page.locator('.nn-trace-lamp-glow').getAttribute('opacity'))-output)<1e-12,'The nearby room uses the same actual output');
  }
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
async function traceFrame(page:Page,action:string){
  // Native details queues onToggle; wait for the mounted result and reveal before measuring.
  await page.locator('.nn-trace-result').waitFor({state:'visible'});
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const boxes=await page.locator('.nn-trace-working').evaluate(e=>Object.fromEntries(['.nn-mechanism','.nn-trace>summary','.nn-stages','.nn-trace-transport p','.nn-trace-buttons','.nn-trace-result'].map(selector=>[selector,e.querySelector(selector)!.getBoundingClientRect().toJSON()])));
  const {width,height}=page.viewportSize()!;
  for(const [selector,box] of Object.entries(boxes))assert(box.top>=-1&&box.bottom<=height+1&&box.left>=-1&&box.right<=width+1,`${action}: ${selector} must share the viewport with the controls ${JSON.stringify(boxes)}`);
  assert.equal(await page.getByRole('button',{name:/^(Play|Pause) trace$/}).count(),1,'One native transport control');
  return {action,boxes};
}
async function choose(page:Page,index:number){await page.getByRole('combobox',{name:'Choose a neuron control'}).selectOption(String(index));return page.getByRole('slider',{name:labels[index-2],exact:true});}
async function zero(page:Page,index:number){const slider=await choose(page,index);await slider.press('Home');for(let j=0;j<5;j++)await slider.press('PageUp');assert.equal(Number(await slider.inputValue()),0,'Five native page steps reach the center');}
try{
 for(const width of [1280,1440,768,390,320]){
  activeWidth=width;phase='entry';console.log(JSON.stringify({width,phase}));
  const page=await browser.newPage({viewport:{width,height:width===1280?720:width>760?1000:844},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(30000);
  await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||request.method()!=='GET'){blocked.push(request.url());return route.abort();}return route.continue();});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}#/learn/neuron`);await page.locator('.nn-workbench').waitFor();await page.evaluate(()=>document.fonts.ready);
  const before=await page.evaluate(()=>JSON.stringify(localStorage));
  await page.locator('.ns-scene').evaluate(element=>element.scrollIntoView({block:'start'}));
  const first=await page.locator('.ns-scene').evaluate(e=>Object.fromEntries(['.ns-room','.ns-sun-action','.ns-lamp-label'].map(s=>[s,e.querySelector(s)!.getBoundingClientRect().toJSON()])));
  for(const rect of Object.values(first)){assert(rect.top>=0&&rect.bottom<=page.viewportSize()!.height,`${width} initial world/control visible ${JSON.stringify(first)}`);}
  const scene=page.locator('.ns-scene');
  assert.equal(await scene.getAttribute('data-playing'),'false','Reduced motion keeps the primary signal still');
  const initialOutput=Number(await page.locator('.nn-workbench').getAttribute('data-output'));
  await page.getByRole('button',{name:/Let in more daylight/}).click();
  assert.deepEqual(JSON.parse(await page.locator('.nn-workbench').getAttribute('data-values')??'[]'),[1,.9,3,-3,-1]);
  const sunnyOutput=Number(await page.locator('.nn-workbench').getAttribute('data-output'));
  assert(sunnyOutput<initialOutput,'One sunlight action dims the lamp through its actual negative weight');
  assert.match(await page.locator('.ns-consequence').innerText(),/More daylight makes the lamp dimmer/);
  await page.getByRole('button',{name:/Make it darker outside/}).click();
  assert.deepEqual(JSON.parse(await page.locator('.nn-workbench').getAttribute('data-values')??'[]'),[1,.1,3,-3,-1]);
  assert(Number(await page.locator('.nn-workbench').getAttribute('data-output'))>sunnyOutput);
  const signalNext=scene.locator('.ns-follow button').nth(1);
  for(let step=1;step<=3;step++){await signalNext.click();assert.equal(await scene.getAttribute('data-step'),String(step));}
  assert.match(await signalNext.innerText(),/Start again/);await signalNext.focus();await page.keyboard.press('Enter');
  assert.equal(await scene.getAttribute('data-step'),'0');assert(await signalNext.evaluate(node=>node===document.activeElement),'Primary trace endpoint retains focus');
  if(width===1280){
    await page.emulateMedia({reducedMotion:'no-preference'});await scene.getByRole('button',{name:'Play signal',exact:true}).click();
    await page.waitForFunction(()=>Number(document.querySelector('.ns-scene')?.getAttribute('data-progress'))>.03);
    await scene.getByRole('button',{name:'Pause signal',exact:true}).click();
    const paused=await scene.getAttribute('data-progress');await page.waitForTimeout(180);assert.equal(await scene.getAttribute('data-progress'),paused,'Primary signal pause preserves its position');
    await scene.getByRole('button',{name:'Play signal',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.ns-scene')?.getAttribute('data-progress')==='1',{},{timeout:13000});
    assert.equal(await scene.getAttribute('data-playing'),'false','Primary signal is finite');
    await scene.getByRole('button',{name:'Replay signal',exact:true}).click();await page.locator('.nw-next').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.ns-scene')?.getAttribute('data-playing')==='false');
    const offscreen=await scene.getAttribute('data-progress');await page.waitForTimeout(180);assert.equal(await scene.getAttribute('data-progress'),offscreen,'Primary signal pauses offscreen');
    await scene.scrollIntoViewIfNeeded();await scene.getByRole('button',{name:'Play signal',exact:true}).click();await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.ns-scene')?.getAttribute('data-playing')==='false');
    assert(await scene.getByRole('button',{name:'Motion paused',exact:true}).isDisabled());
  }
  await page.locator('.ns-room-controls>summary').click();
  const daylight=page.getByRole('slider',{name:'Daylight',exact:true}),presence=page.getByRole('button',{name:'Someone here',exact:true});
  const start=Number(await page.locator('.nn-workbench').getAttribute('data-output'));
  await daylight.press('Home');const dark=Number(await page.locator('.nn-workbench').getAttribute('data-output'));assert(dark>start,'Darkening the room brightens the lamp');
  await daylight.press('End');const bright=Number(await page.locator('.nn-workbench').getAttribute('data-output'));assert(bright<dark);
  await presence.click();assert.equal(await presence.getAttribute('aria-pressed'),'false');assert(Number(await page.locator('.nn-workbench').getAttribute('data-output'))<bright);
  await page.locator('.nn-math>summary').click();await page.getByRole('button',{name:'Reset',exact:true}).click();
  assert.deepEqual((await check(page)).values,initial);
  phase='native parameter controls';console.log(JSON.stringify({width,phase}));
  const cases=[];
  for(let i=2;i<5;i++){
    const slider=await choose(page,i),max=i===4?2:3;
    await slider.press('Home');assert.equal(Number(await slider.inputValue()),-max);cases.push(await check(page));
    await slider.press('End');assert.equal(Number(await slider.inputValue()),max);cases.push(await check(page));
    await slider.press('ArrowLeft');assert.equal(Number(await slider.inputValue()),max-.05);cases.push(await check(page));
    await page.getByRole('button',{name:'Reset',exact:true}).click();
  }
  // The preserved weight-isolation exercise still edits the actual shared rule.
  await page.locator('.ns-isolation>summary').click();
  await page.getByRole('button',{name:'Ignore daylight',exact:true}).click();
  assert.equal((await check(page)).values[3],0);
  await page.getByRole('button',{name:'Restore daylight weight',exact:true}).click();
  assert.equal((await check(page)).values[3],-3);
  await page.locator('.ns-isolation>summary').click();
  // A causal intervention: zero the daylight weight; both extreme readings now give the same command.
  await zero(page,3);await daylight.press('Home');const ignored=(await check(page)).output;await daylight.press('End');assert.equal((await check(page)).output,ignored);
  // Native keyboard routes to cancellation and the full reachable totals.
  await page.getByRole('button',{name:'Reset',exact:true}).click();await daylight.press('End');await zero(page,4);assert.equal((await check(page)).output,.5);
  for(const index of [2,3,4])await (await choose(page,index)).press('End');assert.equal((await check(page)).total,8);
  for(const index of [2,3,4])await (await choose(page,index)).press('Home');assert.equal((await check(page)).total,-8);
  await page.locator('.nn-trace>summary').click();
  const frames=[await traceFrame(page,'open trace')];
  await check(page);
  await page.getByRole('button',{name:'Reset',exact:true}).click();await check(page);
  await page.getByRole('button',{name:/Count each reading/}).click();frames.push(await traceFrame(page,'choose first stage'));await page.locator('.nn-trace-buttons').getByRole('button',{name:'Next step',exact:true}).click();assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'1');frames.push(await traceFrame(page,'manual next'));
  await page.getByRole('button',{name:'Back',exact:true}).click();assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'0');
  const next=page.locator('.nn-trace-buttons>button').nth(1);
  await next.focus();for(let i=0;i<3;i++)await page.keyboard.press('Enter');
  assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'3');
  assert.equal(await next.innerText(),'Start again');
  assert.ok(await next.evaluate(node=>node===document.activeElement),'Finishing a trace retains keyboard focus');
  await page.keyboard.press('Tab');
  assert.ok(await page.getByRole('combobox',{name:'Choose a neuron control'}).evaluate(node=>node===document.activeElement),'Tab continues to the nearby controls when reduced motion disables playback');
  await page.keyboard.press('Shift+Tab');await page.keyboard.press('Enter');
  assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'0');
  assert.ok(await next.evaluate(node=>node===document.activeElement),'Restart keeps focus on the same control');
  await page.locator('.nn-stages').getByRole('button',{name:'Add them',exact:false}).click();
  const back=page.getByRole('button',{name:'Back',exact:true});await back.focus();await page.keyboard.press('Enter');
  assert.equal(await back.getAttribute('aria-disabled'),'true');assert.ok(await back.evaluate(node=>node===document.activeElement),'The backward endpoint retains focus too');
  await page.keyboard.press('Enter');assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),'0');
  assert(await page.getByRole('button',{name:'Play trace',exact:true}).isDisabled(),'Reduced motion uses manual tracing');
  phase='playback';console.log(JSON.stringify({width,phase}));
  await page.emulateMedia({reducedMotion:'no-preference'});await page.getByRole('button',{name:'Play trace',exact:true}).click();
  frames.push(await traceFrame(page,'play trace'));
  await page.waitForFunction(()=>Number(document.querySelector('.nn-workbench')?.getAttribute('data-stage'))>=1,{},{timeout:6000});
  await page.getByRole('button',{name:'Pause trace',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.nn-workbench')?.getAttribute('data-playing')==='false',{},{timeout:3000});
  const pausedStage=await page.locator('.nn-workbench').getAttribute('data-stage');frames.push(await traceFrame(page,'pause trace'));await page.waitForTimeout(2800);assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),pausedStage,'Pause preserves the actual stage reached when the action completes');
  await page.getByRole('button',{name:'Play trace',exact:true}).click();await page.locator('.nw-next').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.nn-workbench')?.getAttribute('data-playing')==='false',{},{timeout:5000});
  const stopped=await page.locator('.nn-workbench').getAttribute('data-stage');await page.waitForTimeout(2800);assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),stopped,'Offscreen trace stops');
  await page.getByRole('button',{name:'Play trace',exact:true}).click();await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('.nn-workbench')?.getAttribute('data-playing')==='false',{},{timeout:5000});assert(await page.getByRole('button',{name:'Play trace',exact:true}).isDisabled());
  phase='disclosure close cancellation';
  await page.emulateMedia({reducedMotion:'no-preference'});await page.getByRole('button',{name:'Play trace',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.nn-workbench')?.getAttribute('data-playing')==='true',{},{timeout:3000});
  await page.locator('.nn-trace>summary').click();
  // Native details queues its toggle event; verify the resulting React state, not click completion.
  await page.waitForFunction(()=>document.querySelector<HTMLDetailsElement>('.nn-trace')?.open===false&&document.querySelector('.nn-workbench')?.getAttribute('data-playing')==='false',{},{timeout:3000});
  const closedStage=await page.locator('.nn-workbench').getAttribute('data-stage');await page.waitForTimeout(2800);
  assert.equal(await page.locator('.nn-workbench').getAttribute('data-stage'),closedStage,'Closing the trace cancels its pending advancement');
  assert.equal(await page.locator('.nn-workbench').getAttribute('data-playing'),'false','A closed trace stays stopped');
  await page.getByRole('button',{name:'Reset',exact:true}).click();assert.deepEqual((await check(page)).values,initial);
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before,'Browsing or manipulating the room must not award progress');
  records.push({width,first,cases,frames,pausedStage,closedStage,world:'primary sunlight action changes daylight only; daylight and presence change real output; zero weight removes daylight effect',cancellation:'total zero, full range -8 to +8',playback:'primary finite signal with pause/replay/manual endpoint; deep manual next/back, reduced motion, explicit start/pause, offscreen stop, preference change, disclosure close',storage:'unchanged'});
  await page.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(`${out}/browser-report.json`,JSON.stringify({base,records,errors,blocked},null,2));
 console.log(JSON.stringify({viewports:records.length,nativeParameterCases:45,errors,blocked,out}));
}catch(error){await writeFile(`${out}/browser-failure.json`,JSON.stringify({base,activeWidth,phase,records,errors,blocked,error:String(error)},null,2));throw error;}finally{await browser.close();}
