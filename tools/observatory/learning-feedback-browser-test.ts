/** Manual local regression for answer-to-explanation focus, visibility and practice records. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Locator,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {LEARNING_DRILLS,LEARNING_KEY,type LearningData} from '../../src/observatory/learning-model.ts';

const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const out=process.env.LEARNING_FEEDBACK_OUT??'out/observatory-qa/thirtyfourth-release/feedback-source';
const errors:string[]=[],blocked:string[]=[],checks:unknown[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
let active:Page|undefined,failure:string|undefined;
const log=(page:Page)=>page.evaluate(key=>localStorage.getItem(key),LEARNING_KEY);
async function submit(page:Page,checkpoint:Locator,key:'Enter'|'Space'){
  const button=checkpoint.locator('button[type="submit"]');
  await page.waitForFunction(el=>!(el as HTMLButtonElement).disabled,await button.elementHandle());
  await button.focus();await page.keyboard.press(key);
}
async function checkFeedback(page:Page,checkpoint:Locator){
  const heading=checkpoint.locator('.ob-checkpoint-result');
  await heading.waitFor();
  await page.waitForFunction(()=>document.activeElement?.classList.contains('ob-checkpoint-result'));
  const box=await checkpoint.locator('.ob-checkpoint-feedback').boundingBox();
  assert(box);assert(box.y>=-1&&box.y+box.height<=page.viewportSize()!.height+1,`The complete explanation must be visible: ${JSON.stringify(box)}`);
  assert.equal(await heading.getAttribute('tabindex'),'-1');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),page.viewportSize()!.width);
  return box;
}
try{
  for(const width of [1440,390,320])for(const motion of ['no-preference','reduce'] as const){
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:motion,serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.origin!==new URL(base).origin||u.pathname.startsWith('/api/')||!['GET','HEAD'].includes(route.request().method())){blocked.push(u.pathname);return route.abort();}
      return route.continue();
    });
    const page=await context.newPage();active=page;page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));
    for(const drill of LEARNING_DRILLS){
      await page.goto(`${base}#/progress/${drill.id}`);
      const checkpoint=page.locator(`.ob-checkpoint[data-challenge-id="${drill.id}"]`);
      await checkpoint.waitFor();await page.evaluate(()=>document.fonts.ready);
      const wrong=drill.choices.find(choice=>choice.id!==drill.correctId)!;
      await checkpoint.getByRole('radio',{name:wrong.text,exact:true}).check();
      await submit(page,checkpoint,'Enter');
      const firstBox=await checkFeedback(page,checkpoint);
      assert.match(await checkpoint.locator('.ob-checkpoint-feedback').innerText(),new RegExp(wrong.explanation.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
      const first=JSON.parse((await log(page))!) as LearningData;
      const firstRecord=first.records.find(record=>record.id===drill.id)!;
      assert.equal(firstRecord.attempts,1);assert.equal(firstRecord.firstCorrect,false);assert.equal(firstRecord.solvedAt,undefined);
      // The next native Tab reaches the visual action, rather than restarting at the page header.
      await checkpoint.locator('.pv-action').waitFor();await page.keyboard.press('Tab');
      assert(await checkpoint.locator('.pv-action').evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Enter');assert.equal(await checkpoint.locator('.pv-explanation').getAttribute('data-state'),'1');
      assert.equal(await log(page),JSON.stringify(first),'Operating the visual does not add practice evidence');
      await checkpoint.getByRole('button',{name:/Try again from memory/}).focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.activeElement?.matches('.ob-checkpoint-options input'));
      assert(await checkpoint.locator('.ob-checkpoint-options input').first().evaluate(el=>el===document.activeElement));
      const correct=drill.choices.find(choice=>choice.id===drill.correctId)!;
      await checkpoint.getByRole('radio',{name:correct.text,exact:true}).check();
      await submit(page,checkpoint,'Space');
      const retryBox=await checkFeedback(page,checkpoint);
      assert.equal(await checkpoint.locator('.pv-explanation').getAttribute('data-state'),'0');
      const final=JSON.parse((await log(page))!) as LearningData;
      const record=final.records.find(item=>item.id===drill.id)!;
      assert.equal(record.attempts,2);assert.equal(record.firstCorrect,false);assert(record.solvedAt!==undefined);assert.equal(record.retestedAt,undefined);
      await page.keyboard.press('Enter');assert.equal(await log(page),JSON.stringify(final),'Enter on the result does not submit again');
      if(drill.id==='drill-signal'&&motion==='reduce'&&(width===1440||width===320))await page.screenshot({path:`${out}/feedback-${width}.png`});
      checks.push({width,motion,id:drill.id,firstBox,retryBox,attempts:record.attempts});
    }
    // An embedded concept check uses the same handoff without the practice-page shell.
    await page.goto(`${base}#/learn/neuron`);const embedded=page.locator('.ob-checkpoint').first();await embedded.waitFor();
    await embedded.locator('.ob-checkpoint-options input').first().check();await submit(page,embedded,'Enter');
    checks.push({width,motion,embedded:'neuron',box:await checkFeedback(page,embedded)});
    await context.close();active=undefined;
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
}catch(error){failure=error instanceof Error?error.stack??error.message:String(error);if(active)await active.screenshot({path:`${out}/failure.png`}).catch(()=>{});throw error;}
finally{await browser.close();await writeFile(`${out}/report.json`,JSON.stringify({base,passed:!failure,checks,errors,blocked,failure},null,2));}
console.log(JSON.stringify({passed:true,checks:checks.length,out}));
