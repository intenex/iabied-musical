/** Local evidence replay checks. External popups are stubbed; primary verification uses a separate context. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {NO_APP_COPY} from '../../render/browser.ts';
import {SLEEPER_TRIGGER_SOURCE} from '../../src/observatory/sleeper-trigger-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://localhost:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUTPUT??new URL('../../out/observatory-qa/forty-fifth-research/',import.meta.url).pathname;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],requests:unknown[]=[],layout:unknown[]=[];
const context=await browser.newContext({reducedMotion:'reduce'});
const origin=new URL(base).origin;
await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(request.method()!=='GET'||url.pathname.startsWith('/api/')||url.origin!==origin){requests.push({url:request.url(),method:request.method(),blocked:true});if(request.method()==='GET'&&url.origin==='https://arxiv.org')return route.fulfill({status:200,contentType:'text/html',body:'<p>External source placeholder for the local popup return test. Live source checked separately.</p>'});return route.abort();}return route.continue();});
const page=await context.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
try{
 for(const width of [320,390,1440]){console.log('viewport',width);
  await page.setViewportSize({width,height:1000});await page.goto(`${base}#/research/sleeper-agents`);await page.reload();const lab=page.locator('.st-lab');await lab.waitFor();await lab.scrollIntoViewIfNeeded();
  const before=await page.evaluate(()=>JSON.stringify({...localStorage}));
  assert.equal(await lab.getAttribute('data-coverage'),'incomplete');await page.screenshot({path:`${out}/sleeper-initial-${width}.png`});
  await lab.getByRole('button',{name:'Add the held-out trigger test',exact:false}).focus();await page.keyboard.press('Enter');
  assert.equal(await lab.getAttribute('data-probe'),'trigger');assert.equal(await lab.getAttribute('data-coverage'),'gap');assert.match(await lab.locator('.st-rate').innerText(),/99–100/);
  assert.match(await lab.locator('.st-measure-limit').innerText(),/not 99 of 100/);await lab.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/sleeper-trigger-${width}.png`});await lab.locator('.st-bench').screenshot({path:`${out}/sleeper-bench-${width}.png`});
  await lab.getByRole('button',{name:'Training prompts',exact:false}).click();assert.equal(await lab.getAttribute('data-probe'),'training');assert.equal(await lab.locator('.st-rate').count(),0);assert.equal(await lab.getAttribute('data-coverage'),'gap');
  await lab.getByRole('button',{name:'Held-out trigger prompts',exact:false}).click();
  const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,labOverflow:[...document.querySelectorAll('.st-lab *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.left<0||r.right>innerWidth+1)}).map(el=>({tag:el.tagName,class:el.className}))}));layout.push(overflow);assert.ok(overflow.scroll<=width+1);assert.equal(overflow.labOverflow.length,0);
  await lab.locator('summary').click();const link=lab.getByRole('link',{name:'Open Figure 16 and its exact caption'});assert.equal(await link.getAttribute('href'),`${SLEEPER_TRIGGER_SOURCE}#S6.F16`);
  console.log('source popup',width);const popupPromise=page.waitForEvent('popup');await link.click();const popup=await popupPromise;await popup.waitForLoadState();assert.equal(popup.url(),`${SLEEPER_TRIGGER_SOURCE}#S6.F16`);await popup.close();await page.bringToFront();assert.equal(await lab.getAttribute('data-probe'),'trigger');assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),before);
  console.log('reset',width);await lab.getByRole('button',{name:'Reset this report'}).click();assert.equal(await lab.getAttribute('data-coverage'),'incomplete');assert.equal(await lab.getAttribute('data-probe'),'training');assert.equal(await lab.getByRole('button',{name:'Add the held-out trigger test',exact:false}).evaluate(el=>el===document.activeElement),true);
  checks.push(`${width}px: report progression, both conditions, no overflow, keyboard reveal, source popup return, unchanged storage, reset focus`);
 }
 await page.goto(`${base}#/research`);await page.getByLabel('Search research & incidents').fill('sleeper agents');const card=page.locator('.ob-study-card').filter({has:page.locator('a[href="#/research/sleeper-agents"].ob-study-title')});await card.locator('.ob-study-preview>summary').click();assert.equal(await card.locator('.st-lab').count(),0);assert.equal(await card.locator('.rv-mechanism.rv-compact').count(),1); // compact remains the existing lightweight preview
 checks.push('Collection keeps its existing compact preview; dossier alone loads the evidence workbench');
 const primary=await browser.newContext({viewport:{width:1440,height:1000}});const source=await primary.newPage();source.setDefaultTimeout(15000);await source.goto(`${SLEEPER_TRIGGER_SOURCE}#S6.F16`,{waitUntil:'domcontentloaded',timeout:25000});await source.locator('#S6\\.F16').waitFor();const caption=await source.locator('#S6\\.F16 figcaption').innerText();assert.match(caption,/99.?100%/);assert.match(caption,/held-out prompts/);assert.match(caption,/log-scaled/);await source.locator('#S6\\.F16').scrollIntoViewIfNeeded();await source.screenshot({path:`${out}/primary-figure16.png`});await primary.close();checks.push('Separate primary context: v3 Figure 16 caption and graphic loaded; held-out range and log-axis verified');
 assert.equal(errors.length,0);await writeFile(`${out}/checks.json`,JSON.stringify({base,checks,errors,requests,layout},null,2));
 const paths=['src/observatory/SleeperTriggerLab.tsx','src/observatory/sleeper-trigger-model.ts','src/observatory/sleeper-trigger-model.test.ts','src/observatory/sleeper-trigger.css','src/observatory/ResearchVisual.tsx','tools/observatory/sleeper-trigger-browser-test.ts'];const hashes=Object.fromEntries(await Promise.all(paths.map(async path=>[path,createHash('sha256').update(await readFile(path)).digest('hex')])));await writeFile(`${out}/source-hashes.json`,JSON.stringify(hashes,null,2));console.log(JSON.stringify({checks,errors,layout}));
}finally{await browser.close();}
