/** Local manual QA: reading references must preserve an unsaved fictional letter. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
const out=process.env.FUTURE_SOURCE_QA_OUT??'out/observatory-qa/fortieth-root-audit/fixed';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[];
try{for(const [width,height] of [[320,400],[390,664],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:width===390?'no-preference':'reduce',serviceWorkers:'block'});
  const errors:string[]=[],blocked:string[]=[],requests:string[]=[];
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());requests.push(request.url());if(url.origin!==base.origin||request.method()!=='GET'||url.pathname.startsWith('/api/')){blocked.push(url.pathname);return route.abort();}return route.continue();});
  const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}#/future`);await page.locator('.fw-workbench').waitFor();
  const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
  const words='QA-only fictional letter: keep our parks open, and leave room for doubt.';
  await page.locator('#future-recipient').fill('Tomorrow');await page.locator('#future-letter').fill(words);
  let readings=0;
  for(let condition=0;condition<3;condition++)for(let choice=0;choice<2;choice++){
    await page.locator('.fw-lens').nth(condition).click();await page.locator('.fw-choices button').nth(choice).click();
    await page.locator('.fw-evidence summary').click();
    const trigger=page.locator('.fw-evidence a'),world=await page.locator('.fw-workbench').getAttribute('data-world');
    const href=await trigger.getAttribute('href');
    await trigger.focus();await page.keyboard.press('Enter');
    const dialog=page.getByRole('dialog');await dialog.waitFor();
    assert.equal(new URL(page.url()).hash,'#/future');
    assert(await dialog.getByRole('button',{name:'Close source'}).evaluate(el=>document.activeElement===el));
    const bounds=await dialog.evaluate(el=>({left:el.getBoundingClientRect().left,top:el.getBoundingClientRect().top,right:el.getBoundingClientRect().right,bottom:el.getBoundingClientRect().bottom,overflow:el.scrollWidth-el.clientWidth}));
    assert(bounds.left>=0&&bounds.top>=0&&bounds.right<=width&&bounds.bottom<=height&&bounds.overflow<=1);
    assert.match(await dialog.innerText(),/Your letter and chosen conditions are still here/);
    if(condition===1&&choice===0){
      await dialog.locator('summary').filter({hasText:'Explore the visual explanation'}).click();
      await dialog.locator('[data-source-visual="ready"]').waitFor();
      await page.screenshot({path:`${out}/reader-${width}.jpg`,quality:80});
      const popup=context.waitForEvent('page');await dialog.getByRole('link',{name:'Full context in a new tab'}).click({noWaitAfter:true});const tab=await popup;
      await tab.waitForURL(url=>url.hash===href);await tab.locator('h1').first().waitFor();
      assert.deepEqual(await tab.evaluate(()=>({opener:!!window.opener,referrer:document.referrer})),{opener:false,referrer:''});await tab.close();
    }
    if(choice===0)await page.keyboard.press('Escape');else await dialog.getByRole('button',{name:'Close source'}).click();
    await dialog.waitFor({state:'hidden'});await page.waitForFunction(el=>document.activeElement===el,await trigger.elementHandle());assert(await trigger.evaluate(el=>document.activeElement===el));
    assert.equal(await page.locator('.fw-workbench').getAttribute('data-world'),world);
    assert.equal(await page.locator('#future-recipient').inputValue(),'Tomorrow');assert.equal(await page.locator('#future-letter').inputValue(),words);
    readings++;
  }
  const card=page.locator('.ob-future > .ob-source-peek .ob-source-peek-study').first();await card.locator('summary').click();
  const cardLink=card.getByRole('link',{name:'Study & context here'});await cardLink.click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');await page.waitForFunction(el=>document.activeElement===el,await cardLink.elementHandle());assert(await cardLink.evaluate(el=>document.activeElement===el));
  for(const link of [page.getByRole('link',{name:/Manage saved copies in Field Notes in a new tab/}),page.locator('.ob-future > .ob-source-peek .ob-source-peek-library'),page.getByRole('link',{name:/Open the Court of Possible Futures in a new tab/})]){
    const hash=await link.getAttribute('href');assert.equal(await link.getAttribute('target'),'_blank');
    const popup=context.waitForEvent('page');await link.click({noWaitAfter:true});const tab=await popup;await tab.waitForURL(url=>url.hash===hash);await tab.locator('h1').first().waitFor();
    assert.deepEqual(await tab.evaluate(()=>({opener:!!window.opener,referrer:document.referrer})),{opener:false,referrer:''});await tab.close();
    assert.equal(new URL(page.url()).hash,'#/future');assert.equal(await page.locator('#future-letter').inputValue(),words);
  }
  assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage,'Reading cannot auto-save private writing');
  assert(!requests.some(url=>url.includes('Tomorrow')||url.includes('QA-only')));assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await page.locator('#future-letter').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/retained-letter-${width}.jpg`,quality:80});
  checks.push({width,height,readings:readings+1,contextTabs:4,preserved:true,storageUnchanged:true,errors,blocked});await context.close();
}
await writeFile(`${out}/result.json`,JSON.stringify({base:base.href,checks,paidCalls:0},null,2));console.log(JSON.stringify({passed:checks.length}));
}finally{await browser.close();}
