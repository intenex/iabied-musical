/** Exact incident→claim→incident context, focus and return. Isolated local browser, no scoring or providers. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/incident-context';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],unexpected:string[]=[];
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.pathname==='/api/observatory'&&req.method()==='GET')return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});if(req.method()!=='GET'||url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')){unexpected.push(`${req.method()} ${url.pathname}`);return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',err=>errors.push(err.message));
  try{
   await page.goto(base+'#/research/hugging-face-agent-intrusion?journey=first-steps&stop=wish');
   const lab=page.locator('[data-incident-inference]');await lab.waitFor();
   await lab.getByRole('button',{name:/An enduring independent goal/}).click();
   await lab.getByRole('button',{name:/01 Share work/}).click();
   const assertArrival=async()=>{
    await page.waitForFunction(()=>document.activeElement?.hasAttribute('data-incident-inference'));
    assert.equal(await lab.getAttribute('data-inference'),'enduring');assert.equal(await lab.getAttribute('data-evidence'),'coordination');
    await page.evaluate(()=>document.fonts.ready);
    assert(await lab.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=-1&&r.top<innerHeight/2;}),'The selected instrument is actually in view');
    assert.match(page.url(),/journey=first-steps/);assert.match(page.url(),/stop=wish/);
    assert.equal(await page.evaluate(()=>localStorage.length),0,'A proposed link never records belief or learning');
   };
   await page.locator('.ii-dossier-entry .rb-endpoint-1 .rb-explore').click();
   await assertArrival();assert.match(page.url(),/#\/map\/agency/);
   await lab.getByRole('link',{name:'Return to the incident with this question'}).click();
   await assertArrival();assert.match(page.url(),/#\/research\/hugging-face-agent-intrusion/);
   await page.screenshot({path:`${out}/return-${width}.jpg`,type:'jpeg',quality:83});
   await page.goBack();await assertArrival();
   await page.reload();await assertArrival();
   await page.goto(base+'#/map/agency');await page.locator('#ob-atlas-selected-claim').waitFor();
   assert.equal(await page.locator('.ii-context-bridge').count(),0,'Plain agency entry stays generic');
   checks.push(`${width}px: chosen record/claim, trail context and visible focus survive dossier↔premise, browser back and reload; generic entry unchanged; no credit`);
  }catch(error){await page.screenshot({path:`${out}/failure-${width}.jpg`,type:'jpeg',quality:83});await writeFile(`${out}/failure.json`,JSON.stringify({error:String(error),url:page.url(),width,checks,errors,unexpected},null,2));throw error;}
  finally{await context.close();}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);console.log(JSON.stringify({checks,errors,unexpected},null,2));
}finally{await writeFile(`${out}/results.json`,JSON.stringify({checks,errors,unexpected},null,2));await browser.close();}
