/** Local mechanism/return-focus regression. All API, external and non-GET traffic is blocked. */
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {INCIDENT_PATTERNS} from '../../src/observatory/incident-pattern-content.ts';
import {RESEARCH_STUDIES} from '../../src/observatory/research/index.ts';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin,output=process.env.OBSERVATORY_QA_OUT??new URL('../../out/observatory-qa/forty-ninth-research/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const checks:any[]=[],errors:string[]=[],blocked:any[]=[];
try{for(const width of [320,390,1440])for(const motion of ['reduce','no-preference'] as const){
 const context=await browser.newContext({viewport:{width,height:844},reducedMotion:motion});
 await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin===origin&&request.method()==='GET'&&!url.pathname.startsWith('/api/'))return route.continue();blocked.push({url:request.url(),method:request.method()});return route.abort();});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 await page.goto(`${base}#/research`);await page.locator('#incident-entry-title').waitFor();
 const before=await page.evaluate(()=>JSON.stringify(localStorage));
 assert.equal(await page.locator('.ip-patterns').getAttribute('open'),null);
 assert.equal(await page.locator('.ip-flow').getAttribute('data-playing'),'false');
 const summary=page.locator('.ip-patterns>summary');await summary.focus();await page.keyboard.press('Enter');
 assert.equal(await page.locator('.ip-patterns').getAttribute('open'),'');
 for(const item of INCIDENT_PATTERNS){
  await page.getByLabel('Choose an access pattern').selectOption(item.id);
  const lab=page.locator('.ip-patterns');await lab.locator('.ip-route-choice').scrollIntoViewIfNeeded();
  assert.equal(await lab.locator('.ip-flow').getAttribute('data-pattern'),item.id);
  assert.ok(await lab.locator('.ip-map-node').count()>=3);
  assert.equal(await lab.locator('.ip-full').getAttribute('href'),`#/research/${item.studyId}`);
  assert.equal(await lab.locator('.ip-compare>a').getAttribute('href'),`#/research/${item.compareId}`);
  await lab.getByRole('button',{name:item.expectedLabel,exact:true}).click();assert.equal(await lab.locator('.ip-flow').getAttribute('data-route'),'expected');
  const expectedPath=await lab.locator('.ip-path-expected[data-active=true]').getAttribute('d');
  await lab.getByRole('button',{name:item.reportedLabel,exact:true}).click();assert.equal(await lab.locator('.ip-flow').getAttribute('data-route'),'reported');
  assert.notEqual(await lab.locator('.ip-path-reported[data-active=true]').getAttribute('d'),expectedPath);
  const minSize=await lab.locator('.ip-map-node>strong').evaluateAll(xs=>Math.min(...xs.map(x=>parseFloat(getComputedStyle(x).fontSize))));assert.ok(minSize>=12);
  const controlSizes=await lab.locator('select,button,.ip-full,.ip-compare>a,.ip-primary>a').evaluateAll(xs=>xs.map(x=>({tag:x.tagName,text:x.textContent?.slice(0,25),h:x.getBoundingClientRect().height})));assert.ok(controlSizes.every(x=>x.h>=44),JSON.stringify(controlSizes));
  assert.equal(await lab.locator('svg text').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  const trace=lab.getByRole('button',{name:'Trace this route'});await trace.focus();await page.keyboard.press('Enter');
  await page.waitForTimeout(180);
  const mid=Number(await lab.locator('.ip-flow').getAttribute('data-progress'));
  if(motion==='reduce')assert.equal(mid,1);else assert.ok(mid>0&&mid<1,`mid ${mid}`);
  await page.waitForTimeout(950);assert.equal(await lab.locator('.ip-flow').getAttribute('data-progress'),'1.000');assert.equal(await lab.locator('.ip-flow').getAttribute('data-playing'),'false');
  assert.equal(await trace.evaluate(x=>x===document.activeElement),true);
  checks.push({width,motion,pattern:item.id,mid,minSize,controlMinimum:Math.min(...controlSizes.map(x=>x.h))});
 }
 if(motion==='no-preference'){
  const trace=page.locator('.ip-trace>button');await trace.click();await page.waitForTimeout(100);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);assert.equal(await page.locator('.ip-flow').getAttribute('data-playing'),'false');assert.equal(await page.locator('.ip-flow').getAttribute('data-progress'),'1.000');
 }
 // Keep current search/filter state through both kinds of internal detour.
 await page.getByLabel('Search research & incidents').fill('Hugging Face');
 const previous=await page.locator('.ob-research-count').innerText();
 await page.getByLabel('Choose an access pattern').selectOption('injection');
 assert.match(await page.locator('.ip-compare').innerText(),/Authorized security test/);
 for(const selector of ['.ip-full','.ip-compare>a']){
  await page.locator('.ip-route-choice>button').first().click();
  const link=page.locator(selector),href=await link.getAttribute('href');await link.click();await page.locator('.ob-dossier h1').waitFor();
  await page.getByRole('link',{name:'The research collection',exact:false}).first().click();await page.locator('#incident-entry-title').waitFor();
  await page.waitForFunction(href=>document.activeElement?.getAttribute('href')===href,href);
  assert.equal(await page.getByLabel('Choose an access pattern').inputValue(),'injection');
  assert.equal(await page.locator('.ip-flow').getAttribute('data-route'),'expected');
  assert.equal(await page.locator('.ip-patterns').getAttribute('open'),'');
  assert.equal(await page.getByLabel('Search research & incidents').inputValue(),'Hugging Face');assert.equal(await page.locator('.ob-research-count').innerText(),previous);
 }
 const source=page.locator('.ip-primary>a').first();await source.focus();const popupPromise=page.waitForEvent('popup');await page.keyboard.press('Enter');const popup=await popupPromise;await popup.waitForTimeout(100);await popup.close();await page.bringToFront();assert.equal(await source.evaluate(x=>x===document.activeElement),true);
 assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before);
 assert.match(await page.locator('.ob-research-count').innerText(),new RegExp(`of ${RESEARCH_STUDIES.length} records`));
 await page.getByLabel('Choose an access pattern').selectOption('containment');await page.locator('.ip-workbench').scrollIntoViewIfNeeded();
 if(motion==='reduce')await page.screenshot({path:`${output}/final-${width}.png`});
 await summary.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.ip-patterns').getAttribute('open'),null);assert.equal(await page.locator('.ip-flow').getAttribute('data-playing'),'false');
 await context.close();
}
assert.deepEqual(errors,[]);await writeFile(`${output}/check.json`,JSON.stringify({checks,errors,blocked,contexts:6,records:RESEARCH_STUDIES.length},null,2));console.log(JSON.stringify({contexts:6,patternChecks:checks.length,errors,blocked:blocked.length}));
}finally{await browser.close();}
