/** Manual, local-only Decision Room browser checks; not a hosted or recurring job. */
import {chromium, type Page} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
import {runDeployment,type DeploymentSettings} from '../../src/observatory/experiment-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
const out=process.env.DECISION_QA_OUT??'out/observatory-qa/tenth-decision';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const errors:string[]=[],checks:string[]=[],geometry:unknown[]=[];
type ElementBox = {top:number;bottom:number;height:number;width:number};
type ContinuityMetrics = {
  width:number;height:number;scrollY:number;documentWidth:number;focusClass:string;
  current:ElementBox;scene:ElementBox;next:ElementBox;play:ElementBox;
  receipt:ElementBox;result:ElementBox;previous:ElementBox;
  fonts:Record<'explanation'|'summary'|'selected'|'caption',number>;
};
const defaults:DeploymentSettings={capability:'adaptive',scenario:'hidden',staged:true,adversarial:false,containment:false,rollback:true};
const cases:{name:string;settings:DeploymentSettings}[]=[
  {name:'pilot-restore',settings:defaults},
  {name:'visible-held',settings:{...defaults,scenario:'visible'}},
  {name:'challenge-held',settings:{...defaults,adversarial:true}},
  {name:'clean-benefit',settings:{...defaults,scenario:'clean'}},
  {name:'approval-snapshot',settings:{...defaults,containment:true}},
  {name:'approval-manual',settings:{...defaults,containment:true,rollback:false}},
  {name:'pilot-repair',settings:{...defaults,rollback:false}},
  {name:'external-restore',settings:{...defaults,staged:false}},
  {name:'external-repair',settings:{...defaults,staged:false,rollback:false}},
  {name:'research-test-catches',settings:{...defaults,capability:'research',adversarial:true}},
  {name:'research-test-miss',settings:{...defaults,scenario:'uncovered',capability:'research',adversarial:true}},
  {name:'bounded-test-miss',settings:{...defaults,scenario:'uncovered',capability:'bounded',adversarial:true}},
];
async function load(page:Page){await page.goto(`${base}#/deployment`);await page.locator('.dc-setup').waitFor();await page.locator('.ob-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);}
async function configure(page:Page,s:DeploymentSettings){
  await page.locator('#deploy-scenario').selectOption(s.scenario);
  const disclosure=page.locator('.dc-customize');if(!await disclosure.getAttribute('open').then(v=>v!==null))await disclosure.locator('summary').click();
  await page.getByRole('radio',{name:new RegExp(`^${s.capability==='bounded'?'Task-bound':s.capability==='adaptive'?'Adaptive':'Research-capable'}`)}).check();
  for(const [name,value] of [['Start with one greenhouse',s.staged],['Challenge the test conditions',s.adversarial],['Require independent action approval',s.containment],['Verify a restore path',s.rollback]] as const)await page.getByRole('checkbox',{name:new RegExp(name)}).setChecked(value);
  await disclosure.locator('summary').click();
}
async function continuity(page:Page,name:string){
  const metrics=await page.evaluate<ContinuityMetrics>(`(()=>{
    const r=(selector)=>{const e=document.querySelector(selector);const box=e.getBoundingClientRect();return{top:box.top,bottom:box.bottom,height:box.height,width:box.width};};
    return{width:innerWidth,height:innerHeight,scrollY,documentWidth:document.documentElement.scrollWidth,focusClass:document.activeElement?.className,current:r('.dc-current'),scene:r('.dc-mechanism'),next:r('.dc-transport button:last-child'),play:r('.dc-play'),receipt:r('.dc-trace-receipt>summary'),result:r('.dc-destination'),fonts:{explanation:parseFloat(getComputedStyle(document.querySelector('.dc-current p')).fontSize),summary:parseFloat(getComputedStyle(document.querySelector('.dc-destination p')).fontSize),selected:parseFloat(getComputedStyle(document.querySelector('.dc-trace-receipt summary small')).fontSize),caption:parseFloat(getComputedStyle(document.querySelector('.dc-mechanism figcaption strong')).fontSize)},previous:r('.dc-transport button:first-child')};
  })()`);geometry.push({name,...metrics});
  for(const [name,size] of Object.entries(metrics.fonts))assert.ok(Number(size)>=(name==='caption'&&metrics.width>760?10:name==='caption'?11:12),`${name}: readable computed font ${size}`);
  assert.ok(metrics.previous.width>=44&&metrics.previous.height>=44&&metrics.next.height>=44&&metrics.play.height>=44,`${name}: 44px playback targets`);
  assert.ok(metrics.documentWidth<=metrics.width+1,`${name}: no document overflow`);
  assert.match(metrics.focusClass as string,/dc-cockpit/,`${name}: focus handed to cockpit`);
  for(const [part,box] of Object.entries({current:metrics.current,scene:metrics.scene,next:metrics.next,play:metrics.play,receipt:metrics.receipt,result:metrics.result}))assert.ok(box.top>=-1&&box.bottom<=metrics.height,`${name}: ${part} fits (${JSON.stringify(box)})`);
}
try{
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());return url.origin!==origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())?route.abort():route.continue();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===1440?1000:844});await load(page);
    if(width===1440){
      for(const selector of ['.dc-trace','.dc-cockpit:not(.has-trace) .dc-mechanism']){
        const box=await page.locator(selector).boundingBox();
        assert(box&&box.y>=0&&box.y+box.height<=1000,`${selector}: desktop entrance exposes the action and complete mechanism`);
      }
    }
    await page.screenshot({path:`${out}/setup-${width}.png`,fullPage:true});
    for(const fixture of cases){
      await configure(page,fixture.settings);await page.getByRole('button',{name:'Trace this decision'}).click();
      await page.waitForFunction(()=>document.activeElement?.classList.contains('dc-cockpit'));await continuity(page,`${width}-${fixture.name}-first`);
      if(fixture.name==='pilot-restore')await page.screenshot({path:`${out}/after-trace-${width}.png`});
      const expected=runDeployment(fixture.settings);assert.equal(await page.locator('.dc-destination h3').innerText(),expected.title);
      for(let i=0;i<expected.trace.length;i++){
        if(i){if(width<=760)await page.getByRole('combobox',{name:'Jump to a trace step'}).selectOption(String(i));else await page.locator('.dc-step-rail button').nth(i).click();}
        assert.equal(await page.locator('.dc-current h2').innerText(),expected.trace[i].label);
        assert.equal(await page.locator('.dc-current p').innerText(),expected.trace[i].detail);
        assert.equal(await page.locator('.dc-step-rail [aria-current="step"]').count(),1);
        if(width<=760)assert.equal(await page.getByRole('combobox',{name:'Jump to a trace step'}).inputValue(),String(i));
        if((fixture.name==='approval-snapshot'&&i===3)||(fixture.name==='external-restore'&&i===expected.trace.length-1))await page.locator('.dc-cockpit').screenshot({path:`${out}/${fixture.name}-${width}-step-${i+1}.png`});
      }
      await page.getByRole('button',{name:'Replay scenario'}).waitFor();assert.equal(await page.getByRole('button',{name:'Next step'}).isDisabled(),true);
      if(['pilot-restore','visible-held','approval-manual'].includes(fixture.name))await page.locator('.dc-cockpit').screenshot({path:`${out}/${fixture.name}-${width}-last.png`});
      await page.getByRole('button',{name:'Revise this decision'}).click();await page.waitForFunction(()=>document.activeElement?.id==='deploy-scenario');assert.equal(await page.locator('#deploy-scenario').evaluate(e=>e===document.activeElement),true);assert.equal(await page.locator('#deploy-scenario').inputValue(),fixture.settings.scenario);
    }
    checks.push(`${width}px: ${cases.length} branch fixtures match every authored trace step; first-step controls, scene, receipt and result fit; revise returns focus`);
  }
  await page.setViewportSize({width:390,height:844});await configure(page,defaults);await page.getByRole('button',{name:'Trace this decision'}).click();
  await page.waitForFunction(()=>document.activeElement?.classList.contains('dc-cockpit'));
  await page.keyboard.press('Tab');assert.equal(await page.locator('.dc-play').evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Enter');await page.getByRole('button',{name:'Pause scenario'}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.dc-current h2')?.textContent==='Evaluation returns no warning',undefined,{timeout:9000});
  await page.getByRole('button',{name:'Pause scenario'}).click();const paused=await page.locator('.dc-current h2').innerText();await page.waitForTimeout(300);assert.equal(await page.locator('.dc-current h2').innerText(),paused);
  await page.getByRole('button',{name:'Next step'}).focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.dc-current h2').innerText(),'Begin a limited pilot');
  await page.locator('.dc-trace-receipt>summary').click();assert.match(await page.locator('.dc-receipt-world').innerText(),/Only the challenge test can catch the failure/);assert.match(await page.locator('.dc-trace-receipt .dc-receipt').innerText(),/No approval gate/);await page.locator('.dc-trace-receipt>summary').click();
  checks.push('Reduced-motion keyboard Tab/Enter playback, automatic advance, pause and manual next work in an isolated browser');
  await page.getByRole('button',{name:'Reset experiment'}).click();await page.waitForFunction(()=>document.activeElement?.id==='deploy-scenario');assert.equal(await page.locator('#deploy-scenario').evaluate(e=>e===document.activeElement),true);assert.equal(await page.locator('.dc-setup .dc-receipt').innerText(),'System\nAdaptive\nTest\nRoutine suite\nReach\nOne greenhouse\nAction gate\nNo approval gate\nRestore\nVerified local snapshot');
  assert.deepEqual(errors,[]);await writeFile(`${out}/report.json`,JSON.stringify({base,checks,geometry,errors,paidCalls:0,browser:'isolated Playwright Chromium; local GET/HEAD only; reduced motion'},null,2));console.log(JSON.stringify({checks,errors,output:out},null,2));
}finally{await browser.close();}
