/** Local browser verification: no paid/provider calls, no background jobs. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-second-root/search';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
try{
 for(const [width,height,reducedMotion] of [[320,568,'reduce'],[390,667,'no-preference'],[1440,900,'reduce']] as const){
  const context=await browser.newContext({viewport:{width,height},reducedMotion,serviceWorkers:'block'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||request.method()!=='GET'||url.pathname.startsWith('/api/')){blocked.push(request.url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#/research');await page.locator('.ob-research').waitFor();await page.evaluate(()=>document.fonts.ready);
  const storage=await page.evaluate(()=>({local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)}));
  await page.getByRole('link',{name:'Go to the collection',exact:false}).click();
  const search=page.getByRole('searchbox',{name:'Search research & incidents'}),refine=page.locator('.ob-search-refine>summary');
  assert.equal(await page.locator('.ob-search-refine').getAttribute('open'),null);
  await page.screenshot({path:`${out}/collection-${width}.jpg`,quality:78});
  await search.fill('Can we turn it off?');assert.equal(await page.locator('.ob-study-card').count(),0);
  const start=page.getByRole('button',{name:/Can we turn it off\?/});await start.focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.activeElement?.id==='research-results');assert.equal(await search.inputValue(),'shutdown');assert.equal(await page.locator('.ob-study-card').count(),3);assert.equal(await page.locator('.ob-study-title').first().getAttribute('href'),'#/research/shutdown-resistance');
  assert.match(await page.locator('.ob-search-choice').innerText(),/do not all reach the same conclusion/);
  await page.screenshot({path:`${out}/shutdown-${width}.jpg`,quality:78});
  const link=page.locator('.ob-study-title[href="#/research/shutdown-resistance"]');await link.click();await page.locator('.ob-dossier').waitFor();await page.getByRole('link',{name:'← The research collection',exact:true}).click();
  await page.waitForFunction(()=>document.activeElement?.getAttribute('href')==='#/research/shutdown-resistance');assert.equal(await search.inputValue(),'shutdown');assert.equal(await page.locator('.ob-search-choice').count(),1);
  await page.getByRole('button',{name:'Clear question starting point'}).click();await page.waitForFunction(()=>document.activeElement?.getAttribute('type')==='search');assert.equal(await search.inputValue(),'');
  await search.fill('Hugging Face');assert.equal(await page.locator('.ob-study-card').count(),1);
  await refine.focus();await page.keyboard.press('Enter');await page.getByRole('combobox',{name:'What kind of result?'}).selectOption('progress');assert.equal(await page.locator('.ob-study-card').count(),0);
  await page.getByRole('button',{name:'Clear filters · keep search words'}).click();await page.waitForFunction(()=>document.activeElement?.parentElement?.classList.contains('ob-search-refine'));assert.equal(await search.inputValue(),'Hugging Face');assert.equal(await page.locator('.ob-study-card').count(),1);
  await search.fill('How do we look inside AI?');await page.getByRole('button',{name:/Can we understand how it works\?/}).click();assert.equal(await page.getByRole('button',{name:'Inside the model',exact:true}).getAttribute('aria-pressed'),'true');assert(await page.locator('.ob-study-card').count()>3);
  await page.getByRole('button',{name:'Clear question starting point'}).click();await search.fill('zzNoSuchResearch');assert.equal(await page.locator('.ob-search-suggestion').count(),0);await page.getByRole('button',{name:'Reset search & filters'}).click();assert.equal(await search.inputValue(),'');
  const questions=page.locator('.ob-question-search>summary');await questions.focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:/What has already gone wrong\?/}).click();assert.equal(await page.getByRole('combobox',{name:'Evidence type'}).inputValue(),'incident');assert.equal(await page.locator('.ob-study-card').count()>0,true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(await page.evaluate(()=>({local:JSON.stringify(localStorage),session:JSON.stringify(sessionStorage)})),storage);
  checks.push({width,height,reducedMotion,verified:['explicit question starting point','filter reset is visibly disclosed','source-return query/filter/focus preservation','native question and filter disclosure keyboard','unknown query remains unknown','no storage writes','no overflow']});await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);await writeFile(`${out}/result.json`,JSON.stringify({base,checks,errors,blocked},null,2));console.log(JSON.stringify({passed:checks.length,out}));
}finally{await browser.close();}
