/** Local manual QA: reach the explanation and originals without losing the originating draft. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Locator} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-first-root/navigation';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[];
try{for(const [width,height] of [[320,400],[390,667],[1440,900]]){
 const context=await browser.newContext({viewport:{width,height},reducedMotion:width===390?'no-preference':'reduce',serviceWorkers:'block'});
 const errors:string[]=[],blocked:string[]=[];
 await context.route('**/*',route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==base.origin||u.pathname.startsWith('/api/')||req.method()!=='GET'){blocked.push(req.url());return route.abort();}return route.continue();});
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}#/future`);await page.locator('.fw-workbench').waitFor();
 const words='A fictional QA letter about keeping a garden open.';
 await page.locator('#future-letter').fill(words);await page.locator('.fw-evidence summary').click();
 const trigger=page.locator('.fw-evidence a');await trigger.click();const dialog=page.getByRole('dialog');await dialog.waitFor();
 const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),background=await page.evaluate(()=>window.scrollY);
 async function visibleTarget(target:Locator){
  const bounds=await target.evaluate(el=>{const r=el.getBoundingClientRect(),d=el.closest('dialog')!,top=d.querySelector('header')!.getBoundingClientRect().bottom,bottom=d.querySelector('footer')!.getBoundingClientRect().top;return {top:r.top,bottom:r.bottom,headerBottom:top,footerTop:bottom};});
  assert(bounds.top>=bounds.headerBottom-1&&bounds.bottom<=bounds.footerTop+1,JSON.stringify(bounds));return bounds;
 }
 const nav=dialog.getByRole('navigation',{name:'Move around this source'});
 await nav.getByRole('button',{name:'Visual',exact:true}).focus();await page.keyboard.press('Enter');
 await dialog.locator('[data-source-visual="ready"]').waitFor();
 const visualSummary=dialog.locator('.ob-guide-source-visual > summary');
 await page.waitForFunction(el=>document.activeElement===el,await visualSummary.elementHandle());
 const visualBounds=await visibleTarget(visualSummary);
 const visual=await dialog.locator('[data-source-visual="ready"]').elementHandle();
 await page.screenshot({path:`${out}/visual-${width}.jpg`,quality:78});
 await nav.getByRole('button',{name:'Sources',exact:true}).click();
 const original=dialog.locator('.ob-guide-source-links a').first();
 await page.waitForFunction(el=>document.activeElement===el,await original.elementHandle());
 assert((await original.getAttribute('href'))?.startsWith('https://'));
 const sourceBounds=await visibleTarget(original);await page.screenshot({path:`${out}/sources-${width}.jpg`,quality:78});
 await nav.getByRole('button',{name:'In brief',exact:true}).click();
 await page.waitForFunction(el=>document.activeElement===el,await dialog.locator('.ob-guide-source-overview').elementHandle());
 assert(await visual!.evaluate(el=>el.isConnected),'Section jumps must not remount or reset the instrument');
 assert.equal(await page.evaluate(()=>window.scrollY),background);
 await page.screenshot({path:`${out}/summary-${width}.jpg`,quality:78});
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await page.waitForFunction(el=>document.activeElement===el,await trigger.elementHandle());
 assert.equal(await page.locator('#future-letter').inputValue(),words);
 assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
 // Claims without a research instrument still offer summary and original sources.
 await page.goto(`${base}#/sources`);await page.locator('.rr-case-nav button').nth(1).click();
 await page.getByRole('button',{name:'File as an argument or inference',exact:true}).click();
 await page.locator('.rr-source-links a[href^="#/map/"]').click();await dialog.waitFor();
 assert.equal(await dialog.getByRole('button',{name:'Visual',exact:true}).count(),0);
 await dialog.getByRole('button',{name:'Sources',exact:true}).focus();await page.keyboard.press('Space');
 const claimOriginal=dialog.locator('.ob-guide-source-links a').first();await page.waitForFunction(el=>document.activeElement===el,await claimOriginal.elementHandle());await visibleTarget(claimOriginal);
 await dialog.getByRole('button',{name:'Close source'}).click();assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 checks.push({width,height,visualBounds,sourceBounds,instrumentRetained:true,draftAndStorageRetained:true,claimSources:true,errors,blocked});await context.close();
}await writeFile(`${out}/result.json`,JSON.stringify({base:base.href,checks,paidCalls:0},null,2));console.log(JSON.stringify({passed:checks.length}));}finally{await browser.close();}
