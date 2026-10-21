/** Manual incident timelines and source-access regression; no provider calls. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {INCIDENT_STUDIES} from '../../src/observatory/research/incidents.ts';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/incident-replay';await mkdir(out,{recursive:true});
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/explore/';
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[];
try{for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce'});
 await context.route('**/*',r=>{const u=new URL(r.request().url());return u.origin!==new URL(base).origin||r.request().method()!=='GET'||u.pathname.startsWith('/api/')?r.abort():r.continue();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/research');await page.locator('.ie-entrance').waitFor();
 assert.equal(await page.locator('.ob-incident-featured>a').count(),1);
 for(const id of ['hugging-face-agent-intrusion','openai-research-cluster']){
  await page.getByLabel('Choose a real incident').selectOption(id);
  assert.equal(await page.locator('.ob-incident-featured>a').getAttribute('href'),'#/research/'+id);
 }
 await page.screenshot({path:`${out}/research-${width}.png`});
 await page.getByRole('button',{name:'Browse real incidents'}).click();
 const count=INCIDENT_STUDIES.filter(s=>s.evidence==='incident').length;assert.equal(await page.locator('.ob-study-card').count(),count);
 for(const study of INCIDENT_STUDIES){
  await page.goto(base+'#/research/'+study.id);const replay=page.locator('.ir-replay');await replay.waitFor();
  assert.equal(await replay.locator('.ir-steps>button').count(),study.incident!.sequence.length);
  for(let i=0;i<study.incident!.sequence.length;i++){
   await replay.locator('.ir-steps>button').nth(i).click();assert.equal(await replay.getAttribute('data-step'),String(i));
   assert.equal(await replay.locator('.ir-current p').innerText(),study.incident!.sequence[i].detail);
  }
  await replay.locator('.ir-facts>summary').click();assert((await replay.locator('.ir-facts').innerText()).includes(study.incident!.impact));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow '+study.id);
  assert.equal(await page.locator('.ob-original a.ob-button').getAttribute('href'),study.source.url);
  if(study.id==='hugging-face-agent-intrusion'){await page.locator('h1').scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/hugging-face-${width}.png`});await replay.screenshot({path:`${out}/timeline-${width}.png`});}
 }
 checks.push(`${width}: all9 cases, all timeline steps, facts, primary sources, no overflow`);await context.close();
}
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});await context.route('**/*',r=>{const u=new URL(r.request().url());return u.origin!==new URL(base).origin||r.request().method()!=='GET'||u.pathname.startsWith('/api/')?r.abort():r.continue();});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#/research/hugging-face-agent-intrusion');const replay=page.locator('.ir-replay');await replay.waitFor();await replay.getByRole('button',{name:'Play the sequence',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.ir-replay')?.getAttribute('data-step')==='1',{},{timeout:12000});await replay.getByRole('button',{name:'Pause replay'}).click();const step=await replay.getAttribute('data-step');await page.waitForTimeout(6500);assert.equal(await replay.getAttribute('data-step'),step);checks.push('normal motion advances; explicit pause holds the current step');await context.close();assert.deepEqual(errors,[]);await writeFile(`${out}/receipt.json`,JSON.stringify({checks,errors},null,2));console.log({checks,errors});}finally{await browser.close();}
