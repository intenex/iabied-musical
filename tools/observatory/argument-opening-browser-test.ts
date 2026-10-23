/** Local UI checks for argument orientation and access to the existing full argument. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-third-root/argument';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const errors:string[]=[],blocked:string[]=[],checks:unknown[]=[];
try{
 for(const [width,height,reducedMotion] of [[320,568,'reduce'],[390,667,'no-preference'],[1440,900,'reduce']] as const){
  const context=await browser.newContext({viewport:{width,height},reducedMotion,serviceWorkers:'block'});
  await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(u.origin!==origin||r.method()!=='GET'||u.pathname.startsWith('/api/')){blocked.push(r.url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/map');await page.locator('.ao-opening').waitFor();await page.evaluate(()=>document.fonts.ready);
  const storage=await page.evaluate(()=>({local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)}));
  assert.equal(await page.locator('.ao-full-map').getAttribute('open'),null);
  await page.screenshot({path:`${out}/entry-${width}.jpg`,quality:82});
  const overview=page.locator('.ao-opening');
  for(let i=0;i<4;i++){
   const step=page.locator('.ao-steps button').nth(i);await step.focus();await page.keyboard.press('Enter');
   assert.equal(await step.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.ao-scene:visible').getAttribute('data-step'),String(i));
   const aside=overview.getByRole('button',{name:'Suppose this step does not hold',exact:false});await aside.click();assert.equal(await page.locator('.ao-scene:visible').getAttribute('data-aside'),'true');assert.match(await page.locator('.ao-aside-result').innerText(),/testing an assumption/);
   await overview.getByRole('button',{name:'Restore this step',exact:false}).click();assert.equal(await page.locator('.ao-aside-result').count(),0);
  }
  assert.match(await page.locator('.ao-copy').innerText(),/authors conclude/);assert.match(await page.locator('.ao-question').innerText(),/near-certainty is strongly disputed/);
  await page.locator('.ao-current').screenshot({path:`${out}/conclusion-${width}.jpg`,quality:82});
  await overview.getByRole('button',{name:'Explore the full map of 13 claims',exact:false}).click();await page.waitForFunction(()=>document.activeElement?.id==='ob-whole-argument');assert.notEqual(await page.locator('.ao-full-map').getAttribute('open'),null);
  assert.equal(await page.getByRole('combobox',{name:'Select an argument premise'}).locator('option').count(),13);
  await overview.getByRole('button',{name:'Inspect this claim and its sources',exact:false}).click();await page.waitForURL(/#\/map\/conclusion$/);await page.waitForFunction(()=>document.activeElement?.id==='ob-atlas-selected-claim');assert.notEqual(await page.locator('.ao-full-map').getAttribute('open'),null);
  await page.locator('#ob-atlas-claim-title').waitFor();
  await page.getByText('Optional: test whether the evidence supports a claim',{exact:true}).click();await page.locator('.ib-bridge').waitFor({state:'visible'});
  assert.deepEqual(await page.evaluate(()=>({local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)})),storage);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(reducedMotion==='no-preference'){
   await page.goto(base+'#/map');await page.locator('.ao-opening').waitFor();await page.locator('.ao-current').scrollIntoViewIfNeeded();
   await overview.getByRole('button',{name:'Play through',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.ao-scene')?.getAttribute('data-step')==='1',{},{timeout:9000});await overview.getByRole('button',{name:'Pause',exact:true}).click();const step=await page.locator('.ao-scene:visible').getAttribute('data-step');await page.waitForTimeout(150);assert.equal(await page.locator('.ao-scene:visible').getAttribute('data-step'),step);
   await overview.getByRole('button',{name:'Play through',exact:true}).click();await page.locator('.ob-footer').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('.ao-opening')?.getAttribute('data-playing')==='false');
  }else assert.equal(await overview.getByRole('button',{name:'Play through',exact:true}).count(),0);
  checks.push({width,height,reducedMotion,verified:['four keyboard-accessible illustrated steps','reversible assumption counterfactual','full 13-claim map disclosure','direct source/claim route and focus','existing inference exercise remains accessible','no storage or provider writes','no overflow','motion control/preference']});await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);await writeFile(`${out}/result.json`,JSON.stringify({base,checks,errors,blocked},null,2));console.log(JSON.stringify({passed:checks.length,out}));
}finally{await browser.close();}
