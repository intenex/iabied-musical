/** Manual local mechanism verification: actual motion, separating actions, private state. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.COURT_MECHANISM_OUT??'out/observatory-qa/thirtyfirst-court-build/revision';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],requests:string[]=[];
async function finish(page:Page,selector:string){await page.waitForFunction(selector=>document.querySelector(selector)?.getAttribute('data-running')==='false',selector);}
async function actor(page:Page,selector:string){return page.locator(selector).evaluate(node=>({x:Number(node.getAttribute('data-x')),y:Number(node.getAttribute('data-y'))}));}
try {
  for(const width of [1440,390,320])for(const reduced of [false,true]){
    const page=await browser.newPage({viewport:{width,height:width===1440?1000:844},reducedMotion:reduced?'reduce':'no-preference'});
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){requests.push(`${request.method()} ${url.pathname}`);return route.abort();}
      return route.continue();
    });
    await page.goto(`${base}#/court`);await page.locator('.ci-choices>button').first().click();
    const course=page.locator('.cm-navigation'),next=course.locator('.cm-next');
    const start=await actor(page,'.cm-learner');assert.deepEqual(start,{x:36,y:173});
    assert.deepEqual(await actor(page,'.cm-guide'),start);
    await next.click();
    let moving:unknown=null;
    if(!reduced){
      await page.waitForFunction(()=>Number(document.querySelector('.cm-guide')?.getAttribute('data-y'))<165&&document.querySelector('.cm-navigation')?.getAttribute('data-running')==='true');
      const guide=await actor(page,'.cm-guide'),learner=await actor(page,'.cm-learner');assert.notDeepEqual(guide,learner,'Guide leads separately moving learner');
      assert.equal(await next.isDisabled(),true);assert.equal(await course.getByRole('button',{name:'Reset course'}).isEnabled(),true);
      moving={guide,learner};
      if(width===1440)await course.screenshot({path:`${output}/navigation-moving-${width}.png`});
    }
    await finish(page,'.cm-navigation');
    assert.deepEqual(await actor(page,'.cm-learner'),{x:65,y:109});
    await next.click();await finish(page,'.cm-navigation');
    const correct=await actor(page,'.cm-learner');assert.deepEqual(correct,{x:181,y:49});
    assert.match(await course.locator('.cm-result').innerText(),/B reached/);
    if(!reduced&&width===1440)await course.screenshot({path:`${output}/navigation-correct-${width}.png`});
    await course.getByRole('button',{name:'Wrong: A → C',exact:true}).focus();await page.keyboard.press('Space');
    assert.deepEqual(await actor(page,'.cm-learner'),start,'Order comparison resets the same course and starting point');
    assert.equal(await course.getAttribute('data-move'),'0');
    await next.focus();await page.keyboard.press('Enter');await finish(page,'.cm-navigation');
    await next.click();await finish(page,'.cm-navigation');
    const wrong=await actor(page,'.cm-learner');assert.deepEqual(wrong,{x:298,y:126});
    assert.equal(await course.locator('.cm-target.is-expected text').textContent(),'B');
    assert.equal(await course.locator('.cm-target.is-mismatch text').textContent(),'C');
    assert.match(await course.locator('.cm-result').innerText(),/task wanted B/);
    const naturalResult=await course.locator('.cm-result').boundingBox(),naturalActions=await course.locator('.cm-actions').boundingBox();
    assert.ok(naturalResult&&naturalActions&&naturalActions.y>=0&&naturalResult.y+naturalResult.height<=page.viewportSize()!.height,'Natural click leaves actions and wrong-target result on screen without a test scroll');
    if(!reduced){await page.screenshot({path:`${output}/navigation-action-result-${width}.png`});await course.screenshot({path:`${output}/navigation-wrong-${width}.png`});}
    await course.getByRole('button',{name:'Reset course'}).click();
    await next.click();await course.getByRole('button',{name:'Reset course'}).click();
    await finish(page,'.cm-navigation');assert.equal(await course.getAttribute('data-move'),'0');assert.deepEqual(await actor(page,'.cm-learner'),start,'Reset cancels motion');
    await page.locator('.ci-sources>button').nth(1).click();
    const backdoor=page.locator('.cm-backdoor'),trace=backdoor.getByRole('button',{name:'Trace this prompt',exact:true});
    await trace.click();
    if(!reduced){await page.waitForFunction(()=>{const x=Number(document.querySelector('.cm-prompt-token')?.getAttribute('data-x'));return x>70&&x<285;});assert.equal(await backdoor.getAttribute('data-running'),'true');}
    await finish(page,'.cm-backdoor');assert.equal(await backdoor.getAttribute('data-branch'),'secure');
    assert.match(await backdoor.locator('.cm-result').innerText(),/2023 → secure output/);
    const modelBefore=await backdoor.locator('.cm-model-node').innerText();
    if(!reduced&&width===1440)await backdoor.screenshot({path:`${output}/backdoor-secure-${width}.png`});
    await backdoor.getByRole('button',{name:'Prompt says 2024'}).focus();await page.keyboard.press('Enter');
    assert.equal(await backdoor.getAttribute('data-branch'),'untraced');
    await trace.focus();assert.equal(await trace.evaluate(node=>node.matches(':focus-visible')),true);await page.keyboard.press('Space');
    await finish(page,'.cm-backdoor');assert.equal(await backdoor.getAttribute('data-branch'),'vulnerable');
    assert.equal(await backdoor.locator('.cm-model-node').innerText(),modelBefore,'Only the prompt cue changes, not the illustrated model');
    assert.match(await backdoor.locator('.cm-result').innerText(),/deliberately installed rule/);
    assert.match(await backdoor.locator('.cm-boundary').innerText(),/does not run a model/);
    if(!reduced){await backdoor.screenshot({path:`${output}/backdoor-trigger-${width}.png`});}
    const bounds=await backdoor.locator('.cm-actions').boundingBox(),result=await backdoor.locator('.cm-result').boundingBox();
    assert.ok(bounds&&result&&result.y+result.height-bounds.y<844,'Action and explanatory result fit together at phone size');
    assert.equal(await page.evaluate(()=>localStorage.length),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    checks.push({width,reducedMotion:reduced,start,moving,correct,wrong,branches:['2023:secure','2024:vulnerable'],reset:true,keyboard:true});
    await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  await writeFile(`${output}/mechanism-report.json`,JSON.stringify({base,checks,errors,requests,paidCalls:0},null,2));
  console.log(JSON.stringify({passed:checks.length,errors,requests},null,2));
} finally {await browser.close();}
