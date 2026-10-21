/** Manual, bounded local review. No hosted job, provider calls, downloads or persistent writes. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {INCIDENT_STUDIES} from '../../src/observatory/research/incidents.ts';
import {getIncidentStepEvidence} from '../../src/observatory/research/incident-evidence.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname),'local QA only');
const output=process.env.OBSERVATORY_QA_OUT??new URL('../../out/observatory-qa/twentieth-research-critic/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
const external:string[]=[],writes:string[]=[],errors:string[]=[],checks:string[]=[];
await context.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(!['127.0.0.1','localhost'].includes(url.hostname)){external.push(request.url());return route.abort();}
  if(!['GET','HEAD'].includes(request.method())){writes.push(`${request.method()} ${request.url()}`);return route.abort();}
  if(url.pathname==='/api/observatory')return route.fulfill({json:{enabled:false,availableProviders:[],requiresAccessCode:true}});
  return route.continue();
});
const page=await context.newPage();page.setDefaultTimeout(15000);
page.on('pageerror',error=>errors.push(error.message));
const storage=()=>page.evaluate(()=>JSON.stringify({local:Object.entries(localStorage),session:Object.entries(sessionStorage)}));
try{
  let inspected=0;
  for(const study of INCIDENT_STUDIES){
    await page.goto(`${base}#/research/${study.id}`);
    const replay=page.locator('.ir-replay');await replay.locator('h3').waitFor();
    const before=await storage();
    const steps=replay.getByRole('group',{name:'Choose an incident step'}).getByRole('button');
    for(let index=0;index<study.incident!.sequence.length;index++){
      const step=study.incident!.sequence[index],expected=getIncidentStepEvidence(study.id,step.title)!;
      await steps.nth(index).click();
      const disclosure=replay.locator('.ir-evidence'),summary=disclosure.locator('summary');
      assert.equal(await disclosure.getAttribute('open'),null,'changing step must reset evidence closed');
      await summary.focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.querySelector('.ir-evidence')?.hasAttribute('open'));
      assert.equal(await disclosure.locator('.ir-evidence-observer strong').innerText(),expected.observer);
      assert.ok((await disclosure.locator('.ir-evidence-paraphrase').innerText()).endsWith(expected.paraphrase));
      assert.deepEqual(await disclosure.locator('a').evaluateAll(els=>els.map(el=>el.getAttribute('href'))),expected.sources.map(source=>source.url));
      for(const link of await disclosure.locator('a').all()){
        assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noreferrer');
        assert.match(await link.getAttribute('aria-label')??'',/opens in a new tab/);
      }
      await page.keyboard.press('Tab');
      assert.equal(await disclosure.locator('a').first().evaluate(el=>el===document.activeElement),true,'Tab enters this step’s source');
      await summary.focus();await page.keyboard.press('Space');
      await page.waitForFunction(()=>!document.querySelector('.ir-evidence')?.hasAttribute('open'));
      await summary.click();
      if(index+1<study.incident!.sequence.length){
        await steps.nth(index+1).click();assert.equal(await replay.locator('.ir-evidence').getAttribute('open'),null);
      }
      inspected++;
    }
    assert.equal(await storage(),before,`${study.id}: evidence actions leave browser storage unchanged`);
  }
  checks.push(`All ${inspected} steps across nine incident accounts: keyboard disclosure, source ownership/URLs, close and reset, unchanged storage`);
  await page.goto(`${base}#/research/hugging-face-agent-intrusion`);
  await page.locator('.ir-steps button').nth(2).click();await page.locator('.ir-evidence summary').click();
  await page.locator('.ir-current').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:`${output}/evidence-desktop.png`});
  await page.setViewportSize({width:390,height:844});
  await page.locator('.ir-evidence summary').focus();
  const placement=await page.locator('.ir-replay').evaluate(el=>{
    const current=el.querySelector('.ir-current')!.getBoundingClientRect(),evidence=el.querySelector('.ir-evidence')!.getBoundingClientRect();
    return {gap:evidence.top-current.bottom,body:document.documentElement.scrollWidth,viewport:innerWidth,evidenceLeft:evidence.left,evidenceRight:evidence.right};
  });
  assert.ok(placement.gap>=0&&placement.gap<40,'evidence follows the current explanation on phone');
  assert.ok(placement.body<=placement.viewport+1&&placement.evidenceLeft>=0&&placement.evidenceRight<=placement.viewport,'phone evidence stays within viewport');
  await page.locator('.ir-evidence').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:`${output}/evidence-phone.png`});
  checks.push('390px phone: evidence directly follows step explanation, no horizontal overflow, readable screenshot');
  await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1440,height:1000});
  await page.goto(`${base}#/research/hugging-face-agent-intrusion`);
  // Navigating to the already-current hash can retain its open disclosure.
  await page.reload();
  assert.equal(await page.locator('.ir-evidence').getAttribute('open'),null);
  await page.getByRole('button',{name:'Play the sequence',exact:true}).click();
  await page.locator('.ir-evidence summary').click();
  await page.getByRole('button',{name:'Play the sequence',exact:true}).waitFor();
  const step=await page.locator('.ir-replay').getAttribute('data-step');
  await page.waitForTimeout(6500);
  assert.equal(await page.locator('.ir-replay').getAttribute('data-step'),step,'reading evidence pauses automatic step changes');
  checks.push('Opening evidence pauses replay; current step remains stable beyond the six-second advance interval');
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  checks.push('No non-GET local requests or browser errors; all external requests blocked');
  await writeFile(`${output}/evidence-browser.json`,JSON.stringify({base,checks,externalRequestsBlocked:external.length,errors,writes},null,2));
  console.log(JSON.stringify({checks,externalRequestsBlocked:external.length,output},null,2));
}finally{await browser.close();}
