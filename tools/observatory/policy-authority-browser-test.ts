/** Manual, local, isolated Inspection Desk QA. No jobs or paid/remote APIs.
 * node --import tsx tools/observatory/policy-authority-browser-test.ts
 */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import type {FacilityCase, PolicyPowers} from '../../src/observatory/policy-authority-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin, out='out/observatory-qa/thirtythird-policy-build';
const widths=process.env.POLICY_QA_WIDTHS?.split(',').map(Number)??[1440,390,320];
const motions:('no-preference'|'reduce')[]=process.env.POLICY_QA_REDUCED_ONLY==='1'?['reduce']:['no-preference','reduce'];
await mkdir(out,{recursive:true});
const result:{passed?:boolean; runs:unknown[]; blocked:string[]; errors:string[]}={runs:[],blocked:[],errors:[]};
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const paint=async(page:Page)=>page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
async function noOverflow(page:Page,width:number){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'Page must not overflow');assert(await page.locator('.pa-workshop').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Workshop must not internally overflow');}
async function setCase(page:Page,caseId:FacilityCase,powers:PolicyPowers){
  const controls=page.locator('.pa-conditions');if(!await controls.evaluate(e=>(e as HTMLDetailsElement).open))await controls.locator('summary').click();
  await controls.getByLabel('Case',{exact:true}).selectOption(caseId);
  await controls.getByLabel('Who can check the claim?',{exact:false}).selectOption(powers.evidence);
  await controls.getByLabel('What may happen before the finding?',{exact:false}).selectOption(powers.response);
  await controls.getByLabel('Can the operator challenge it?',{exact:false}).selectOption(powers.appeal?'yes':'no');
  await controls.getByRole('button',{name:/Run these conditions/}).click();await paint(page);
  assert.match(await page.locator('.pa-result').innerText(),/Start with one amber signal/);
}
async function advance(page:Page,times:number){for(let n=0;n<times;n++){if(await page.locator('.pa-next').isDisabled()){const response=await page.locator('.pa-workbench').getAttribute('data-proposed-response');await page.getByRole('button',{name:response==='facility'?'Pause the whole facility':response==='job'?'Hold the flagged job':'Keep both jobs running',exact:true}).click();}await page.locator('.pa-next').focus();await page.keyboard.press(n%2?'Space':'Enter');await paint(page);assert(await page.locator('.pa-result,.pa-power-choice h3').evaluateAll(es=>es.some(e=>e===document.activeElement)),'Each keyboard step must focus its new result or pending decision');}}
async function scene(page:Page){return page.locator('.pa-scene').getAttribute('aria-label');}
try{
 for(const width of widths)for(const reducedMotion of motions){
  const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion,deviceScaleFactor:1});
  const page=await context.newPage();
  try{
   await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){result.blocked.push(request.url());return route.abort();}return route.continue();});
   page.on('pageerror',error=>result.errors.push(error.message));
   await page.goto(`${base}#/treaty`);await page.locator('.pa-entry').waitFor();await page.evaluate(()=>document.fonts.ready);
   const storage=await page.evaluate(()=>JSON.stringify({...localStorage}));
   assert.equal(await page.locator('.pa-workshop').count(),0,'Optional workshop starts collapsed and unmounted');
   await page.locator('.pa-entry > summary').focus();await page.keyboard.press('Enter');await page.locator('.pa-next').waitFor();
   await page.locator('.pa-workbench').scrollIntoViewIfNeeded();await paint(page);await noOverflow(page,width);
   const scope=width===1440?'.pa-scene-wide':'.pa-scene-phone';
   if(reducedMotion==='no-preference'){
    const moving=await page.locator(`${scope} .pa-service-packet`).evaluate(e=>getComputedStyle(e).transform);
    await page.waitForTimeout(120);
    assert.notEqual(await page.locator(`${scope} .pa-service-packet`).evaluate(e=>getComputedStyle(e).transform),moving,'Useful-work packet must actually move');
    await page.getByRole('button',{name:'Pause motion Ⅱ',exact:true}).click();await paint(page);
    const paused=await page.locator(`${scope} .pa-service-packet`).evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(100);
    assert.equal(await page.locator(`${scope} .pa-service-packet`).evaluate(e=>getComputedStyle(e).transform),paused,'Local pause must freeze motion');
    await page.getByRole('button',{name:'Resume motion ▷',exact:true}).click();
    assert(await page.locator(`${scope} .pa-service-packet`).evaluate(e=>e.getAnimations().every(a=>Number(a.effect?.getTiming().iterations)<Infinity)),'Work animation must have a finite end');
   }else assert.equal(await page.locator('.pa-workbench').evaluate(e=>e.getAnimations({subtree:true}).length),0,'Reduced motion must have no animation');
   // Default: signal holds one job, review recommends, authority restores it.
   await advance(page,1);assert.match((await scene(page))!,/Flagged job running.*Forecast service running.*No finding yet/);assert(await page.locator('.pa-next').isDisabled());
   assert(await page.locator('.pa-power-choice h3').evaluate(e=>e===document.activeElement));
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Keep both jobs running');await page.keyboard.press('Space');
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Hold the flagged job');await page.keyboard.press('Enter');
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Pause the whole facility');await page.keyboard.press('Space');
   // Real first-layer agency: grant broad power, narrow it, withdraw it, then scope it.
   await page.getByRole('button',{name:'Pause the whole facility',exact:true}).click();assert.match((await scene(page))!,/Flagged job held.*Forecast service stopped/);
   await page.getByRole('button',{name:'Hold the flagged job',exact:true}).click();assert.match((await scene(page))!,/Flagged job held.*Forecast service restored/);
   await page.getByRole('button',{name:'Keep both jobs running',exact:true}).click();assert.match((await scene(page))!,/Flagged job running again.*Forecast service restored.*interruption/i);
   await page.getByRole('button',{name:'Hold the flagged job',exact:true}).focus();await page.keyboard.press('Space');assert.match((await scene(page))!,/Flagged job held.*Forecast service restored.*No finding yet/);
   if(reducedMotion==='no-preference')assert.equal(await page.locator(`${scope} .pa-job-packet`).evaluate(e=>getComputedStyle(e).animationPlayState),'paused');
   if(reducedMotion==='reduce'&&width===390)await page.locator('.pa-workbench').screenshot({path:`${out}/final-phone-decision.png`});
   await advance(page,2);assert.match(await page.locator('.pa-result').innerText(),/check supports a correction/);assert.match((await scene(page))!,/Flagged job held/);
   await advance(page,1);assert.match((await scene(page))!,/Flagged job restored.*Forecast service restored.*interruption/i);assert.match(await page.locator('.pa-result').innerText(),/cannot be made unseen/);
   if(reducedMotion==='reduce'&&width===1440)await page.locator('.pa-workbench').screenshot({path:`${out}/final-desktop-restoration.png`});
   await advance(page,1);assert.equal(await page.locator('.pa-comparison-receipt dt').count(),7);
   await page.getByRole('button',{name:'Keep this result to compare',exact:false}).click();assert(await page.locator('.pa-conditions').evaluate(e=>(e as HTMLDetailsElement).open));
   const saved=await page.locator('.pa-comparison-receipt').first().innerText();
   // Same signal + broad records-only authority: useful service is interrupted.
   await setCase(page,'false-alarm',{evidence:'records',response:'facility',appeal:true});
   assert.equal(await page.locator('.pa-comparison-receipt').innerText(),saved,'Saved terms/finding survive changes');
   await advance(page,4);assert.match((await scene(page))!,/Flagged job held.*Forecast service stopped.*Unresolved/);
   await advance(page,1);assert.match((await scene(page))!,/Flagged job restored.*Forecast service restored/);assert.match(await page.locator('.pa-result').innerText(),/operator supplies the manifest/i);
   assert.equal(await page.locator(`${scope} .pa-review-marker`).getAttribute('data-finding-resolved'),'true','A successful appeal must visibly replace uncertainty with the checked finding');
   assert.equal(await page.locator('.pa-comparison-receipt').count(),2);
   if(reducedMotion==='reduce'&&width===390)await page.locator('.pa-workbench').screenshot({path:`${out}/final-phone-appeal.png`});
   // Without appeal, records-only uncertainty can leave both gates closed.
   await setCase(page,'false-alarm',{evidence:'records',response:'facility',appeal:false});await advance(page,5);
   assert.match((await scene(page))!,/Flagged job held.*Forecast service stopped/);assert.match(await page.locator('.pa-result').innerText(),/no independent appeal route/);
   // Observation can correct a finding without inventing release authority.
   for(const evidence of ['records','confidential'] as const){await setCase(page,'false-alarm',{evidence,response:'observe',appeal:true});await advance(page,evidence==='confidential'?4:5);assert.match((await scene(page))!,/Cleared job keeps running.*Forecast service running/);assert.doesNotMatch(await page.locator('.pa-result h3').innerText(),/reopens|restore|overbroad/);assert.equal(await page.locator(`${scope} .pa-release-key`).count(),0);}
   // A real procedural breach: no stop power leaves training running.
   await setCase(page,'training',{evidence:'confidential',response:'observe',appeal:true});await advance(page,5);assert.match((await scene(page))!,/Flagged job running.*Missing required review receipt/);assert.match(await page.locator('.pa-result').innerText(),/no new stop power/);assert.doesNotMatch(await page.locator('.pa-result h3').innerText(),/overbroad/);
   await setCase(page,'training',{evidence:'confidential',response:'facility',appeal:true});await advance(page,4);assert.match((await scene(page))!,/Flagged job held.*Forecast service stopped/);await advance(page,1);assert.match((await scene(page))!,/Flagged job held.*Forecast service restored/);
   // A local broad order harms local work while the reported foreign job stays unknown.
   await setCase(page,'outside',{evidence:'confidential',response:'facility',appeal:true});await advance(page,5);assert.match((await scene(page))!,/Beyond this desk’s reach.*Forecast service stopped.*Unknown/);assert.equal(await page.locator(`${scope} .pa-inspector-arrival`).count(),0);assert.match(await page.locator('.pa-result').innerText(),/does not create jurisdiction/);
   if(reducedMotion==='reduce'&&width===320)await page.locator('.pa-workbench').screenshot({path:`${out}/final-320-jurisdiction.png`});
   await page.locator('.pa-receipts textarea').fill('I would require a check and keep an appeal.');
   assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storage,'No workshop storage, knowledge score, completion or XP writes');
   const tooSmall=await page.locator('.pa-workshop :is(button,select,summary,textarea)').evaluateAll(es=>es.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<44}).map(e=>({tag:e.tagName,text:e.textContent?.trim(),height:e.getBoundingClientRect().height})));assert.deepEqual(tooSmall,[],'Workshop controls must be at least 44px high');
   await noOverflow(page,width);
   if(reducedMotion==='no-preference'){
    await page.locator('.tt-intro').scrollIntoViewIfNeeded();await paint(page);assert.equal(await page.locator('.pa-workbench').getAttribute('data-motion-paused'),'true','Offscreen workbench must pause');
   }
   const sourceLinks=await page.locator('.pa-sources a[href^="https:"]').evaluateAll(es=>es.map(e=>e.getAttribute('href')));assert.equal(sourceLinks.length,4);
   assert.equal(await page.locator('.pa-return a').getAttribute('href'),'/');
   console.log(JSON.stringify({viewport:width,motion:reducedMotion,passed:true}));result.runs.push({width,reducedMotion,branches:9,keyboard:'Enter and Space; result focus',overflow:false,motion:'actual movement/local pause/finite end/offscreen or reduced',storage:'unchanged',sourceLinks});
  }catch(error){await page.screenshot({path:`${out}/failure-${width}-${reducedMotion}.png`});throw error;}finally{await context.close();}
 }
 assert.deepEqual(result.errors,[]);result.passed=true;await writeFile(`${out}/${process.env.POLICY_QA_WIDTHS||process.env.POLICY_QA_REDUCED_ONLY?'focused-results':'results'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
