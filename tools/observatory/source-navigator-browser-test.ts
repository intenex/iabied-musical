/** A citation must be reachable without completing an exercise or losing a search. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {RESEARCH_STUDIES,findStudies} from '../../src/observatory/research/index.ts';
import {BOOK_CHAPTERS} from '../../src/observatory/content.ts';

const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/source-navigator';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]}),checks=[];
try{for(const width of [320,390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage(),errors:string[]=[],blocked:string[]=[];
 await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==base.origin||request.method()!=='GET'||url.pathname.startsWith('/api/')){blocked.push(`${request.method()} ${url.href}`);return route.abort();}return route.continue();});
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(`${base}#/sources`);await page.locator('.sn-source').first().waitFor();
 const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
 assert.equal(await page.locator('.rr-optional-desk').evaluate(e=>(e as HTMLDetailsElement).open),false);
 assert.equal(await page.locator('.sn-source').count(),4);
 const input=page.getByRole('searchbox');
 for(const query of ['Hugging Face','monitoring','interpretability','benefits','2025']){
  await input.fill(query);
  assert.deepEqual(await page.locator('.sn-source').evaluateAll(elements=>elements.map(e=>e.getAttribute('data-source-id'))),findStudies({query}).slice(0,4).map(s=>s.id));
 }
 await page.getByRole('button',{name:'Hugging Face',exact:true}).click();
 const trigger=page.locator('.sn-source h3 a').first();await trigger.focus();await page.keyboard.press('Enter');
 const dialog=page.getByRole('dialog');await dialog.waitFor();
 assert.equal(new URL(page.url()).hash,'#/sources');
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);assert.equal(await input.inputValue(),'Hugging Face');
 await input.fill('no-matching-source-qzxv');assert.equal(await page.locator('.sn-source').count(),0);
 await page.getByRole('button',{name:'show the collection',exact:true}).click();
 assert.equal(await input.evaluate(e=>e===document.activeElement),true);
 await page.getByRole('button',{name:'Show 6 more sources',exact:true}).click();assert.equal(await page.locator('.sn-source').count(),10);
 await input.fill('Sleeper');await page.getByRole('button',{name:'Clear source search',exact:true}).click();
 assert.equal(await input.evaluate(e=>e===document.activeElement),true);assert.equal(await page.locator('.sn-source').count(),4);
 const hrefs=await page.locator('.sn-source-bottom a').evaluateAll(elements=>elements.map(e=>({href:(e as HTMLAnchorElement).href,target:(e as HTMLAnchorElement).target,rel:(e as HTMLAnchorElement).rel})));
 hrefs.forEach((a,i)=>{assert.equal(a.href,RESEARCH_STUDIES[i]?.source.url);assert.equal(a.target,'_blank');assert.match(a.rel,/noopener/);assert.match(a.rel,/noreferrer/);});
 await page.getByRole('button',{name:/Book chapters/}).click();assert.equal(await page.locator('.sn-chapters details').count(),14);
 await input.fill('2');assert.equal(await page.locator('.sn-chapters details').count(),1);assert((await page.locator('.sn-chapters summary').innerText()).includes(BOOK_CHAPTERS[1].title));
 await input.fill('7');await page.locator('.sn-chapters summary').click();assert.match(await page.locator('.sn-chapter-content').innerText(),/not a prediction/);assert.equal(await page.locator('.sn-original-book').getAttribute('href'),'https://ifanyonebuildsit.com/ii');
 const related=page.locator('.sn-related').first();await related.focus();await page.keyboard.press('Enter');await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await related.evaluate(e=>e===document.activeElement),true);assert.equal(await input.inputValue(),'7');
 await input.fill('14');await page.locator('.sn-chapters summary').click();assert.match(await page.locator('.sn-chapter-content').innerText(),/no separate chapter 14 appendix/);
 await page.screenshot({path:`${out}/book-${width}.jpg`,type:'jpeg',quality:75});
 await page.getByRole('button',{name:/Research & incidents/}).click();assert.equal(await input.inputValue(),'');await input.scrollIntoViewIfNeeded();
 await page.screenshot({path:`${out}/research-${width}.jpg`,type:'jpeg',quality:75});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(await page.locator('.rr-examined').count(),0);
 assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 checks.push({width,sourceSearches:5,sourceReturn:true,bookReturn:true,clearFocus:true,exactChapterSearch:true,originalLinks:true,noExerciseGate:true,noCreditOrStorage:true,errors,blocked});await context.close();
}await writeFile(`${out}/receipt.json`,JSON.stringify({checks},null,2));console.log(JSON.stringify({passed:checks.length}));}finally{await browser.close();}
