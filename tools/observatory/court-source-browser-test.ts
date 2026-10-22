/** Source reading must not discard an unsaved personal evidence board. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtyseventh-court-build/source';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[];
try{for(const [width,height] of [[320,400],[390,844],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  const blocked:string[]=[],errors:string[]=[],requested:string[]=[];
  await context.route('**/*',route=>{
    const r=route.request(),url=new URL(r.url());requested.push(r.url());
    if(url.origin!==base.origin||r.method()!=='GET'||url.pathname.startsWith('/api/')){blocked.push(`${r.method()} ${url.pathname}`);return route.abort();}
    return route.continue();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}#/court`);await page.locator('.ob-court').waitFor();
  const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
  await page.locator('.ci-choices button').first().click();
  const reason=page.getByLabel('Your reason, disagreement, or evidence request');
  const words='PRIVATE-COURT-CHECK: I want to inspect the source before deciding.';
  await reason.fill(words);await page.locator('.cd-sockets button').first().click();
  await page.locator('.lane-challenge .cd-lane-note summary').click();
  await page.locator('#court-note-challenge').fill('Keep this separate objection too.');
  const peek=page.locator('.cd-cross-examination .ob-source-peek-study').first();
  await peek.locator('summary').click();
  const sourceLink=peek.getByRole('link',{name:'Study & context here',exact:false});
  const href=await sourceLink.getAttribute('href');
  await sourceLink.focus();await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  assert.equal(new URL(page.url()).hash,'#/court');
  assert.equal(await dialog.getByRole('button',{name:'Close source'}).evaluate(el=>el===document.activeElement),true);
  assert.equal(await dialog.getByText('Your board and writing are still here.',{exact:true}).count(),1);
  const bounds=await dialog.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,overflow:el.scrollWidth-el.clientWidth};});
  assert(bounds.left>=0&&bounds.top>=0&&bounds.right<=width&&bounds.bottom<=height&&bounds.overflow<=1);
  await page.screenshot({path:`${out}/reader-${width}.jpg`,type:'jpeg',quality:75});
  await dialog.locator('summary').filter({hasText:'Explore the visual explanation'}).click();
  await dialog.locator('[data-source-visual="ready"]').waitFor();
  const [tab]=await Promise.all([context.waitForEvent('page'),dialog.getByRole('link',{name:'Full context in a new tab'}).click()]);
  await tab.waitForLoadState('domcontentloaded');await tab.locator('h1').waitFor();
  assert.equal(new URL(tab.url()).hash,href);
  assert.deepEqual(await tab.evaluate(()=>({opener:!!window.opener,referrer:document.referrer})),{opener:false,referrer:''});
  await tab.close();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert.equal(await sourceLink.evaluate(el=>el===document.activeElement),true);
  assert.equal(await reason.inputValue(),words);assert.equal(await page.locator('.ob-court-pin').count(),1);
  assert.equal(await page.locator('#court-note-challenge').inputValue(),'Keep this separate objection too.');
  assert.equal(await peek.getAttribute('open'),'');
  assert.equal(await page.locator('.cd-cross-examination .ob-source-peek-library').getAttribute('target'),'_blank');
  assert.equal(await page.getByRole('link',{name:'Trace the full argument in a new tab'}).getAttribute('target'),'_blank');
  await sourceLink.click();await dialog.getByRole('button',{name:'Close source'}).click();
  assert.equal(await sourceLink.evaluate(el=>el===document.activeElement),true);
  // Links nested inside a source visualization must keep the private board too.
  await page.locator('#court-premise-select').selectOption('benefits');
  for(const [index,linkName,destination] of [[0,'Try the scientific bench in a new tab','#/court/benefits'],[1,'Inspect the resource and its limits in a new tab','#/research/alphafold-structure-prediction']] as const){
    const item=page.locator('.cd-cross-examination .ob-source-peek-study').nth(index);
    await item.locator('summary').click();
    const trigger=item.getByRole('link',{name:'Study & context here',exact:false});await trigger.click();
    await dialog.locator('summary').filter({hasText:'Explore the visual explanation'}).click();
    const embedded=dialog.getByRole('link',{name:linkName,exact:false});await embedded.waitFor();
    const [opened]=await Promise.all([context.waitForEvent('page'),embedded.click()]);
    await opened.waitForLoadState('domcontentloaded');await opened.locator('h1').waitFor();
    assert.equal(new URL(opened.url()).hash,destination);
    assert.deepEqual(await opened.evaluate(()=>({opener:!!window.opener,referrer:document.referrer})),{opener:false,referrer:''});
    await opened.close();assert.equal(new URL(page.url()).hash,'#/court');
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);
    assert.equal(await page.locator('.ob-court-pin').count(),1);
    assert.equal(await page.locator('#court-note-challenge').inputValue(),'Keep this separate objection too.');
  }
  await page.locator('#court-premise-select').selectOption('visible-behavior');assert.equal(await reason.inputValue(),words);
  assert.equal(await page.evaluate(()=>document.documentElement.style.overflow),'');
  assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
  assert(!requested.some(url=>url.includes('PRIVATE-COURT-CHECK')));
  await page.getByRole('button',{name:'Clear this board draft',exact:true}).click();assert.equal(await page.locator('.ob-court-pin').count(),0);
  await page.reload();await page.locator('.ob-court').waitFor();assert.equal(await page.locator('.ob-court-pin').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  checks.push({width,height,bounds,readingAndBoardPreserved:true,newTabContext:true,embeddedVisualNewTabs:2,exactFocusReturn:true,noStorageWrites:true,clearAndReload:true,errors,blocked});
  await context.close();
}await writeFile(`${out}/receipt.json`,JSON.stringify({checks},null,2));console.log(JSON.stringify({passed:checks.length}));}finally{await browser.close();}
