/** Manual, local-only checks of evidence reach and private placement records. */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {NOTEBOOK_KEY} from '../../src/observatory/notebook-model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.COURT_INFERENCE_OUT??'out/observatory-qa/thirtyfirst-court-build';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
try {
  for(const width of [1440,390,320]) {
    const page=await browser.newPage({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',acceptDownloads:true});
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){blocked.push(`${request.method()} ${url.pathname}`);return route.abort();}
      return route.continue();
    });
    await page.goto(`${base}#/court`);await page.locator('.ci-lab').waitFor();
    if(width===1440)await page.locator('.ci-lab').screenshot({path:`${output}/choice-${width}.png`});
    const choices=page.locator('.ci-choices>button');
    await choices.nth(0).click();
    assert.match(await page.locator('.ci-response').innerText(),/navigation skill remained/);
    assert.equal(await page.locator('.cm-navigation').count(),1);assert.equal(await page.locator('.cm-guide').count(),1);assert.equal(await page.locator('.cm-learner').count(),1);
    assert.match(await page.locator('.ci-scope').innerText(),/New training/);
    const routeText=await page.locator('.ci-response').innerText();
    if(width!==390)await page.locator('.ci-response').screenshot({path:`${output}/supported-${width}.png`});
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.ci-response h4'));
    const resultPosition=await page.locator('.ci-response h4').boundingBox();assert.ok(resultPosition&&resultPosition.y>=0&&resultPosition.y<844,'Result is focused and visible after choosing');
    await page.getByRole('button',{name:/Try another reading/}).click();await choices.nth(1).click();
    assert.match(await page.locator('.ci-response h4').innerText(),/not a frequency estimate/);
    assert.match(await page.locator('.ci-scope').innerText(),/Not established here/i);
    assert.match(await page.locator('.ci-missing').innerText(),/representative set/);
    const rateText=await page.locator('.ci-response').innerText();
    assert.notEqual(routeText,rateText);
    if(width!==320)await page.locator('.ci-response').screenshot({path:`${output}/overreach-${width}.png`});
    await page.locator('.ci-sources>button').nth(1).click();
    assert.equal(await page.locator('.cm-navigation').count(),0);
    assert.match(await page.locator('.cm-backdoor').innerText(),/2023[\s\S]*2024[\s\S]*does not run a model/);
    assert.match(await page.locator('.ci-observed').innerText(),/proof-of-concept/);
    await page.getByRole('button',{name:/Try another reading/}).click();await page.keyboard.press('Tab');await choices.nth(2).focus();await page.keyboard.press('Space');
    assert.equal(await page.locator('.ci-choices').count(),0);assert.match(await page.locator('.ci-chosen').innerText(),/every safeguard/);
    assert.match(await page.locator('.ci-scope').innerText(),/Every possible safeguard/);
    if(width===320)await page.locator('.ci-response').screenshot({path:`${output}/installed-backdoor-${width}.png`});
    const source=await page.locator('.ci-source-line a').getAttribute('href');
    assert.equal(source,'https://arxiv.org/html/2401.05566#S1');
    const note='Synthetic private request: compare independent defenses; I remain unsure.';
    await page.locator('.ci-reason textarea').fill(note);
    const sockets=page.locator('.cd-sockets>button');
    await sockets.nth(0).click();await sockets.nth(1).click();await sockets.nth(2).click();
    assert.equal(await page.locator('.ob-court-pin').count(),3);
    for(const lane of ['case','challenge','change']){
      assert.match(await page.locator(`.lane-${lane} .cd-pin-record`).innerText(),/Failure of every safeguard/);
      assert.ok((await page.locator(`.lane-${lane} .cd-pin-record`).innerText()).includes(note));
    }
    await page.locator('.lane-challenge .cd-pin-record summary').click();
    await page.locator('.lane-challenge .cd-pin-record textarea').fill('Different private rationale for the challenge.');
    assert.ok((await page.locator('.lane-case .cd-pin-record').innerText()).includes(note));
    await sockets.nth(2).click();assert.equal(await page.locator('.lane-change .ob-court-pin').count(),0);
    if(width===1440)await page.locator('.ob-court-board').screenshot({path:`${output}/private-board-${width}.png`});
    assert.equal(await page.evaluate(()=>localStorage.length),0,'Drafts and readings do not autosave');
    const downloadReady=page.waitForEvent('download');
    await page.getByRole('button',{name:'Export text',exact:false}).click();
    const download=await downloadReady,path=await download.path();assert.ok(path);
    const exported=await readFile(path,'utf8');
    assert.ok(exported.includes(note));assert.ok(exported.includes('Different private rationale'));
    assert.ok(exported.includes('Installed a hidden rule'));assert.ok(exported.includes('A further test to consider:'));
    await page.getByRole('button',{name:'Save to Field Notes',exact:false}).click();
    const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}').reflections,NOTEBOOK_KEY);assert.equal(saved,exported);
    await page.getByRole('button',{name:'Clear this board draft',exact:true}).click();
    assert.equal(await page.locator('.ob-court-pin').count(),0);
    assert.equal(await page.locator('.ci-response').count(),0);
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}').reflections,NOTEBOOK_KEY),saved);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.keyboard.press('Tab');await choices.nth(3).focus();
    const focusVisible=await choices.nth(3).evaluate(node=>node.matches(':focus-visible'));assert.ok(focusVisible);
    await page.keyboard.press('Enter');assert.match(await page.locator('.ci-response h4').innerText(),/Keep the question open/);
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.ci-response h4'));
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.cm-switch button').first().evaluate(node=>node===document.activeElement),true,'Tab reaches the new user-controlled mechanism');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.getByRole('button',{name:/Try another reading/}).evaluate(node=>node===document.activeElement),true,'Shift+Tab returns to changing the interpretation');
    await page.keyboard.press('Tab');
    for(let tab=0;tab<4;tab++)await page.keyboard.press('Tab');
    assert.equal(await page.locator('.ci-source-line a').evaluate(node=>node===document.activeElement),true,'Tab reaches adjacent original source after mechanism controls');
    checks.push({width,routeText,rateText,source,focusVisible,resultPosition,privateRecords:true,paidCalls:0});
    await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await writeFile(`${output}/browser-report.json`,JSON.stringify({base,checks,errors,blocked},null,2));
  console.log(JSON.stringify({passed:checks.length,errors,blocked},null,2));
} finally {await browser.close();}
