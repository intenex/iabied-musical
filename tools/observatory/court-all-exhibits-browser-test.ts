/** Manual local integration checks; isolated storage, blocked AI and external requests. */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {NOTEBOOK_KEY} from '../../src/observatory/notebook-model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.COURT_ALL_OUT??'out/observatory-qa/thirtysecond-release/all-exhibits';
const expected=['visible-behavior','strategic-action','reward-transfer','layered-control','understanding','oversight','uncertainty','benefits','verification'];
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
try{
  for(const width of [1440,320]){
    const page=await browser.newPage({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',acceptDownloads:true});
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){blocked.push(`${request.method()} ${url.pathname}`);return route.abort();}return route.continue();});
    await page.goto(`${base}#/court`);await page.locator('.ci-lab').waitFor();
    assert.deepEqual(await page.locator('#court-premise-select option').evaluateAll(nodes=>nodes.map(node=>(node as HTMLOptionElement).value)),expected);
    const records:{id:string;source:string;reason:string;interpretation:string}[]=[];
    for(const [index,id] of expected.entries()){
      await page.locator('#court-premise-select').selectOption(id);
      assert.equal(await page.locator('.ci-lab').count(),1);
      assert.equal(await page.locator('.ci-response').count(),0,'A new exhibit does not inherit the last exhibit’s reading');
      assert.match(await page.locator('.ci-lab').getAttribute('aria-label')??'',new RegExp(String(index+1).padStart(2,'0')));
      const choiceCount=await page.locator('.ci-choices>button').count();assert.ok(choiceCount>=3);
      const sourceCount=Math.max(1,await page.locator('.ci-sources>button').count());
      const sources:string[]=[],interpretations:string[]=[];
      for(let source=0;source<sourceCount;source++){
        if(sourceCount>1)await page.locator('.ci-sources>button').nth(source).click();
        for(let choice=0;choice<choiceCount;choice++){
          if(await page.locator('.ci-chosen').count())await page.getByRole('button',{name:/Try another reading/}).click();
          await page.locator('.ci-choices>button').nth(choice).click();
          await page.waitForFunction(()=>document.activeElement===document.querySelector('.ci-response h4'));
          assert.ok((await page.locator('.ci-inference p').innerText()).trim().length>20);
          assert.ok((await page.locator('.ci-missing p').innerText()).trim().length>20);
          assert.ok(await page.locator('.ci-mechanism svg,.ci-mechanism canvas,.ci-mechanism .cb-training-stage,.ci-mechanism .cb-rate-chart').count(),`${id} source ${source}: a visual mechanism is present`);
          assert.ok(await page.locator('.ci-mechanism button,.ci-mechanism input,.ci-mechanism select').count(),`${id} source ${source}: the mechanism is operable`);
          interpretations.push(await page.locator('.ci-response h4').innerText());
        }
        const href=await page.locator('.ci-source-line a').getAttribute('href');assert.ok(href);assert.ok(href.startsWith('https://'));sources.push(href);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${id} source ${source} must fit ${width}px`);
      }
      assert.equal(new Set(sources).size,sourceCount,'Source buttons must point to distinct originals');
      assert.ok(new Set(interpretations).size>1,'Different interpretations receive different explanations');
      const reason=`Synthetic reason for ${id}: keep this source distinct.`;
      await page.locator('.ci-reason textarea').fill(reason);
      const interpretation=await page.locator('.ci-chosen p').innerText();
      await page.locator('.cd-sockets>button').nth(0).click();
      const pin=page.locator('.lane-case .ob-court-pin').last();
      assert.ok((await pin.innerText()).includes(reason));
      assert.equal(await pin.locator('.cd-pin-record>a').getAttribute('href'),sources.at(-1));
      records.push({id,source:sources.at(-1)!,reason,interpretation});
      checks.push({width,id,sourceCount,choiceCount,sources,independentPlacement:true});
    }
    assert.equal(await page.locator('.lane-case .cd-pin-record').count(),9);
    assert.equal(await page.evaluate(()=>localStorage.length),0,'No autosave or progress credit for a stance');
    await page.locator('#court-premise-select').selectOption('strategic-action');
    assert.ok((await page.locator('.ci-chosen p').innerText()).includes(records[1].interpretation));
    assert.equal(await page.locator('.ci-reason textarea').inputValue(),records[1].reason);
    await page.locator('.ci-reason textarea').fill('A different reason on the challenge side.');
    await page.locator('.cd-sockets>button').nth(1).click();
    assert.ok((await page.locator('.lane-case .ob-court-pin').nth(1).innerText()).includes(records[1].reason));
    assert.match(await page.locator('.lane-challenge .cd-pin-record').innerText(),/different reason/);
    const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export text',exact:false}).click();
    const download=await pending,path=await download.path();assert.ok(path);const exported=await readFile(path,'utf8');
    for(const record of records){assert.ok(exported.includes(record.reason));assert.ok(exported.includes(record.source));}
    assert.ok(exported.includes('A different reason on the challenge side.'));
    await page.getByRole('button',{name:'Save to Field Notes',exact:false}).click();
    if(exported.length<=12_000){assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}').reflections,NOTEBOOK_KEY),exported);}
    else{assert.match(await page.locator('.ob-reflection-status').innerText(),/storage limit/);assert.equal(await page.evaluate(()=>localStorage.length),0,'A large board must not be silently truncated');}
    const saved=await page.evaluate(key=>localStorage.getItem(key),NOTEBOOK_KEY);
    await page.getByRole('button',{name:'Clear this board draft',exact:true}).click();
    assert.equal(await page.locator('.ob-court-pin').count(),0);assert.equal(await page.locator('.ci-response').count(),0);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),NOTEBOOK_KEY),saved,'Clearing a board preserves explicit saved copies');
    await page.locator('#court-premise-select').selectOption('visible-behavior');assert.equal(await page.locator('.ci-response').count(),0);
    await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await writeFile(`${output}/report.json`,JSON.stringify({base,checks,errors,blocked,providerCalls:0},null,2));
  console.log(JSON.stringify({passed:checks.length,errors,blocked},null,2));
}finally{await browser.close();}
