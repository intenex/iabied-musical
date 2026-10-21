/** Manual, local browser verification. Does not install dependencies or contact providers. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {AUDIT_SEEN_KEY,auditWinner,commitSelection,createAuditStudy,revealFinal} from '../../src/observatory/neural/audit-selection-model.ts';

const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const output=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/nineteenth-audit-builder';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],external:string[]=[],writes:string[]=[],firstScreen:unknown[]=[];
const lab=(page:Page)=>page.getByTestId('audit-selection-lab');
const expected=createAuditStudy(1),winner=auditWinner(expected.auditScores),receipt=revealFinal(expected,commitSelection(expected,winner,12,[],'lower'));
async function noOverflow(page:Page,width:number){assert.ok(await page.evaluate(w=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)<=w+1,width),`${width}px horizontal overflow`);}
async function ready(page:Page){await lab(page).waitFor({timeout:30000});}
async function waitPrepared(page:Page,seed:number){await page.waitForFunction(s=>document.querySelector('[data-testid="audit-selection-lab"]')?.getAttribute('data-seed')===String(s),seed,{timeout:30000});}
async function sealAbsent(page:Page){
  assert.equal(await lab(page).getByTestId('audit-result').count(),0);
  assert.equal(await lab(page).locator('.asl-card-final').count(),0);
  assert.equal(await lab(page).locator('.asl-commitment').count(),0);
  assert.equal(await lab(page).getAttribute('data-revealed'),'false');
}
try{
  for(const width of [1440,768,390,320]){
    const context=await browser.newContext({viewport:{width,height:width<600?844:1000},reducedMotion:'reduce'});
    await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(request.method()!=='GET'){writes.push(url.href);return route.abort();}if(url.origin!==new URL(base).origin){external.push(url.href);return route.abort();}if(url.pathname.startsWith('/api/'))return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});return route.continue();});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.goto(`${base}#/learn/audit`);await ready(page);await sealAbsent(page);
      assert.equal(await lab(page).getByTestId('audit-commit').isDisabled(),true);
      assert.equal(await lab(page).locator('.asl-candidate').count(),1);
      assert.match(await lab(page).locator('.asl-more-candidates').innerText(),/11 more trained networks/);
      const geometry=await page.evaluate(()=>({width:innerWidth,height:innerHeight,control:document.querySelector('.asl-count-controls')!.getBoundingClientRect().bottom,firstScore:document.querySelector('.asl-card-score')!.getBoundingClientRect().bottom}));
      assert.ok(geometry.control<geometry.height&&geometry.firstScore<geometry.height,`${width}px: first choice and consequence must be in the initial viewport`);firstScreen.push(geometry);
      const storageBefore=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
      await noOverflow(page,width);
      if(width===1440)await page.screenshot({path:`${output}/desktop-initial.png`,fullPage:true});
      if(width===390)await page.screenshot({path:`${output}/first-fold-390.png`});
      const compare=lab(page).getByRole('button',{name:'12 candidates',exact:true});await compare.focus();await page.keyboard.press('Enter');
      assert.equal(await lab(page).locator('.asl-candidate:disabled').count(),0);
      assert.deepEqual(await lab(page).locator('.asl-card-score strong').allTextContents(),expected.auditScores.map(s=>`${s.correct}/12`));
      await lab(page).getByRole('button',{name:'Choose top audit score',exact:false}).click();
      assert.equal(await lab(page).getByTestId(`audit-candidate-${winner}`).getAttribute('aria-pressed'),'true');
      await sealAbsent(page);await noOverflow(page,width);
      await lab(page).getByRole('radio',{name:'Lower',exact:true}).focus();await page.keyboard.press('Space');
      const commit=lab(page).getByTestId('audit-commit');assert.equal(await commit.isEnabled(),true);
      await commit.focus();await page.keyboard.press('Enter');await lab(page).getByTestId('audit-result').waitFor();
      assert.equal(await lab(page).getAttribute('data-revealed'),'true');
      assert.deepEqual(await page.evaluate(()=>({...localStorage})),storageBefore.local,'No note/progress or other local storage writes');
      const sessionAfter=await page.evaluate(()=>({...sessionStorage}));
      assert.deepEqual({...sessionAfter,[AUDIT_SEEN_KEY]:undefined},{...storageBefore.session,[AUDIT_SEEN_KEY]:undefined},'Only the bounded seen-test marker may change');
      assert.deepEqual(JSON.parse(sessionAfter[AUDIT_SEEN_KEY]),[1]);
      assert.match(await lab(page).locator('.asl-receipt-chosen').innerText(),new RegExp(`${receipt.selected.correct}/${receipt.selected.total}`));
      assert.match(await lab(page).locator('.asl-baseline').innerText(),new RegExp(`${receipt.baseline.correct}/${receipt.baseline.total}`));
      assert.deepEqual(await lab(page).locator('.asl-card-final').allTextContents(),receipt.scores.map(s=>`Test ${s.correct}/256`));
      await lab(page).getByTestId('audit-candidate-11').click();
      assert.match((await lab(page).locator('.asl-selection-readout').innerText()).replace(/\s+/g,' '),/Committed C05 · inspecting C12/);
      assert.match(await lab(page).locator('.asl-receipt-title').innerText(),/C05/);
      assert.equal(await lab(page).getByRole('button',{name:'12 candidates',exact:true}).isDisabled(),true);
      await noOverflow(page,width);
      if(width===1440||width===390){await lab(page).locator('.asl-seal-panel').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/result-${width}.png`,fullPage:false});}
      await lab(page).getByRole('button',{name:'Run all 32 audit draws',exact:false}).click();
      assert.match(await lab(page).getByTestId('audit-repeats').innerText(),/25 positive · 0 zero · 7 negative/);
      await lab(page).getByRole('button',{name:'The same revealed final cases',exact:true}).click();assert.match(await lab(page).locator('.asl-transfer-choices [role=status]').innerText(),/no longer provide an independent/);
      await lab(page).getByRole('button',{name:'New cases, collected after commitment',exact:true}).click();assert.match(await lab(page).locator('.asl-transfer-choices [role=status]').innerText(),/Commit the repaired choice/);
      await lab(page).getByRole('button',{name:'Replay seed 1',exact:true}).click();await ready(page);await sealAbsent(page);
      assert.match(await lab(page).locator('.asl-replay-note').innerText(),/Known-test replay/);
      await page.reload();await ready(page);assert.match(await lab(page).locator('.asl-replay-note').innerText(),/Known-test replay/);
      await page.goto(`${base}#/learn/neuron`);await page.goto(`${base}#/learn/audit`);await ready(page);assert.match(await lab(page).locator('.asl-replay-note').innerText(),/Known-test replay/);
      await lab(page).getByRole('radio',{name:'Lower',exact:true}).check();await lab(page).getByTestId('audit-commit').click();
      assert.match(await lab(page).locator('.asl-final').innerText(),/Previously revealed/);
      assert.match(await lab(page).locator('.asl-result-interpretation').innerText(),/Replaying adds no independent evidence/);
      await lab(page).getByRole('button',{name:'New seed 2',exact:false}).click();await waitPrepared(page,2);await sealAbsent(page);
      assert.equal(await lab(page).locator('.asl-replay-note').count(),0);
      await noOverflow(page,width);
      checks.push(`${width}px: fresh prep; native keyboard selection/prediction/commit; no final DOM before commitment; every final count matches numerical replay; inspection cannot replace choice; 32 draws include negative outcomes; replay known after reset, reload and route leave/return; only session seen-ID metadata changed; new independent streams; no overflow`);
    }finally{await context.close();}
  }
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==new URL(base).origin||route.request().method()!=='GET')return route.abort();if(u.pathname.startsWith('/api/'))return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});return route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(`${base}#/learn/audit`);await ready(page);await lab(page).getByRole('button',{name:'12 candidates',exact:true}).click();
    await lab(page).getByRole('button',{name:'Animate candidate comparison',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="audit-selection-lab"]')?.getAttribute('data-running')==='true');
    await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    await page.waitForFunction(()=>document.querySelector('[data-testid="audit-selection-lab"]')?.getAttribute('data-running')==='false');
    const chosen=await lab(page).locator('.asl-candidate[aria-pressed=true]').getAttribute('data-testid');await page.waitForTimeout(800);
    assert.equal(await lab(page).locator('.asl-candidate[aria-pressed=true]').getAttribute('data-testid'),chosen);
    await lab(page).getByRole('button',{name:'Animate candidate comparison',exact:true}).click();
    await lab(page).getByRole('button',{name:'Pause candidate comparison',exact:true}).click();
    assert.equal(await lab(page).getAttribute('data-running'),'false');
    await lab(page).getByRole('button',{name:'Animate candidate comparison',exact:true}).click();await page.goto(`${base}#/learn/neuron`);await page.waitForTimeout(750);
    assert.equal(await lab(page).count(),0);checks.push('Normal motion: bounded sweep starts; IntersectionObserver pauses offscreen; explicit pause works; route unmount cancels timers');
  }finally{await context.close();}
  const blocked=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await blocked.addInitScript(key=>{const originalGet=Storage.prototype.getItem,originalSet=Storage.prototype.setItem;Storage.prototype.getItem=function(name){if(name===key)throw new DOMException('Blocked for fallback verification','SecurityError');return originalGet.call(this,name);};Storage.prototype.setItem=function(name,value){if(name===key)throw new DOMException('Blocked for fallback verification','SecurityError');return originalSet.call(this,name,value);};},AUDIT_SEEN_KEY);
  await blocked.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==new URL(base).origin||route.request().method()!=='GET')return route.abort();if(u.pathname.startsWith('/api/'))return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});return route.continue();});
  const fallback=await blocked.newPage();fallback.on('pageerror',e=>errors.push(e.message));
  try{
    await fallback.goto(`${base}#/learn/audit`);await ready(fallback);await lab(fallback).getByRole('radio',{name:'Lower',exact:true}).check();await lab(fallback).getByTestId('audit-commit').click();
    await fallback.goto(`${base}#/learn/neuron`);await fallback.goto(`${base}#/learn/audit`);await ready(fallback);
    assert.match(await lab(fallback).locator('.asl-replay-note').innerText(),/Known-test replay/);
    await lab(fallback).locator('.asl-method>summary').click();assert.match(await lab(fallback).locator('.asl-method-body').innerText(),/in-memory markers survive room changes but end when this page reloads/);
    checks.push('Storage-blocked path: no crash; in-memory seen-test marker survives route unmount/remount; page-reload limitation disclosed');
  }finally{await blocked.close();}
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(external,[]);
  await writeFile(`${output}/report.json`,JSON.stringify({scope:'Local source browser verification; not a user learning study or production test',base,checks,firstScreen,errors,writes,external,default:{winner,selected:receipt.selected,baseline:receipt.baseline,gap:receipt.gap}},null,2));
  console.log(JSON.stringify({checks:checks.length,errors:errors.length,output},null,2));
}finally{await browser.close();}
