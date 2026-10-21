/** Local-only integration regression. External traffic, APIs and non-GETs are refused. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {INCIDENT_BOUNDARY_CHALLENGES} from '../../src/observatory/incident-boundary-challenges.ts';
import {LEARNING_KEY,parseLearning,learningSummary} from '../../src/observatory/learning-model.ts';
const out=process.env.INCIDENT_BOUNDARY_QA_OUT??'out/observatory-qa/incident-boundary-lab';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname),'Boundary QA requires a local server');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY],timeout:45000});
const ids=['replit-production-deletion','github-mcp-injection','echoleak-copilot'];
const errors:string[]=[],checks:string[]=[];
const quizOnly=process.env.INCIDENT_BOUNDARY_QUIZ_ONLY==='1';
try {
  if(!quizOnly){
  for(const width of [1440,390,320]) {
    const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',serviceWorkers:'block'});
    await context.route('**/*',route=>{const url=new URL(route.request().url());return url.origin!==origin||route.request().method()!=='GET'||url.pathname.includes('/api/')?route.abort():route.continue();});
    await context.routeWebSocket('**/*',socket=>socket.close());
    const page=await context.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base);
    await page.waitForTimeout(500);
    async function mount(id:string) {
      await page.goto(`${base}#/research/${id}`);
      await page.waitForFunction(id=>document.querySelector('.ir-replay .is-mechanism')?.getAttribute('data-case')===id&&!document.querySelector<HTMLDetailsElement>('.ob-incident-activity')?.open,id,{timeout:12000});
      assert.equal(await page.locator('.ob-incident-activity').getAttribute('open'),null,'Optional lab starts closed');
      assert.equal(await page.locator('.ibl-lab').count(),0,'No lab is mounted before opting in');
      assert.equal(await page.locator('.ir-replay').count(),1,'Historical reconstruction remains available');
      await page.locator('.ob-incident-activity>summary').click();
      await page.locator('.ibl-lab').waitFor();
    }
    for(const id of ids) {
      await mount(id);const lab=page.locator('.ibl-lab');const storageBefore=await page.evaluate(()=>JSON.stringify({...localStorage}));
      assert.equal(await lab.getAttribute('data-moving'),'false');
      assert.equal(await lab.getByRole('button',{name:'Run the routes'}).count(),0);
      async function runSteps(){for(let i=0;i<4;i++)await lab.getByRole('button',{name:i?'Next connection →':'Start step by step'}).click();}
      await runSteps();assert.match(await lab.locator('.ibl-verdict').innerText(),/unwanted route is still open/);
      await lab.getByRole('checkbox',{name:/Add a written reminder/}).check();await runSteps();assert.match(await lab.locator('.ibl-verdict').innerText(),/unwanted route is still open/);
      const permissions=lab.locator('.ibl-gates input');await permissions.nth(1).uncheck();await runSteps();assert.match(await lab.locator('.ibl-verdict').innerText(),/Useful task preserved/);
      assert.equal(await lab.locator('.ibl-wanted').getAttribute('data-complete'),'true');assert.equal(await lab.locator('.ibl-unwanted').getAttribute('data-complete'),'false');
      await permissions.nth(0).uncheck();await runSteps();assert.match(await lab.locator('.ibl-verdict').innerText(),/so does the useful task/);
      await permissions.nth(0).focus();await page.keyboard.press('Space');await runSteps();
      assert.equal(await lab.locator('.ibl-verdict').getAttribute('data-success'),'true');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${id}/${width}: no page overflow`);
      const diagramOverflow=await lab.locator('.ibl-routes').evaluate(element=>{const outer=element.getBoundingClientRect();return [...element.querySelectorAll('*')].filter(child=>{const r=child.getBoundingClientRect();return r.width&& (r.left<outer.left-2||r.right>outer.right+2);}).map(el=>el.className);});
      assert.deepEqual(diagramOverflow,[],`${id}/${width}: no diagram overflow`);
      if(width===320){
        const proximity=await lab.locator('.ibl-unwanted').evaluate(element=>{const r=element.getBoundingClientRect(), c=document.querySelector('.ibl-transport')!.getBoundingClientRect();return {visible:Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top)),height:r.height,controlY:c.y,controlBottom:c.bottom};});
        assert(proximity.visible>=150,JSON.stringify(proximity));assert(proximity.controlY>=0&&proximity.controlBottom<=844,JSON.stringify(proximity));
      }
      await lab.locator('summary').click();assert.match(await lab.locator('.ibl-depth').innerText(),/invented|simplified/);
      assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storageBefore,'Lab does not write learning progress or storage');
      if(width!==390)await lab.locator('.ibl-stage').screenshot({path:`${out}/${id}-${width}.jpg`,type:'jpeg',quality:78});
    }
    checks.push(`${width}px: all three baseline, reminder-only, selective restriction, all-off, keyboard, source/assumptions, zero localStorage changes, and overflow checks passed`);
    await context.close();
  }
  const context=await browser.newContext({viewport:{width:1100,height:1000},reducedMotion:'no-preference',serviceWorkers:'block'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'&&!new URL(route.request().url()).pathname.includes('/api/')?route.continue():route.abort());await context.routeWebSocket('**/*',socket=>socket.close());
  const page=await context.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);await page.goto(base);await page.goto(base+'#/research/echoleak-copilot');await page.locator('.ob-incident-activity>summary').click();await page.evaluate(()=>{const spacer=document.createElement('div');spacer.style.height='2000px';document.body.append(spacer);});
  const lab=page.locator('.ibl-lab');await lab.waitFor();await lab.getByRole('button',{name:'Run the routes'}).click();await page.waitForTimeout(2200);assert.equal(await lab.getAttribute('data-moving'),'true');
  await lab.getByRole('button',{name:'Pause trace'}).click();const paused=await lab.locator('.ibl-phase>span').innerText();await page.waitForTimeout(2100);assert.equal(await lab.locator('.ibl-phase>span').innerText(),paused);
  await lab.getByRole('button',{name:'Run the routes'}).click();await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(200);assert.equal(await lab.getAttribute('data-moving'),'false');
  await lab.scrollIntoViewIfNeeded();await lab.getByRole('button',{name:'Run the routes'}).click();await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(150);assert.equal(await lab.getAttribute('data-moving'),'false');
  await page.emulateMedia({reducedMotion:'no-preference'});await lab.getByRole('button',{name:'Run the routes'}).click();await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(100);assert.equal(await lab.getAttribute('data-moving'),'false');
  await page.locator('.ob-incident-activity>summary').click();assert.equal(await lab.count(),0);await page.waitForTimeout(2000);
  checks.push('Explicit-play animation, pause stability, offscreen cancellation, reduced-motion cancellation, synthetic visibilitychange cancellation, and unmount verified. No autoplay on mount.');
  await context.close();
  }
  const quizContext=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',serviceWorkers:'block'});
  await quizContext.route('**/*',route=>{const url=new URL(route.request().url());return url.origin!==origin||route.request().method()!=='GET'||url.pathname.includes('/api/')?route.abort():route.continue();});
  await quizContext.routeWebSocket('**/*',socket=>socket.close());
  const quizPage=await quizContext.newPage();quizPage.setDefaultTimeout(12000);quizPage.setDefaultNavigationTimeout(20000);quizPage.on('pageerror',error=>errors.push(error.message));
  for(let index=0;index<INCIDENT_BOUNDARY_CHALLENGES.length;index++){
    const challenge=INCIDENT_BOUNDARY_CHALLENGES[index],incident=challenge.sourceIds![0];
    await quizPage.goto(base+'#/research/'+incident);
    await quizPage.waitForFunction(id=>document.querySelector('.ir-replay .is-mechanism')?.getAttribute('data-case')===id&&!document.querySelector<HTMLDetailsElement>('.ob-incident-activity')?.open,incident,{timeout:12000});
    await quizPage.locator('.ob-incident-activity>summary').click();await quizPage.locator('.ibl-lab').waitFor();
    const readProgress=async()=>parseLearning(await quizPage.evaluate(key=>localStorage.getItem(key),LEARNING_KEY));
    let progress=await readProgress();assert.equal(progress.records.length,index,'Opening lab/checkpoint alone adds no record');assert.equal(learningSummary(progress).xp,index*10);
    const checkpoint=quizPage.locator('.ob-incident-transfer .ob-checkpoint');
    assert.equal(await checkpoint.locator('.ob-checkpoint-options legend').innerText(),challenge.question);
    const wrong=challenge.choices.find(choice=>choice.id!==challenge.correctId)!,correct=challenge.choices.find(choice=>choice.id===challenge.correctId)!;
    await checkpoint.getByRole('radio',{name:wrong.text,exact:true}).check();await checkpoint.getByRole('radio',{name:'Confident',exact:true}).check();await checkpoint.getByRole('button',{name:/Check my prediction/}).click();
    assert.match(await checkpoint.locator('.ob-checkpoint-feedback').innerText(),/A useful distinction to revisit/);
    progress=await readProgress();let record=progress.records.find(record=>record.id===challenge.id)!;
    assert.equal(record.attempts,1);assert.equal(record.firstCorrect,false);assert.equal(record.firstConfidence,'confident');assert.equal(record.solvedAt,undefined);assert.equal(learningSummary(progress).xp,index*10);
    await checkpoint.getByRole('button',{name:/Try again from memory/}).click();await checkpoint.getByRole('radio',{name:correct.text,exact:true}).check();await checkpoint.getByRole('button',{name:/Check my prediction/}).click();
    assert.match(await checkpoint.locator('.ob-checkpoint-feedback').innerText(),/Your prediction holds/);
    progress=await readProgress();record=progress.records.find(record=>record.id===challenge.id)!;assert.equal(record.attempts,2);assert.equal(record.firstCorrect,false);assert.ok(record.solvedAt!==undefined);assert.equal(learningSummary(progress).xp,(index+1)*10);
    const persisted=JSON.stringify(progress);await quizPage.reload();await quizPage.locator('.ob-incident-activity').waitFor();assert.equal(JSON.stringify(await readProgress()),persisted,'Cold reload retains only UI-authored attempts');
  }
  await quizPage.goto(base+'#/progress');await quizPage.locator('.pc-history').waitFor();await quizPage.locator('.pc-history>summary').click();
  assert.equal(await quizPage.locator('.ob-learning-xp strong').innerText(),'30','Learning map shows all three earned question credits');
  const saved=parseLearning(await quizPage.evaluate(key=>localStorage.getItem(key),LEARNING_KEY)),summary=learningSummary(saved);
  assert.equal(saved.records.length,3);assert.equal(summary.xp,30);assert.equal(summary.firstCorrect,0);assert.equal(summary.practiceAttempts,6);assert.equal(summary.confidentTotal,3);assert.equal(summary.confidentCorrect,0);assert.equal(summary.retested,0);
  assert(saved.records.every(record=>record.attempts===2&&!record.firstCorrect&&record.firstConfidence==='confident'&&record.solvedAt!==undefined));
  await quizPage.locator('.pc-history').screenshot({path:`${out}/transfer-progress-1440.jpg`,type:'jpeg',quality:78});
  checks.push('All three real transfer checkpoints: native wrong/confident → retry → correct; first-prediction evidence retained; cold reload after each; exactly 3 records / 6 attempts / 30 XP / 0 first-correct / 0 retests; learning map verified. No progress injection.');
  await quizContext.close();
  assert.deepEqual(errors,[]);await writeFile(`${out}/${quizOnly?'quiz-report':'report'}.json`,JSON.stringify({fixture:'Actual research dossier integration against local server; external requests/APIs blocked',checks,errors},null,2));
  console.log(checks.join('\n'));
} finally {await browser.close();}
