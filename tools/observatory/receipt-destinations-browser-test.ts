/** Verify every authored receipt destination against a running build. Isolated, read-only local browsing. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {CHALLENGE_METADATA} from '../../src/observatory/challenge-metadata.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/receipt-destinations';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
const errors:string[]=[],unexpected:string[]=[],checked:string[]=[];
await context.route('**/*',route=>{
 const request=route.request(),url=new URL(request.url());
 if(url.pathname==='/api/observatory'&&request.method()==='GET')return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});
 if(request.method()!=='GET'||url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')){unexpected.push(`${request.method()} ${url.pathname}`);return route.abort();}
 return route.continue();
});
const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
try{
 for(const item of CHALLENGE_METADATA){
  await page.goto(base+item.href);
  const target=page.locator(`[data-challenge-id="${item.id}"]`);await target.waitFor();
  if(!item.id.startsWith('drill-')){
   await page.waitForFunction(id=>document.activeElement?.getAttribute('data-challenge-id')===id,item.id);
   await page.evaluate(()=>document.fonts.ready);
   assert(await target.evaluate(el=>{const box=el.getBoundingClientRect();return box.top>=-1&&box.top<innerHeight*.7;}),`${item.id}: the focused question is actually in view`);
  }
  assert.equal(await target.count(),1,`${item.id}: exact question, no duplicate`);
  assert(await target.isVisible(),`${item.id}: optional content is open`);
  assert(await target.evaluate(el=>el.getBoundingClientRect().width>=280),`${item.id}: readable phone width`);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${item.id}: no page overflow`);
  assert.equal(await page.evaluate(()=>localStorage.length),0,`${item.id}: navigation writes no score or notebook`);
  checked.push(item.id);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log(`${checked.length} authored question destinations reopen correctly at 390px.`);
}catch(error){await page.screenshot({path:`${out}/failure.jpg`,type:'jpeg',quality:85});await writeFile(`${out}/failure.json`,JSON.stringify({error:String(error),url:page.url(),checked,errors,unexpected},null,2));throw error;}
finally{await writeFile(`${out}/results.json`,JSON.stringify({base,checked,errors,unexpected},null,2));await context.close();await browser.close();}
