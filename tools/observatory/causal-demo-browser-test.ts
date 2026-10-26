/** Manual local QA. Uses an isolated Chromium profile; no API calls, installs or jobs. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.CAUSAL_QA_OUT??process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/causal-demo';
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY,'--force-color-profile=srgb']});
const receipts:{name:string;detail:unknown}[]=[],errors:string[]=[],blocked:string[]=[];
await mkdir(out,{recursive:true});
async function open(width:number,reducedMotion:'reduce'|'no-preference'){
  const context=await browser.newContext({viewport:{width,height:width>=1000?1000:844},deviceScaleFactor:1,reducedMotion});
  await context.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==new URL(base).origin||/^\/api(?:\/|$)/.test(url.pathname)||request.method()!=='GET'){blocked.push(`${request.method()} ${url.pathname}`);await route.abort();}else await route.continue();});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base.split('#')[0]}#/learn/interventions`,{waitUntil:'networkidle'});
  await page.locator('.cd-lab').waitFor();return {page,context};
}
async function state(page:Page){return JSON.parse(await page.locator('.cd-lab').getAttribute('data-state')??'[]') as number[];}
async function result(page:Page,values:number[],mode:string,input='B'){
  assert.deepEqual(await state(page),values);assert.equal(await page.locator('.cd-lab').getAttribute('data-mode'),mode);assert.equal(await page.locator('.cd-lab').getAttribute('data-input'),input);
  assert.equal(await page.locator('.cd-controls button').first().getAttribute('aria-pressed'),String(input==='B'),'Pressed state must describe the input throughout a copy or ablation');
  assert.deepEqual(await page.locator('.cd-original .cd-number').allTextContents(),['+1.00','+0.80'],'Donor values must never change');
  assert.equal(await page.locator('.cd-original output').textContent(),'92%');
}
async function keyClick(page:Page,name:string){
  const details=page.locator('.cd-details'),button=page.getByRole('button',{name,exact:true});
  if(['Change input to B','Reset to A','Remove identity','Remove display'].includes(name)&&!await button.isVisible())await details.locator(':scope > summary').click();
  await button.focus();await button.press('Enter');
  if(['Change input to B','Reset to A'].includes(name)&&await details.getAttribute('open')!==null)await details.locator(':scope > summary').click();
}
try{
  for(const width of [1440,390,320]){
    const {page,context}=await open(width,'reduce');
    assert(await page.getByRole('button',{name:'Copy routing number',exact:true}).isEnabled());
    await result(page,[-1,-.8],'corrupt');
    assert.equal(await page.locator('.cd-input .cd-parcel').getAttribute('data-letter'),'B');
    assert.match(await page.locator('.cd-output-trays').getAttribute('aria-label')??'',/No destination is sampled/);
    await keyClick(page,'Copy display number');await result(page,[-1,.8],'patch-control');assert.equal(await page.getByLabel('Current location A score',{exact:true}).innerText(),'8%');
    await keyClick(page,'Copy routing number');await result(page,[1,-.8],'patch-cause');assert.equal(await page.locator('.cd-input .cd-parcel').getAttribute('data-letter'),'B');assert.deepEqual(await page.locator('.cd-tray>output').allTextContents(),['92%','8%']);assert.equal(await page.getByLabel('Current location A score',{exact:true}).innerText(),'92%');
    assert.equal(await page.locator('.cd-lab').getAttribute('data-flight'),'idle','Reduced motion must apply directly');
    await page.getByText('Inspect the numbers, try a smaller copy, or remove a channel',{exact:true}).click();
    const amount=page.getByRole('slider',{name:/Amount of the original value copied/});await amount.focus();await amount.press('Home');await result(page,[-1,-.8],'patch-cause');assert.match(await page.locator('.cd-recipient [data-channel=identity]').innerText(),/B value · no copy/);assert.match(await page.locator('.cd-observation').innerText(),/No value copied/);for(let i=0;i<10;i++)await amount.press('ArrowRight');await result(page,[0,-.8],'patch-cause');assert.match(await page.locator('.cd-recipient [data-channel=identity]').innerText(),/blend of A and B/);assert.equal(await page.getByLabel('Current location A score',{exact:true}).innerText(),'50%');await amount.press('End');await result(page,[1,-.8],'patch-cause');assert.match(await page.locator('.cd-recipient [data-channel=identity]').innerText(),/copied from A/);
    await keyClick(page,'Remove identity');await result(page,[0,.8],'ablate-cause','A');assert.equal(await page.getByLabel('Current location A score',{exact:true}).innerText(),'50%');
    await keyClick(page,'Remove display');await result(page,[1,0],'ablate-control','A');
    await keyClick(page,'Reset to A');await result(page,[1,.8],'clean','A');assert(await page.getByRole('button',{name:'Copy routing number',exact:true}).isEnabled(),'A copy always creates a fresh B recipient, including after reset to A');
    await keyClick(page,'Change input to B');await keyClick(page,'Copy routing number');
    const workspace=await page.locator('.cd-stage').boundingBox(),observation=await page.locator('.cd-observation').boundingBox();if(width<600){assert(workspace&&workspace.y>=-1,'The source and recipient should stay in view');assert(observation&&observation.y+observation.height<=844,'The result should share the phone viewport with donor and recipient');}
    const geometry=await page.locator('.cd-lab').evaluate(el=>({viewport:innerWidth,document:document.documentElement.scrollWidth,stage:el.querySelector('.cd-stage')!.getBoundingClientRect().toJSON(),numbers:Array.from(el.querySelectorAll('.cd-number')).map(e=>({rect:e.getBoundingClientRect().toJSON(),font:parseFloat(getComputedStyle(e).fontSize)})),buttons:Array.from(el.querySelectorAll('button')).filter(e=>e.getBoundingClientRect().height>0).map(e=>({text:e.getAttribute('aria-label')??e.textContent,height:e.getBoundingClientRect().height}))}));
    assert(geometry.document<=width+1,'Page must not overflow horizontally');for(const number of geometry.numbers){assert(number.rect.x>=0&&number.rect.right<=width+1,'A comparison value is horizontally clipped');assert(number.font>=16,'Comparison numbers must stay readable');}
    for(const button of geometry.buttons)assert(button.height>=44,`Small touch target: ${button.text}`);
    assert(geometry.stage.height<=780,'Donor and recipient should fit in one phone view');
    await page.screenshot({path:`${out}/03-causal-patched-${width}.png`});
    receipts.push({name:`reduced-keyboard-semantics-and-layout-${width}`,detail:geometry});await context.close();
  }
  const {page,context}=await open(1440,'no-preference');
  await keyClick(page,'Change input to B');await page.locator('.cd-stage').scrollIntoViewIfNeeded();await keyClick(page,'Copy routing number');
  const route=await page.locator('.cd-lab').evaluate(el=>{
    const stage=el.querySelector('.cd-stage')!.getBoundingClientRect(),source=el.querySelector('.cd-original .cd-number')!.getBoundingClientRect(),target=el.querySelector('.cd-recipient [data-channel=identity] .cd-number')!.getBoundingClientRect();
    return {path:el.querySelector('.cd-copy-route path')!.getAttribute('d'),source:[source.x+source.width/2-stage.x,source.y+source.height/2-stage.y],target:[target.x+target.width/2-stage.x,target.y+target.height/2-stage.y],parcel:el.querySelector('.cd-input .cd-parcel')!.getAttribute('data-letter')};
  });
  assert.equal(route.parcel,'B');assert(route.path?.startsWith(`M${route.source[0]} ${route.source[1]} C`));assert(route.path?.endsWith(`${route.target[0]} ${route.target[1]}`));
  await page.getByRole('button',{name:'Pause copy',exact:true}).click();assert.equal(await page.locator('.cd-lab').getAttribute('data-flight'),'paused');
  await page.waitForTimeout(250);await result(page,[-1,-.8],'corrupt');
  await page.locator('.cd-stage').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/04-causal-copy-paused.png`});
  await keyClick(page,'Resume copy');await page.waitForFunction(()=>document.querySelector('.cd-lab')?.getAttribute('data-flight')==='idle');await result(page,[1,-.8],'patch-cause');
  await keyClick(page,'Copy display number');await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await page.waitForFunction(()=>document.querySelector('.cd-lab')?.getAttribute('data-flight')==='paused');await result(page,[-1,-.8],'corrupt');
  await keyClick(page,'Reset to A');await result(page,[1,.8],'clean','A');assert.equal(await page.locator('.cd-lab').getAttribute('data-flight'),'idle');
  await keyClick(page,'Change input to B');await keyClick(page,'Copy routing number');await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.querySelector('.cd-lab')?.getAttribute('data-flight')==='idle');await result(page,[-1,-.8],'corrupt');
  receipts.push({name:'finite-transfer-pause-resume-offscreen-reset-resize',detail:'Recipient stays unchanged until the copy completes. Offscreen motion pauses; reset cancels; resizing cancels pending copy.'});
  await context.close();
  const phone=await open(320,'no-preference');
  await keyClick(phone.page,'Change input to B');await keyClick(phone.page,'Copy display number');await phone.page.getByRole('button',{name:'Pause copy',exact:true}).click();
  assert.equal(await phone.page.locator('.cd-lab').getAttribute('data-flight'),'paused');await result(phone.page,[-1,-.8],'corrupt');
  const phoneMotion=await phone.page.locator('.cd-lab').evaluate(el=>({width:innerWidth,document:document.documentElement.scrollWidth,token:el.querySelector('.cd-flying-number')!.getBoundingClientRect().toJSON(),values:Array.from(el.querySelectorAll('.cd-number')).map(e=>e.getBoundingClientRect().toJSON()),result:el.querySelector('.cd-observation')!.getBoundingClientRect().toJSON()}));
  assert(phoneMotion.document<=320);assert(phoneMotion.token.x>=0&&phoneMotion.token.right<=320,'Moving number must stay on the phone');assert(phoneMotion.values.every(box=>box.y>=0&&box.bottom<=844),'Both runs must remain visible during a paused phone copy');assert(phoneMotion.result.bottom<=844,'Copy status must remain visible');
  await phone.page.screenshot({path:`${out}/06-causal-phone-copy-paused.png`});
  await keyClick(phone.page,'Resume copy');await phone.page.waitForFunction(()=>document.querySelector('.cd-lab')?.getAttribute('data-flight')==='idle',undefined,{timeout:10_000});await result(phone.page,[-1,.8],'patch-control');
  receipts.push({name:'phone-motion-keeps-both-runs-and-result-visible',detail:phoneMotion});await phone.context.close();assert.deepEqual(errors,[]);assert(!blocked.some(x=>x.startsWith('POST')||x.startsWith('PUT')||x.startsWith('DELETE')),'Unexpected attempted write');
  await writeFile(`${out}/browser-receipt.json`,JSON.stringify({base,receipts,errors,blocked},null,2));console.log(JSON.stringify({passed:receipts.length,errors,blocked},null,2));
}finally{await browser.close();}
