/** Manual local-only replay of reported aggregate data; no model/assay/provider calls. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.SCIENCE_BENEFITS_OUT??'out/observatory-qa/thirtyfourth-science-build';
await mkdir(output,{recursive:true});const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce'});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(req.method())){blocked.push(`${req.method()} ${url.pathname}`);return route.abort();}return route.continue();});
  await page.goto(`${base}#/objections/benefits`);const entry=page.getByRole('link',{name:'Try a real scientific benefit: choose the next experiment →'});await entry.click();const exhibit=page.locator('.sb-exhibit');await exhibit.waitFor();
  assert.equal(await page.locator('.ci-chosen').count(),0,'No interpretation is preselected by direct entry');assert.equal(await page.locator('.ci-choices').count(),1);assert.equal(await page.locator('.sb-exhibit').count(),1);
  await page.locator('.cd-sockets>button').first().click();assert.match(await page.locator('.cd-pin-record').innerText(),/No interpretation selected/);assert.match(await page.locator('.cd-pin-record').innerText(),/A scientific search/);await page.locator('.cd-sockets>button').first().click();
  const rackButtons=exhibit.locator('.sb-rack-choices button');assert.equal(await rackButtons.count(),3);assert.equal(await exhibit.locator('.sb-wells i').count(),240);assert.equal(await exhibit.locator('.sb-wells .is-hit').count(),0);
  await rackButtons.nth(1).focus();await page.keyboard.press('Space');assert.equal(await rackButtons.nth(1).getAttribute('aria-pressed'),'true');assert.match(await exhibit.locator('.sb-receipt').innerText(),/different chemistry/);
  const reveal=exhibit.getByRole('button',{name:/Reveal the experiments/});await reveal.click();assert.equal(await exhibit.locator('.sb-wells .is-hit').count(),9);assert.match(await exhibit.locator('.sb-tally').innerText(),/9[\s\S]*240/);
  const action=await exhibit.locator('.sb-primary').boundingBox(),result=await exhibit.locator('.sb-tally').boundingBox();assert.ok(action&&result);assert.ok(Math.max(action.y+action.height,result.y+result.height)-Math.min(action.y,result.y)<330,'Action and result fit together');
  await rackButtons.nth(0).click();await exhibit.getByRole('button',{name:/Reveal the experiments/}).click();assert.equal(await exhibit.locator('.sb-wells .is-hit').count(),40);
  await rackButtons.nth(2).click();await exhibit.getByRole('button',{name:/Reveal the experiments/}).click();assert.equal(await exhibit.locator('.sb-wells .is-hit').count(),0);assert.match(await exhibit.locator('.sb-tally').innerText(),/0[\s\S]*240/);
  assert.deepEqual(await exhibit.locator('.sb-results>div>strong').allTextContents(),['40 / 240','9 / 240','0 / 240']);
  await rackButtons.nth(1).click();assert.equal(await exhibit.locator('.sb-wells .is-hit').count(),9);assert.deepEqual(await exhibit.locator('.sb-results>div>strong').allTextContents(),['40 / 240','9 / 240','0 / 240']);
  await exhibit.screenshot({path:`${output}/bench-${width}.png`});
  await exhibit.getByText('Follow abaucin: what became useful, and for whom?',{exact:true}).click();await exhibit.getByRole('button',{name:'Patient outcome',exact:true}).click();assert.match(await exhibit.locator('.sb-evidence-scene').innerText(),/NOT ESTABLISHED HERE/);
  await exhibit.getByRole('button',{name:'Established patient benefit',exact:true}).click();assert.match(await exhibit.locator('.sb-inference').innerText(),/do not establish human safety or efficacy/);
  await exhibit.getByRole('button',{name:'No useful result',exact:true}).click();assert.match(await exhibit.locator('.sb-inference').innerText(),/useful before a medicine/);
  await exhibit.getByRole('button',{name:'A promising, tested lead',exact:true}).click();assert.match(await exhibit.locator('.sb-inference').innerText(),/counts/);assert.match(await exhibit.locator('.sb-update').innerText(),/11 JULY 2026[\s\S]*bacteria from patients/);
  if(width===320)await exhibit.locator('.sb-follow').screenshot({path:`${output}/evidence-boundary-320.png`});
  await exhibit.getByText('Can a research tool itself be a delivered benefit?',{exact:true}).click();assert.match(await exhibit.locator('.sb-library').innerText(),/200 million/);await exhibit.getByRole('button',{name:'A patient outcome',exact:true}).focus();await page.keyboard.press('Space');assert.match(await exhibit.locator('.sb-library').innerText(),/not experimentally solved/);
  await page.waitForFunction(()=>{const bounds=document.querySelector('.sb-library')?.getBoundingClientRect();return bounds&&bounds.top>=-1&&bounds.bottom<=innerHeight+1;});assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'A patient outcome','Revealing the boundary retains the selected button focus');
  const controls=await exhibit.locator('button,summary,a').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>({label:n.textContent,height:n.getBoundingClientRect().height})));for(const item of controls)assert.ok(item.height>=43.5,`${item.label}: ${item.height}`);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
  await exhibit.getByRole('button',{name:'Reset bench',exact:true}).click();assert.deepEqual(await exhibit.locator('.sb-results>div>strong').allTextContents(),['Sealed','Sealed','Sealed']);assert.equal(await rackButtons.first().getAttribute('aria-pressed'),'true');
  await exhibit.getByRole('button',{name:'Open all three receipts'}).click();assert.deepEqual(await exhibit.locator('.sb-results>div>strong').allTextContents(),['40 / 240','9 / 240','0 / 240']);
  await page.locator('.ci-choices button').first().click();assert.equal(await page.locator('.sb-exhibit').count(),1);assert.deepEqual(await exhibit.locator('.sb-results>div>strong').allTextContents(),['40 / 240','9 / 240','0 / 240'],'Choosing a reading keeps experiment state');
  await page.locator('.cd-sockets>button').first().click();assert.match(await page.locator('.cd-pin-record').innerText(),/A scientific search/);assert.equal(await page.locator('.cd-pin-record>a').getAttribute('href'),'https://people.csail.mit.edu/tommi/papers/s41589-023-01349-8.pdf');
  await page.locator('.ci-sources button').filter({hasText:'A customer-support rollout'}).click();assert.equal(await page.locator('.cs-workplace').count(),1);await page.locator('.ci-sources button').filter({hasText:'Open-weight release'}).click();assert.equal(await page.locator('.cs-copies').count(),1);assert.match(await page.locator('.cd-pin-record').innerText(),/A scientific search/);
  checks.push({width,action,result,controls:controls.length,numericalReceipts:[40,9,0],unselectedDirectEntry:true,stableCourtState:true,existingExhibits:true});await context.close();
 }
 const motionContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});const motionPage=await motionContext.newPage();motionPage.on('pageerror',error=>errors.push(error.message));
 await motionPage.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(req.method())){blocked.push(`${req.method()} ${url.pathname}`);return route.abort();}return route.continue();});
 await motionPage.goto(`${base}#/court/benefits`);const motionExhibit=motionPage.locator('.sb-exhibit');await motionExhibit.waitFor();await motionExhibit.getByRole('button',{name:'Pause motion',exact:true}).click();await motionExhibit.getByRole('button',{name:/Reveal the experiments/}).click();
 assert.equal(await motionExhibit.getAttribute('data-paused'),'true');assert.equal(await motionExhibit.locator('.sb-rack-object').evaluate(node=>getComputedStyle(node).animationPlayState),'paused');
 await motionExhibit.getByRole('button',{name:'Resume motion',exact:true}).click();assert.equal(await motionExhibit.getAttribute('data-paused'),'false');
 const animations=await motionExhibit.locator('.sb-rack-object,.sb-wells .is-hit').evaluateAll(nodes=>nodes.map(node=>({duration:getComputedStyle(node).animationDuration,iterations:getComputedStyle(node).animationIterationCount})));assert.ok(animations.every(a=>a.iterations==='1'&&parseFloat(a.duration)<=.6),'All motion is finite and short');
 await motionPage.locator('.ob-court-record').scrollIntoViewIfNeeded();await motionPage.waitForFunction(()=>document.querySelector('.sb-exhibit')?.getAttribute('data-paused')==='true');
 await motionPage.goto(`${base}#/research/ai-antibiotic-discovery`);await motionPage.locator('.sb-exhibit').waitFor();assert.equal(await motionPage.locator('.sb-exhibit').count(),1);await motionPage.goto(`${base}#/research/alphafold-structure-prediction`);await motionPage.locator('.sb-library').waitFor();assert.match(await motionPage.locator('.sb-library').innerText(),/200 million/);await motionContext.close();checks.push({motion:'finite/pause/offscreen',researchRoutes:'source-specific'});
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);await writeFile(`${output}/browser-report.json`,JSON.stringify({base,checks,errors,blocked},null,2));console.log(JSON.stringify({passed:checks.length,errors,blocked},null,2));
}finally{await browser.close();}
