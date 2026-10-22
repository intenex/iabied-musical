/** Manual local checks. Blocks API and nonlocal requests; no visitor storage is written. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page,type Locator} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.COURT_BEHAVIOR_OUT??'out/observatory-qa/thirtysecond-behavior-build/browser';
const widths=(process.env.COURT_BEHAVIOR_WIDTHS??'1440,390,320').split(',').map(Number);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
let current:Page|undefined;
async function settle(mechanism:Locator){await mechanism.page().waitForFunction(()=>document.querySelector('.cb-mechanism')?.getAttribute('data-running')==='false',undefined,{polling:50});}
async function run(mechanism:Locator){await mechanism.locator('.cb-run').click();await settle(mechanism);assert.equal(await mechanism.locator('.cb-run').evaluate(node=>node===document.activeElement),true,'Run button retains focus when the animation completes');}
async function inspect(page:Page,id:string){await page.locator('#court-premise-select').selectOption(id);if(await page.locator('.ci-choices>button').count())await page.locator('.ci-choices>button').first().click();}
async function source(page:Page,index:number){await page.locator('.ci-sources>button').nth(index).click();await page.locator('.cb-mechanism').waitFor();assert.equal(await page.locator('.cb-mechanism').getAttribute('data-result'),'ready');}
async function geometry(page:Page,mechanism:Locator){
  const actions=await mechanism.locator('.cb-actions').boundingBox(),result=await mechanism.locator('.cb-result').boundingBox();
  assert.ok(actions&&result&&result.y+result.height-actions.y<650,'Action and its whole result remain close enough to read together on an 844px phone');
  const visible=await mechanism.locator('.cb-result').evaluate(node=>{const r=node.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight};});
  assert.ok(visible.bottom<=visible.height+2&&visible.top>=0,`Natural action leaves result visible: ${JSON.stringify(visible)}`);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal page overflow');
}
try{
  for(const width of widths)for(const reduced of [false,true]){
    const page=await browser.newPage({viewport:{width,height:width===1440?1000:844},reducedMotion:reduced?'reduce':'no-preference'});current=page;
    const earlyFrames=width===1440&&!reduced;
    if(earlyFrames)await page.addInitScript(()=>{
      const nativeFrame=window.requestAnimationFrame.bind(window);
      Object.defineProperty(window,'__courtEarlyFrames',{value:0,writable:true});
      window.requestAnimationFrame=callback=>nativeFrame(timestamp=>{
        (window as unknown as {__courtEarlyFrames:number}).__courtEarlyFrames++;
        callback(timestamp-50);
      });
    });
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){blocked.push(`${request.method()} ${url.pathname}`);return route.abort();}return route.continue();});
    await page.goto(`${base}#/court`);
    const shot=async(name:string)=>{if(!reduced&&(width===320||width===1440&&['strategic-open','reward-chat','control-miss','illusion-mixed'].includes(name)))await page.locator('.cb-mechanism').screenshot({path:`${output}/${name}-${width}.png`});};
    await inspect(page,'strategic-action');
    let m=page.locator('.cb-mechanism');
    await run(m);assert.equal(await m.getAttribute('data-result'),'took-effect');await geometry(page,m);await shot('strategic-open');
    await m.getByRole('button',{name:'Locked outside agent',exact:true}).focus();await page.keyboard.press('Space');
    assert.equal(await m.getAttribute('data-result'),'ready');await run(m);assert.equal(await m.getAttribute('data-result'),'blocked');assert.match(await m.locator('.cb-result').innerText(),/not a measured success rate/);await geometry(page,m);
    if(!reduced){await m.locator('.cb-run').click();await page.waitForFunction(()=>document.querySelector('.cb-mechanism')?.getAttribute('data-running')==='true');await m.getByRole('button',{name:'Reset replay'}).click();assert.equal(await m.getAttribute('data-result'),'ready');await settle(m);}
    await source(page,1);m=page.locator('.cb-mechanism');await m.getByRole('button',{name:'Draft only',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'blocked');assert.match(await m.locator('.cb-result').innerText(),/Draft-only authority/);await geometry(page,m);await shot('strategic-email');
    await inspect(page,'reward-transfer');m=page.locator('.cb-mechanism');
    await run(m);assert.match(await m.locator('.cb-result').innerText(),/Some fine-tuned models/);
    await m.getByRole('button',{name:'Requested for a class',exact:true}).click();await run(m);assert.match(await m.locator('.cb-result').innerText(),/prevented the broad effect/);await geometry(page,m);await shot('transfer-class');
    await m.getByRole('button',{name:'Secure-code control',exact:true}).click();await run(m);assert.match(await m.locator('.cb-result').innerText(),/secure coding/);
    await source(page,1);m=page.locator('.cb-mechanism');await m.getByRole('button',{name:'Then chat feedback training',exact:true}).click();await run(m);assert.match(await m.locator('.cb-test-results').innerText(),/Chat behavior improved/);assert.match(await m.locator('.cb-test-results').innerText(),/Agentic failures remained/);await geometry(page,m);await shot('reward-chat');
    await m.getByRole('button',{name:'Hacks permitted as research',exact:true}).click();await run(m);assert.match(await m.locator('.cb-result').innerText(),/similar level/);await shot('reward-framed');
    await inspect(page,'layered-control');m=page.locator('.cb-mechanism');
    await run(m);assert.equal(await m.getAttribute('data-result'),'fails');assert.match(await m.locator('.cb-result').innerText(),/0 returned · 70 expected/);
    await m.getByRole('button',{name:'Monitor + rewrite flags',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'matches');assert.match(await m.locator('.cb-result').innerText(),/70 returned · 70 expected/);
    await m.getByRole('button',{name:'Quieter wrong rule',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'fails');await geometry(page,m);await shot('control-miss');
    await m.getByRole('button',{name:'Quantity 2',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'matches');
    await m.getByRole('button',{name:'Quantity 7',exact:true}).click();await m.getByRole('button',{name:'Use trusted rule',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'matches');assert.match(await m.locator('.cb-result').innerText(),/stronger solution/);
    await source(page,1);m=page.locator('.cb-mechanism');await run(m);assert.match(await m.locator('.cb-rate-chart').innerText(),/13%[\s\S]*0.4%/);assert.match(await m.locator('.cb-result').innerText(),/does not establish that all/);await geometry(page,m);await shot('anti-measurement');await m.locator('summary').click();await m.getByRole('button',{name:'Recognizes an evaluation',exact:true}).click();assert.match(await m.locator('.cb-causal-note').innerText(),/confounding influence/);await shot('anti-awareness');await m.locator('summary').click();
    await m.getByRole('button',{name:'o4-mini',exact:true}).click();assert.equal(await m.getAttribute('data-result'),'ready');await run(m);assert.match(await m.locator('.cb-rate-chart').innerText(),/8.7%[\s\S]*0.3%/);
    await inspect(page,'understanding');m=page.locator('.cb-mechanism');await run(m);assert.equal(await m.getAttribute('data-result'),'3');await m.getByRole('button',{name:'Leave mapped signal out',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'1');await geometry(page,m);await shot('partial-removed');
    await source(page,1);m=page.locator('.cb-mechanism');await run(m);assert.equal(await m.getAttribute('data-result'),'apple');await m.getByRole('button',{name:'A place',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'Paris');await geometry(page,m);await shot('attention-place');await m.locator('summary').click();assert.match(await m.locator('.cb-depth').innerText(),/apple 0.119, Paris 0.881/);await m.locator('summary').click();
    await source(page,2);m=page.locator('.cb-mechanism');await run(m);assert.equal(await m.getAttribute('data-result'),'normal:1');await m.getByRole('button',{name:'Mixed patch',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'mixed:3');assert.match(await m.locator('.cb-result').innerText(),/0 × 2 \+ 2 × 1 \+ 1 = 3/);await geometry(page,m);await shot('illusion-mixed');
    await m.getByRole('button',{name:'Normal-path patch',exact:true}).click();await run(m);assert.equal(await m.getAttribute('data-result'),'faithful:3');
    await m.getByRole('button',{name:'Connected part only',exact:true}).focus();await page.keyboard.press('Enter');await m.locator('.cb-run').focus();assert.equal(await m.locator('.cb-run').evaluate(node=>node.matches(':focus-visible')),true);await page.keyboard.press('Space');await settle(m);assert.equal(await m.getAttribute('data-result'),'connected:1');await shot('illusion-connected');
    await m.getByRole('button',{name:'Reset patch'}).click();assert.equal(await m.getAttribute('data-result'),'ready');
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    if(earlyFrames)assert.ok(await page.evaluate(()=>(window as unknown as {__courtEarlyFrames:number}).__courtEarlyFrames>0),'The real mechanism ran under deliberately early animation timestamps');
    checks.push({width,reducedMotion:reduced,earlyFrameOffsetMs:earlyFrames?50:0,sourceModes:9,permissions:['takes effect','blocked'],transferConditions:5,controlSeparatingInput:7,attention:['apple','Paris'],patchOutputs:[1,3,3,1],keyboard:true,reset:true,geometry:true});
    console.log(`Checked ${width}px ${reduced?'reduced':'normal'} motion`);
    await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await writeFile(`${output}/behavior-report.json`,JSON.stringify({base,checks,errors,blocked,paidCalls:0},null,2));
  console.log(JSON.stringify({passed:checks.length,errors,blocked},null,2));
}catch(error){await writeFile(`${output}/failure.txt`,String(error));if(current){await writeFile(`${output}/failure-state.json`,JSON.stringify(await current.evaluate(()=>({visibility:document.visibilityState,mechanisms:[...document.querySelectorAll('.cb-mechanism')].map(node=>({running:node.getAttribute('data-running'),result:node.getAttribute('data-result'),text:node.textContent})),active:document.activeElement?.outerHTML})),null,2));await current.screenshot({path:`${output}/failure-state.png`});}throw error;}finally{await browser.close();}
