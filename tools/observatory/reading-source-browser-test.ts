/** Reading a source should preserve the learner's classified claims and current lens. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtyeighth-root-audit/repair';
await mkdir(out,{recursive:true});
const kinds=['observed finding','argument or inference','analogy or scenario','authored toy model','observed finding','analogy or scenario'];
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[];
try{for(const [width,height] of [[320,400],[390,844],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  const errors:string[]=[],blocked:string[]=[];
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==base.origin||request.method()!=='GET'||url.pathname.startsWith('/api/')){blocked.push(`${request.method()} ${url.href}`);return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base}#/sources`);await page.locator('.rr-optional-desk > summary').click();await page.locator('.rr-workbench').waitFor();
  const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
  const cases=width===390?[0,1,2,3,4,5]:[0,3];let readers=0,tabs=0;
  for(const [examined,index] of cases.entries()){
    await page.locator('.rr-case-nav button').nth(index).click();
    await page.getByRole('button',{name:`File as an ${kinds[index]}`,exact:true}).click();
    await page.getByRole('button',{name:'How it was made',exact:true}).click();
    const title=await page.locator('.rr-claim-sheet h3').innerText();
    const internal=page.locator('.rr-source-links a[href^="#/"]');
    for(let n=0;n<await internal.count();n++){
      const trigger=internal.nth(n),href=await trigger.getAttribute('href');
      await trigger.focus();await page.keyboard.press('Enter');
      const dialog=page.getByRole('dialog');await dialog.waitFor();readers++;
      assert.equal(new URL(page.url()).hash,'#/sources');
      assert.equal(await dialog.getByRole('button',{name:'Close source'}).evaluate(element=>element===document.activeElement),true);
      const bounds=await dialog.evaluate(element=>{const b=element.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,overflow:element.scrollWidth-element.clientWidth};});
      assert(bounds.top>=0&&bounds.bottom<=height&&bounds.left>=0&&bounds.right<=width&&bounds.overflow<=1);
      if(index===0&&n===0){
        await page.screenshot({path:`${out}/reader-${width}.jpg`,type:'jpeg',quality:75});
        await dialog.getByText('Explore the visual explanation',{exact:true}).click();
        await dialog.locator('[data-source-visual="ready"]').waitFor();
      }
      if(n===0){
        // Wait for the actual new tab and its mounted content below; the opener
        // does not navigate when this noreferrer link opens a separate context.
        const [tab]=await Promise.all([context.waitForEvent('page'),dialog.getByRole('link',{name:'Full context in a new tab'}).click({noWaitAfter:true})]);
        await tab.waitForLoadState('domcontentloaded');await tab.locator('h1').waitFor();
        assert.equal(new URL(tab.url()).hash,href);
        assert.deepEqual(await tab.evaluate(()=>({opener:!!window.opener,referrer:document.referrer})),{opener:false,referrer:''});
        await tab.close();tabs++;
      }
      if(n%2)await dialog.getByRole('button',{name:'Close source'}).click();else await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      assert.equal(await trigger.evaluate(element=>element===document.activeElement),true);
      assert.equal(await page.locator('.rr-examined').count(),examined+1);
      assert.equal(await page.locator('.rr-claim-sheet h3').innerText(),title);
      assert.equal(await page.locator('.rr-lens-heading button[aria-pressed=true]').innerText(),'How it was made');
    }
  }
  assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
  assert.equal(await page.evaluate(()=>document.documentElement.style.overflow),'');
  await page.getByRole('button',{name:'Try this one again',exact:true}).click();
  assert.equal(await page.locator('.rr-examined').count(),cases.length-1);
  assert.equal(await page.getByRole('button',{name:'File as an observed finding',exact:true}).evaluate(element=>element===document.activeElement),true);
  await page.reload();await page.locator('.rr-optional-desk > summary').click();await page.locator('.rr-workbench').waitFor();assert.equal(await page.locator('.rr-examined').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  checks.push({width,height,cases:cases.length,readers,tabs,choicesAndLensPreserved:true,exactFocus:true,noStorageWrites:true,retryAndReload:true,errors,blocked});
  await context.close();
}await writeFile(`${out}/receipt.json`,JSON.stringify({checks},null,2));console.log(JSON.stringify({passed:checks.length}));}finally{await browser.close();}
