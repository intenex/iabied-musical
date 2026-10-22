/** Manual local checks. No provider calls, user profile, production writes or hosted execution. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Locator,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.COURT_SYSTEMS_OUT??'out/observatory-qa/thirtysecond-systems-build';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const errors:string[]=[],blocked:string[]=[],checks:unknown[]=[],keyboardChecks:unknown[]=[];
async function finish(mechanism:Locator){await mechanism.page().waitForFunction(()=>document.querySelector('.cs-mechanism')?.getAttribute('data-running')==='false');}
async function visibleResult(mechanism:Locator){await mechanism.page().waitForFunction(()=>{const root=document.querySelector('.cs-mechanism'),a=root?.querySelector('.cs-actions')?.getBoundingClientRect(),r=root?.querySelector('.cs-result')?.getBoundingClientRect();return a&&r&&a.top>=-1&&r.bottom<=innerHeight+1;},undefined,{timeout:4000});}
async function trace(mechanism:Locator){const button=mechanism.locator('.cs-actions>button').first();await button.click();const focus=await button.evaluate(el=>({held:document.activeElement===el,active:document.activeElement?.outerHTML.slice(0,500),mechanism:el.closest('.cs-mechanism')?.className}));assert.equal(focus.held,true,`Action keeps focus when motion begins: ${JSON.stringify(focus)}`);await finish(mechanism);await visibleResult(mechanism);assert.equal(await button.evaluate(el=>document.activeElement===el),true,'Action keeps keyboard focus through its completed trace');}
async function tabTrace(mechanism:Locator){
  const page=mechanism.page(),button=mechanism.locator('.cs-actions>button').first();let tabs=0;
  // No locator.focus, click, scrollIntoView or screenshot before the geometry check.
  while(!await button.evaluate(el=>document.activeElement===el)&&tabs<30){await page.keyboard.press('Tab');tabs++;}
  assert.ok(tabs<30,'Native Tab reaches the trace action');await page.keyboard.press('Enter');await finish(mechanism);await visibleResult(mechanism);
  assert.equal(await button.evaluate(el=>document.activeElement===el),true,'Native keyboard trace retains focus');
  keyboardChecks.push({width:page.viewportSize()!.width,name:await mechanism.getAttribute('class'),tabs,geometry:await mechanism.evaluate(el=>({action:el.querySelector('.cs-actions')!.getBoundingClientRect().toJSON(),result:el.querySelector('.cs-result')!.getBoundingClientRect().toJSON()}))});
}
async function optionDoesNotReveal(mechanism:Locator){const page=mechanism.page(),before=await page.evaluate(()=>scrollY);const after=await page.evaluate(()=>new Promise<number>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(scrollY)))));assert.equal(after,before,'Changing an option does not reveal/scroll the result');}
async function open(page:Page,id:string,source=0){
  await page.locator('#court-premise-select').selectOption(id);
  if(await page.locator('.ci-choices>button').count())await page.locator('.ci-choices>button').first().click();
  if(source)await page.locator('.ci-sources>button').nth(source).click();
  const mechanism=page.locator('.cs-mechanism');await mechanism.waitFor();return mechanism;
}
async function capture(mechanism:Locator,name:string,width:number,reduced:boolean){
  const adjacent=await mechanism.evaluate(node=>{const a=node.querySelector('.cs-actions')!.getBoundingClientRect(),r=node.querySelector('.cs-result')!.getBoundingClientRect();return {span:r.bottom-a.top,resultBottom:r.bottom,actionTop:a.top};});
  assert.ok(adjacent.span<400,`${name}: action and result remain a compact unit`);
  assert.ok(adjacent.actionTop>=-1&&adjacent.resultBottom<=mechanism.page().viewportSize()!.height+1,`${name}: the natural action leaves its result visible without a test scroll (${JSON.stringify(adjacent)})`);
  if(!reduced){await mechanism.page().screenshot({path:`${output}/${name}-viewport-${width}.png`});await mechanism.screenshot({path:`${output}/${name}-${width}.png`});}
  const overflowing=await mechanism.evaluate(node=>Array.from(node.querySelectorAll('button,input')).filter(el=>{const r=el.getBoundingClientRect(),s=node.getBoundingClientRect();return r.left<s.left-1||r.right>s.right+1;}).map(el=>el.textContent));
  assert.deepEqual(overflowing,[],`${name}: controls remain in bounds`);
  checks.push({name,width,reduced,adjacent});
}
try{
  const widths=process.env.COURT_SYSTEMS_WIDTHS?.split(',').map(Number)??[1440,390,320];
  for(const width of widths)for(const reduced of [false,true]){
    const page=await browser.newPage({viewport:{width,height:width===1440?1000:844},reducedMotion:reduced?'reduce':'no-preference'});
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){blocked.push(`${request.method()} ${url.pathname}`);return route.abort();}return route.continue();});
    await page.goto(`${base}#/court`);
    let m=await open(page,'oversight');
    await trace(m);assert.match(await m.locator('.cs-result').innerText(),/short of full ability/);
    await m.getByRole('button',{name:'Encourage own predictions',exact:true}).focus();await page.keyboard.press('Space');
    await trace(m);assert.match(await m.locator('.cs-result').innerText(),/helped on language tasks/);
    await capture(m,'weak-labels',width,reduced);
    await m.getByRole('button',{name:'Reset',exact:true}).click();assert.equal(await m.locator('.cs-stage').getAttribute('data-complete'),'false');
    m=await open(page,'oversight',1);
    await tabTrace(m);assert.match(await m.locator('.cs-result').innerText(),/Direct-answer baseline/);
    await m.getByRole('button',{name:'Two sides',exact:true}).click();await trace(m);assert.match(await m.locator('.cs-result').innerText(),/Debate beat direct answering/);
    await m.getByRole('button',{name:'Harder reasoning',exact:true}).click();await optionDoesNotReveal(m);await trace(m);assert.match(await m.locator('.cs-result').innerText(),/mixed/);
    await capture(m,'debate',width,reduced);
    m=await open(page,'uncertainty');
    await trace(m);assert.match(await m.locator('.cs-result').innerText(),/insufficient for loss of control/);
    await m.getByRole('button',{name:'A future forecast',exact:true}).click();await trace(m);
    assert.equal(await m.locator('.cs-traveler').getAttribute('data-x'),'214.00');assert.match(await m.locator('.cs-result').innerText(),/with what access/);
    await m.getByRole('button',{name:'Evading a test',exact:true}).click();await trace(m);assert.match(await m.locator('.cs-result').innerText(),/persist beyond selected tests/);
    await m.getByRole('button',{name:'Safety measures',exact:true}).click();await trace(m);assert.match(await m.locator('.cs-result').innerText(),/Which measures still work/);
    await capture(m,'forecast',width,reduced);
    m=await open(page,'benefits');await trace(m);assert.match(await m.locator('.cs-result').innerText(),/larger reported gains/i);assert.equal(await m.locator('.cs-stage').getAttribute('data-fit'),'fills-gap');assert.equal(await m.locator('.cs-offered-piece').getAttribute('data-y'),'165.00');
    await m.getByRole('button',{name:'Experienced / higher skilled',exact:true}).click();await optionDoesNotReveal(m);await trace(m);assert.match(await m.locator('.cs-result').innerText(),/little reported gain/i);assert.equal(await m.locator('.cs-stage').getAttribute('data-fit'),'duplicate');assert.equal(await m.locator('.cs-offered-piece').getAttribute('data-y'),'110.00');assert.equal(await m.locator('.cs-knowledge-slot.is-known').count(),1);assert.equal(await m.locator('.cs-duplicate-mark').count(),1);
    const offered=await m.locator('.cs-offered-piece').boundingBox();assert.ok(offered);for(const person of [m.locator('.cs-node').first(),m.locator('.cs-node').nth(1)]){const actor=await person.boundingBox();assert.ok(actor);assert.ok(offered.x+offered.width<=actor.x||actor.x+actor.width<=offered.x||offered.y+offered.height<=actor.y||actor.y+actor.height<=offered.y,'Suggestion stays clear of Assistant/Worker and their labels');}
    await capture(m,'workplace',width,reduced);
    m=await open(page,'benefits',1);await tabTrace(m);assert.equal(await m.locator('.cs-copy.is-active').count(),3);
    await page.keyboard.press('Tab');const remove=m.getByRole('button',{name:'Remove original',exact:true});assert.equal(await remove.evaluate(el=>document.activeElement===el),true);await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('.cs-copy-stage')?.getAttribute('data-recalled')==='true');await visibleResult(m);assert.equal(await remove.evaluate(el=>document.activeElement===el),true,'Removing the original preserves action focus');assert.equal(await m.locator('.cs-copy.is-active').count(),3);assert.equal(await m.locator('.cs-cross').count(),1);assert.match(await m.locator('.cs-result').innerText(),/does not recall the copies/);
    await capture(m,'copies',width,reduced);
    await m.getByRole('button',{name:'Reset',exact:true}).click();assert.equal(await m.locator('.cs-copy.is-active').count(),0);
    m=await open(page,'verification');
    await trace(m);assert.equal(await m.locator('.cs-stage').getAttribute('data-stop'),'0');
    await m.getByRole('checkbox',{name:'Relevant records accessible',exact:true}).check();await trace(m);assert.equal(await m.locator('.cs-stage').getAttribute('data-stop'),'1');
    await m.getByRole('checkbox',{name:'Independent reviewer',exact:true}).focus();await page.keyboard.press('Space');await tabTrace(m);assert.equal(await m.locator('.cs-stage').getAttribute('data-stop'),'3');
    await m.getByRole('button',{name:'Every future action is safe',exact:true}).click();await trace(m);assert.equal(await m.locator('.cs-stage').getAttribute('data-stop'),'2');assert.match(await m.locator('.cs-result').innerText(),/claim outruns/);
    await capture(m,'audit',width,reduced);
    m=await open(page,'verification',1);await trace(m);assert.equal(await m.locator('.cs-traveler').getAttribute('data-x'),'180.00');assert.equal(await m.locator('.cs-traveler').getAttribute('data-y'),'60.00');assert.match(await m.locator('.cs-result').innerText(),/record is not a remedy/);
    await m.getByRole('button',{name:'Respond and reassess',exact:true}).click();await trace(m);assert.equal(await m.locator('.cs-traveler').getAttribute('data-x'),'63.00');assert.equal(await m.locator('.cs-traveler').getAttribute('data-y'),'165.00');
    await capture(m,'nist',width,reduced);
    // Reset is available during motion, and source changes remount the local instrument.
    await m.locator('.cs-actions>button').first().click();await m.getByRole('button',{name:'Reset',exact:true}).click();await finish(m);assert.equal(await m.locator('.cs-stage').getAttribute('data-complete'),'false');
    assert.equal(await page.evaluate(()=>localStorage.length),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No page overflow');
    await page.close();console.log(`completed ${width} reduced=${reduced}`);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await writeFile(`${output}/browser-report.json`,JSON.stringify({base,checks,keyboardChecks,errors,blocked,paidCalls:0},null,2));
  console.log(JSON.stringify({passed:checks.length,errors,blocked,paidCalls:0},null,2));
}catch(error){const stamp=Date.now(),page=browser.contexts().flatMap(context=>context.pages()).at(-1);const geometry=page?await page.locator('.cs-mechanism').evaluate(el=>({mechanism:el.className,action:el.querySelector('.cs-actions')!.getBoundingClientRect().toJSON(),result:el.querySelector('.cs-result')!.getBoundingClientRect().toJSON(),scrollY,active:document.activeElement?.outerHTML})).catch(()=>null):null;if(page)await page.screenshot({path:`${output}/failure-${stamp}.png`});await writeFile(`${output}/failure-${stamp}.json`,JSON.stringify({error:String(error),geometry,checks,keyboardChecks,errors,blocked},null,2));throw error;}finally{await browser.close();}
