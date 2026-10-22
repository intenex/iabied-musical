/** Local evidence-route gauntlet. Isolated storage; generation API fails closed. */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { NO_APP_COPY } from '../../render/browser.ts';
import { READING_TRAILS, RESEARCH_STUDIES, getStudy } from '../../src/observatory/research/index.ts';
import { evidenceLabel } from '../../src/observatory/research-labels.ts';
import { TRAIL_LABELS, TRAIL_SIGNPOSTS } from '../../src/observatory/research-trail-model.ts';
const base = process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? process.env.OBSERVATORY_QA_OUTPUT ?? new URL('../../out/observatory-qa/twentysixth-research-audit/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const page = await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'});
page.setDefaultTimeout(15000);
const checks:string[]=[], failures:Array<{check:string,error:string}>=[], errors:string[]=[], overflow:unknown[]=[], writes:string[]=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>{
 const request=r.request(),url=new URL(request.url());
 if(url.origin!==new URL(base).origin)return r.abort('blockedbyclient');
 if(url.pathname.startsWith('/api/')){if(request.method()!=='GET')writes.push(request.method());return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({enabled:false,availableProviders:[],requiresAccessCode:true})});}
 if(!['GET','HEAD'].includes(request.method())){writes.push(request.method());return r.abort('blockedbyclient');}
 return r.continue();
});
async function check(name:string,run:()=>Promise<void>){try{await run();checks.push(name);}catch(e){failures.push({check:name,error:e instanceof Error?e.message:String(e)});}}
async function inspectOverflow(width:number){const result=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth}));if(result.document>width+1||result.body>width+1)overflow.push({width,...result});}
try{
await page.goto(`${base}#/research`);await page.locator('.rt-explorer').waitFor();
await check('The five-journey explorer is optional and opens with a keyboard',async()=>{
 assert.equal(await page.locator('.rt-explorer').getAttribute('open'),null);
 const summary=page.locator('.rt-explorer > summary');await summary.focus();await page.keyboard.press('Enter');
 assert.equal(await page.locator('.rt-questions button').count(),READING_TRAILS.length);
 assert.equal(await page.locator('.rt-source').count(),1);
});
await check('Every journey exposes canonical stations, classifications, source findings and limits',async()=>{
 for(const trail of READING_TRAILS){
  await page.getByRole('group',{name:'Choose a research journey'}).getByRole('button',{name:TRAIL_LABELS[trail.id],exact:true}).click();
  assert.equal(await page.locator('.rt-stations button').count(),trail.ids.length);
  for(const [i,id]of trail.ids.entries()){
   const study=getStudy(id)!;await page.locator('.rt-stations button').nth(i).click();
   assert.equal(await page.locator('.rt-source').getAttribute('data-study-id'),id);
   assert.equal(await page.locator('.rt-source > header h4').innerText(),study.shortTitle);
   assert.match(await page.locator('.rt-source-kind').innerText(),new RegExp(evidenceLabel(study)));
   assert.equal(await page.locator('.rt-original').getAttribute('href'),study.source.url);
   assert.equal(await page.locator('.rt-dossier-link').getAttribute('href'),`#/research/${id}`);
   await page.getByRole('button',{name:'What it shows',exact:true}).click();
   assert.equal(await page.locator('.rt-summary').innerText(),TRAIL_SIGNPOSTS[id].summary);
   assert.equal(await page.locator('.rt-scope-strip p').first().locator('strong').innerText(),TRAIL_SIGNPOSTS[id].setting);
   await page.getByRole('button',{name:'Where it stops',exact:false}).click();
   assert.equal(await page.locator('.rt-scope-stop strong').innerText(),TRAIL_SIGNPOSTS[id].boundary);
   assert.equal(await page.locator('.rt-source.is-limit').count(),1);
   assert.equal(await page.locator('.rt-full-limit p').innerText(),study.limitation);
   await page.locator('.rt-method summary').click();
   assert.deepEqual(await page.locator('.rt-method dd').allTextContents(),[study.question,study.method,study.finding,study.limitation]);
  }
 }
});
await check('The selected station exposes its actual incident or research mechanism',async()=>{
 await page.getByRole('group',{name:'Choose a research journey'}).getByRole('button',{name:TRAIL_LABELS.inside,exact:true}).click();
 const mechanism=page.locator('.rt-live-mechanism .rv-mechanism');
 assert.equal(await mechanism.getAttribute('data-study'),'toy-superposition');
 assert.equal(await mechanism.getAttribute('data-input'),'10000');
 await mechanism.getByRole('button',{name:'C · Square',exact:true}).click();
 assert.equal(await mechanism.getAttribute('data-input'),'10100');
 assert.ok(Number(await mechanism.locator('[data-pattern="B"]').getAttribute('data-value'))>0);
 await page.getByRole('group',{name:'Choose a research journey'}).getByRole('button',{name:TRAIL_LABELS.incidents,exact:true}).click();
 const replay=page.locator('.rt-live-mechanism .ir-replay');assert.equal(await replay.getAttribute('data-step'),'0');
 await replay.locator('.ir-steps button').nth(1).click();assert.equal(await replay.getAttribute('data-step'),'1');
});
await check('Pausing the final explanation state keeps its drawing; replay starts over intentionally',async()=>{
 await page.getByRole('group',{name:'Choose a research journey'}).getByRole('button',{name:TRAIL_LABELS.inside,exact:true}).click();
 await page.getByRole('button',{name:'Next source in this journey'}).click();
 const mechanism=page.locator('.rt-live-mechanism .rv-mechanism');
 try{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await mechanism.locator('.rv-advance').click();
  assert.equal(await mechanism.getAttribute('data-state'),'1');
  await mechanism.locator('.rv-stage').scrollIntoViewIfNeeded();
  await mechanism.getByRole('button',{name:'Play explanation',exact:false}).click();
  await page.waitForFunction(()=>document.querySelector('.rt-live-mechanism .rv-mechanism')?.getAttribute('data-state')==='2',undefined,{timeout:10000});
  await mechanism.getByRole('button',{name:'Pause explanation',exact:false}).click();
  assert.equal(await mechanism.getAttribute('data-state'),'2');
  assert.equal(await mechanism.getByRole('button',{name:'Play explanation',exact:false}).getAttribute('aria-pressed'),'false');
  await mechanism.getByRole('button',{name:'Play explanation',exact:false}).click();
  assert.equal(await mechanism.getAttribute('data-state'),'0');
  assert.equal(await mechanism.getByRole('button',{name:'Pause explanation',exact:false}).getAttribute('aria-pressed'),'true');
  await mechanism.getByRole('button',{name:'Pause explanation',exact:false}).click();
  assert.equal(await mechanism.getAttribute('data-state'),'0');
 }finally{
  await page.emulateMedia({reducedMotion:'reduce'});
 }
});
await check('Previous and Next are bounded and preserve the limit lens',async()=>{
 await page.getByRole('button',{name:'Where it stops',exact:false}).click();
 await page.getByRole('group',{name:'Choose a research journey'}).getByRole('button',{name:TRAIL_LABELS.inside,exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Previous source in this journey'}).isDisabled(),true);
 assert.equal(await page.locator('.rt-source.is-limit').count(),1);
 await page.getByRole('button',{name:'Next source in this journey'}).click();
 assert.equal(await page.locator('.rt-source').getAttribute('data-study-id'),'monosemantic-features');
 await page.locator('.rt-stations button').last().click();
 assert.equal(await page.getByRole('button',{name:'Next source in this journey'}).isDisabled(),true);
 await page.getByRole('button',{name:'Previous source in this journey'}).click();
 assert.equal(await page.locator('.rt-source').getAttribute('data-study-id'),'interp-illusions');
});
await check('A dossier detour and browser history preserve the journey, lens, filters and return focus',async()=>{
 await page.getByRole('button',{name:'Where it stops',exact:false}).click();
 await page.getByLabel('Search research & incidents').fill('features');
 await page.getByLabel('Reading order').selectOption('oldest');
 const titles=await page.locator('.ob-study-title').allTextContents();
 await page.locator('.rt-stations button').nth(2).click();
 await page.locator('.rt-dossier-link').click();await page.locator('.ob-dossier h1').waitFor();
 await page.getByRole('link',{name:'The research collection',exact:false}).first().click();
 await page.locator('.rt-source').waitFor();
 assert.equal(await page.locator('.rt-explorer').getAttribute('open'),'');
 assert.equal(await page.locator('.rt-source').getAttribute('data-study-id'),'scaling-monosemanticity');
 assert.equal(await page.locator('.rt-source.is-limit').count(),1);
 await page.waitForFunction(()=>document.activeElement?.classList.contains('rt-dossier-link'));
 assert.equal(await page.getByLabel('Search research & incidents').inputValue(),'features');
 assert.equal(await page.getByLabel('Reading order').inputValue(),'oldest');
 assert.deepEqual(await page.locator('.ob-study-title').allTextContents(),titles);
 await page.locator('.rt-dossier-link').click();await page.locator('.ob-dossier h1').waitFor();
 await page.goBack();await page.locator('.rt-source').waitFor();
 assert.equal(await page.locator('.rt-source').getAttribute('data-study-id'),'scaling-monosemanticity');
 assert.equal(await page.getByLabel('Search research & incidents').inputValue(),'features');
});
await check('The collection remains complete after the explorer is used',async()=>{
 await page.getByLabel('Search research & incidents').fill('');
 await page.getByRole('button',{name:`Show all ${RESEARCH_STUDIES.length} matching records`,exact:true}).click();
 assert.equal(await page.locator('.ob-study-card').count(),RESEARCH_STUDIES.length);
});
await page.locator('.rt-explorer').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/route-desktop.png`});
await page.getByRole('button',{name:'What it shows',exact:true}).click();await page.locator('.rt-source').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/source-desktop.png`});
for(const width of [768,390,320])await check(`Readable station controls, keyboard use and no overflow at ${width}px`,async()=>{
 await page.setViewportSize({width,height:844});
 await page.locator('.rt-map').scrollIntoViewIfNeeded();await inspectOverflow(width);
 for(const button of await page.locator('.rt-questions button,.rt-stations button,.rt-lenses button').all()){
  const rect=await button.boundingBox();assert.ok(rect&&rect.width>=40&&rect.height>=44);
 }
 const last=page.locator('.rt-stations button').last();await last.focus();await page.keyboard.press('Enter');
 assert.equal(await last.getAttribute('aria-pressed'),'true');
 await page.locator('.rt-map').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/route-${width}.png`});
 await page.getByRole('button',{name:'Where it stops',exact:false}).click();await page.locator('.rt-source').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/source-${width}.png`});await inspectOverflow(width);
});
await check('Runtime, document overflow and generation writes stay clear',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(overflow,[]);assert.deepEqual(writes,[]);});
}finally{
await writeFile(`${output}/research-trail-browser.json`,JSON.stringify({base,date:new Date().toISOString(),checks,failures,errors,overflow,writes,limitations:['Isolated browser; no provider writes or real user storage.','No screen-reader or physical-device verification.']},null,2));
console.log(JSON.stringify({passed:checks.length,failures,errors,overflow,writes},null,2));await browser.close();
}
if(failures.length)process.exitCode=1;
