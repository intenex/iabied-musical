import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const output='out/observatory-qa/fifty-fourth-evidence',base='http://127.0.0.1:5188';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage();
const errors:string[]=[],blocked:string[]=[],checks:string[]=[];
page.on('pageerror',e=>errors.push(e.message));
await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(request.method()==='GET'&&url.origin===base&&!url.pathname.includes('/api/'))return route.continue();blocked.push(`${request.method()} ${url.href}`);return route.abort();});
await context.routeWebSocket('**/*',socket=>socket.close());
const lab=page.locator('.crl-lab'),instrument=lab.locator('.crl-instrument');
const storage=()=>page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
async function check(name:string,fn:()=>Promise<void>){await fn();checks.push(name);}
try{
 await page.goto(`${base}/explore/#/research/ai-control`,{waitUntil:'domcontentloaded'});await lab.waitFor();const before=await storage();
 await check('published settings change actual rack routes and preserve separate fixed audit lane',async()=>{
  for(const [threshold,safety,usefulness] of [[5,73,97],[10,85,96],[20,92,94],[50,96,89]]){
   await lab.getByRole('button',{name:`${threshold}%`,exact:true}).click();assert.equal(await lab.getAttribute('data-threshold'),String(threshold));
   assert.equal(await lab.locator('.crl-rack i[data-route=audit]').count(),2);assert.equal(await lab.locator('.crl-rack i[data-route=edit]').count(),threshold-2);assert.equal(await lab.locator('.crl-rack i[data-route=direct]').count(),100-threshold);
   assert.deepEqual(await lab.locator('.crl-pair strong').allTextContents(),[`${safety}%`,`${usefulness}%`]);
  }
  await lab.getByRole('button',{name:'5%',exact:true}).click();assert.equal(await lab.getAttribute('data-route'),'direct');await lab.getByRole('button',{name:'20%',exact:true}).click();assert.equal(await lab.getAttribute('data-route'),'edit');
 });
 await check('keyboard moves one illustrative submission between original, edited and audited paths',async()=>{
  const rank=page.getByLabel('Follow one submission',{exact:false});await rank.focus();await page.keyboard.press('Home');assert.equal(await lab.getAttribute('data-route'),'direct');await page.keyboard.press('End');assert.equal(await lab.getAttribute('data-route'),'audit');assert.match(await lab.locator('.crl-route-result').innerText(),/Audit the original/);assert.match(await lab.locator('.crl-route-result').innerText(),/If it detects sabotage/);
  for(let i=0;i<10;i++)await page.keyboard.press('ArrowLeft');assert.equal(await lab.getAttribute('data-rank'),'90');assert.equal(await lab.getAttribute('data-route'),'edit');assert.equal(await lab.locator('.crl-routing g[data-route=edit][data-active=true] .crl-route-path').count(),1);
 });
 await check('320/390/1440 pixels keep threshold, changed physical route and consequence co-visible and unclipped',async()=>{
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:844});await instrument.scrollIntoViewIfNeeded();await page.waitForTimeout(80);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const clipped=await lab.locator('p,span,strong,h2,label,button,select,legend').evaluateAll(elements=>elements.filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>el.textContent));assert.deepEqual(clipped,[]);
   const small=await lab.locator('p,span,strong,label,button,select,legend').evaluateAll(elements=>elements.filter(el=>el.clientWidth>0&&parseFloat(getComputedStyle(el).fontSize)<12).map(el=>el.textContent));assert.deepEqual(small,[]);
   const view=await instrument.evaluate(el=>({top:el.querySelector('.crl-threshold')!.getBoundingClientRect().top,bottom:el.querySelector('.crl-route-result')!.getBoundingClientRect().bottom,height:innerHeight}));assert.ok(view.top>=0&&view.bottom<=view.height,JSON.stringify({width,...view}));
   await instrument.screenshot({path:`${output}/routing-20-${width}.png`});await page.screenshot({path:`${output}/visible-20-${width}.png`});
   await lab.getByRole('button',{name:'5%',exact:true}).click();await instrument.screenshot({path:`${output}/routing-5-${width}.png`});await lab.getByRole('button',{name:'20%',exact:true}).click();
   const rank=page.getByLabel('Follow one submission',{exact:false});await rank.focus();await page.keyboard.press('End');await instrument.scrollIntoViewIfNeeded();const auditView=await instrument.evaluate(el=>({top:el.querySelector('.crl-threshold')!.getBoundingClientRect().top,bottom:el.querySelector('.crl-route-result')!.getBoundingClientRect().bottom,height:innerHeight}));assert.ok(auditView.top>=0&&auditView.bottom<=auditView.height,JSON.stringify({width,...auditView}));await instrument.screenshot({path:`${output}/routing-audit-${width}.png`});for(let i=0;i<10;i++)await page.keyboard.press('ArrowLeft');
  }
 });
 await check('published comparison and primary-linked skeptical assumptions never invent new estimates',async()=>{
  await lab.locator('.crl-frontier summary').click();assert.match(await lab.locator('.crl-frontier').innerText(),/15% safety and 100% scaled usefulness/);assert.equal(await lab.locator('.crl-frontier-point').count(),4);
  await lab.locator('.crl-evidence summary').click();const assumption=page.getByLabel('Inspect a dependency');for(const value of ['0','1','2']){await assumption.selectOption(value);assert.equal(await lab.locator('.crl-dependencies [data-inspected=true]').count(),1);assert.deepEqual(await lab.locator('.crl-pair strong').allTextContents(),['92%','94%']);}
  assert.match(await lab.locator('.crl-evidence').innerText(),/no replacement percentage|does not produce a new estimate/i);assert.match(await lab.locator('.crl-evidence').innerText(),/22% and 54%/);assert.match(await lab.locator('.crl-evidence').innerText(),/first ten problems/);assert.match(await lab.locator('figcaption').innerText(),/attack traffic need not split this way/);
  assert.equal(await lab.getByRole('link',{name:/§3.5 and Table 7/}).getAttribute('href'),'https://arxiv.org/html/2312.06942v5#S3.SS5');
  assert.match(await lab.locator('.crl-scale-definition').innerText(),/not percent correct/);assert.match(await lab.locator('.crl-scale-definition').innerText(),/0% = GPT-3.5.*100% = GPT-4/);assert.match(await lab.locator('.crl-evidence').innerText(),/only 1\/12/);assert.equal(await lab.getByRole('link',{name:/Appendix F \/ F.1/}).getAttribute('href'),'https://arxiv.org/html/2312.06942v5#A6');
  await lab.locator('.crl-frontier').screenshot({path:`${output}/published-tradeoff-1440.png`});await lab.locator('.crl-evidence').screenshot({path:`${output}/assumptions-1440.png`});
  await page.setViewportSize({width:320,height:844});await lab.locator('.crl-frontier').screenshot({path:`${output}/published-tradeoff-320.png`});await lab.locator('.crl-evidence').screenshot({path:`${output}/assumptions-320.png`});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 });
 await check('finite submission travel pauses, resumes, completes, reroutes and stops offscreen/hidden; reduced motion exposes static steps',async()=>{
  await lab.locator('.crl-evidence summary').click();await lab.locator('.crl-frontier summary').click();await page.setViewportSize({width:390,height:844});await instrument.scrollIntoViewIfNeeded();await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>document.querySelector('.crl-lab')?.getAttribute('data-reduced')==='false');
  await lab.getByRole('button',{name:'Replay submission',exact:true}).click();await page.waitForFunction(()=>{const p=Number(document.querySelector('.crl-lab')?.getAttribute('data-progress'));return p>=1.1&&p<2.3;});await lab.getByRole('button',{name:'Pause',exact:true}).click();const mid=Number(await lab.getAttribute('data-progress'));assert.ok(mid>0&&mid<3);const moving=lab.locator('.crl-moving-submission'),y=Number(await moving.getAttribute('data-y'));assert.ok(y>20&&y<97);const paused=await lab.getAttribute('data-progress'),position=await moving.locator('.crl-document').getAttribute('transform');await instrument.screenshot({path:`${output}/replay-mid-390.png`});
  await page.waitForTimeout(200);assert.equal(await lab.getAttribute('data-progress'),paused);assert.equal(await moving.locator('.crl-document').getAttribute('transform'),position);await lab.getByRole('button',{name:'Resume',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.crl-lab')?.getAttribute('data-progress')==='3.000');assert.equal(await lab.getAttribute('data-playing'),'false');assert.equal(await moving.getAttribute('data-reviewed'),'true');await instrument.screenshot({path:`${output}/replay-complete-390.png`});
  await lab.getByRole('button',{name:'5%',exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector('.crl-moving-submission')?.getAttribute('data-x'))<170);await lab.getByRole('button',{name:'Pause',exact:true}).click();assert.equal(await lab.getAttribute('data-route'),'direct');assert.ok(Number(await moving.getAttribute('data-x'))<180);await instrument.screenshot({path:`${output}/replay-rerouted-390.png`});await lab.getByRole('button',{name:'Resume',exact:true}).click();await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await page.waitForFunction(()=>document.querySelector('.crl-lab')?.getAttribute('data-visible')==='false');assert.equal(await lab.getAttribute('data-playing'),'false');
  await instrument.scrollIntoViewIfNeeded();await lab.getByRole('button',{name:'Resume',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.crl-lab')?.getAttribute('data-playing')==='true');await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForFunction(()=>document.querySelector('.crl-lab')?.getAttribute('data-playing')==='false');await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  await page.emulateMedia({reducedMotion:'reduce'});await lab.getByRole('button',{name:'20%',exact:true}).click();const steps=page.getByRole('slider',{name:'Submission step'});await steps.focus();await page.keyboard.press('Home');assert.equal(await lab.getAttribute('data-progress'),'0.000');await page.keyboard.press('End');assert.equal(await lab.getAttribute('data-progress'),'3.000');assert.equal(await lab.getAttribute('data-playing'),'false');await lab.getByRole('button',{name:'Step through route',exact:true}).click();assert.equal(await lab.getAttribute('data-progress'),'0.000');await lab.getByRole('button',{name:'Next step',exact:true}).click();assert.equal(await lab.getAttribute('data-progress'),'1.000');await steps.focus();await page.keyboard.press('End');
 });
 await check('forced colors retains selected routes, keyboard focus and proportional tracks; no storage/network writes',async()=>{
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});await lab.getByRole('button',{name:'20%',exact:true}).focus();
  assert.notEqual(await lab.locator('.crl-rack i').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');await instrument.screenshot({path:`${output}/forced-colors-390.png`});assert.deepEqual(await storage(),before);assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 });
 await writeFile(`${output}/focused-results.json`,JSON.stringify({checks,errors,blocked},null,2));console.log(JSON.stringify({passed:checks.length,checks,errors,blocked},null,2));
}finally{await context.close();await browser.close();}
