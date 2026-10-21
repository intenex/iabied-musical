/** Manual local Treaty QA. No jobs, APIs, external requests, or real user storage.
 * PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/treaty-table-browser-test.ts
 */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {DEFAULT_TREATY,playTreaty,treatyTotals,type TreatyRound,type TreatySettings,type TreatyPolicy,type TreatyChoice} from '../../src/observatory/frontier-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
const out='out/observatory-qa/tenth-treaty';
await mkdir(out,{recursive:true});
const result:any={viewports:[],blocked:[],errors:[]};
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function paint(page:Page){await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));}
async function rect(page:Page,selector:string){return page.locator(selector).evaluate(e=>e.getBoundingClientRect().toJSON());}
async function visible(page:Page,selector:string){const r=await rect(page,selector);assert(r.top>=-1&&r.bottom<=page.viewportSize()!.height+1,`${selector} outside viewport: ${JSON.stringify(r)}`);return r;}
async function inspectionPanes(page:Page,chance:number){
  for(const scene of ['.tt-drawing-wide','.tt-drawing-small']){
    const widths=await page.locator(`${scene} .tt-inspection-fill`).evaluateAll(es=>es.map(e=>Number(e.getAttribute('width'))));
    assert.equal(widths.length,4);
    assert(widths.every(value=>value>=0&&value<=12));
    assert(Math.abs(widths.reduce((sum,value)=>sum+value,0)/48-chance)<1e-10,`${scene}: pane area must encode ${chance*100}% exactly`);
    assert(widths.every((value,index)=>index===0||value<=widths[index-1]),'Inspection panes fill from left to right');
  }
}
async function earned(page:Page,round:TreatyRound){
  const actual=await page.locator('.tt-earned strong').allTextContents();
  assert.deepEqual(actual.map(s=>Number(s.replace('credits',''))),round.scores);
  const receipt=await page.locator('.tt-receipt').innerText();
  assert(receipt.includes(`ROUND ${round.round} RESOLVED`));
  assert(receipt.includes(`${round.settings.detection*100}% detection`));
  assert(receipt.includes(`${round.settings.penalty} penalty`));
  assert(receipt.includes(`${round.settings.temptation} racing alone`));
  assert((await page.locator('.tt-optical-table').getAttribute('aria-label'))?.includes(`Detection used: ${round.settings.detection*100} percent`));
  await inspectionPanes(page,round.settings.detection);
}
try{
  for(const width of [1440,390,320]){
    const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',deviceScaleFactor:1});
    try{
      await context.route('**/*',route=>{const r=route.request();const url=new URL(r.url());if(url.origin!==origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(r.method())){result.blocked.push({url:r.url(),method:r.method()});return route.abort();}return route.continue();});
      const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
      await page.goto(`${base}#/treaty`);await page.locator('.tt-instrument').waitFor();await page.evaluate(()=>document.fonts.ready);await paint(page);
      const before=await page.evaluate(()=>JSON.stringify({...localStorage}));
      const first=await rect(page,'.tt-choice-row');
      const initial={firstChoiceDocumentY:first.top,scrollWidth:await page.evaluate(()=>document.documentElement.scrollWidth),viewport:width};
      assert.equal(initial.scrollWidth,width);
      if(width<760)await visible(page,'.tt-choice-row');
      await page.screenshot({path:`${out}/initial-${width}.png`});
      await page.screenshot({path:`${out}/initial-full-${width}.png`,fullPage:true});
      await page.locator('.tt-cooperate').focus();await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Edit the terms ↗');
      await page.keyboard.press('Enter');assert(await page.locator('.tt-terms').evaluate(e=>(e as HTMLDetailsElement).open));
      const detection=page.getByRole('slider',{name:/Chance a breach is detected/});
      await detection.focus();await detection.press('Home');await paint(page);
      assert.match(await page.locator('.fr-live-lens').innerText(),/0 × 6 = 0/);
      assert.match(await page.locator('.fr-live-lens').innerText(),/\+6 credits/);
      await inspectionPanes(page,0);
      for(const steps of [1,2,3]){
        await detection.press('Home');
        for(let step=0;step<steps;step++)await detection.press('ArrowRight');
        await paint(page);await inspectionPanes(page,steps/4);
      }
      await detection.press('End');await paint(page);
      await inspectionPanes(page,1);
      assert.match(await page.locator('.fr-live-lens').innerText(),/1 × 6 = 6/);
      const lens={lens:await visible(page,'.fr-live-lens'),control:await visible(page,'input[id$="-detection"]')};
      await page.screenshot({path:`${out}/live-lens-${width}.png`});
      assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),before,'Browsing/editing must not award completion or XP');
      await page.getByRole('button',{name:'A handshake',exact:true}).click();
      await page.locator('.tt-return').click();await page.locator('.tt-terms > summary').evaluate(e=>(e.parentElement as HTMLDetailsElement).open=false);
      let history:TreatyRound[]=[];
      const settings={...DEFAULT_TREATY};let policy:TreatyPolicy='reciprocal';
      history.push(playTreaty(history,'race',settings,policy));
      await page.locator('.tt-race').focus();await page.keyboard.press('Space');await paint(page);
      await earned(page,history[0]);assert.deepEqual(history[0].scores,[7,-4.5]);
      assert.equal(await page.locator('.tt-next strong').innerText(),'Race ↗');
      assert(await page.locator('.tt-receipt').evaluate(e=>e===document.activeElement));
      const after={scene:await visible(page,'.tt-optical-table'),receipt:await visible(page,'.tt-receipt'),next:await visible(page,'.tt-next'),choices:await visible(page,'.tt-choice-row')};
      await page.screenshot({path:`${out}/race-resolved-${width}.png`});
      assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),before,'A partial season must not mark room complete');
      await page.locator('.tt-current-terms > a').click();
      await page.getByRole('button',{name:'Verified pact',exact:true}).click();
      await page.getByLabel('Your neighbor’s decision rule',{exact:true}).selectOption('committed');
      const newSettings:TreatySettings={temptation:9,detection:1,penalty:8};policy='committed';
      await earned(page,history[0]);assert.match(await page.locator('.tt-receipt').innerText(),/New terms apply to future rounds/);
      assert.equal(await page.locator('.tt-next strong').innerText(),'Cooperate ↔');
      await page.locator('.tt-return').click();
      history.push(playTreaty(history,'race',newSettings,policy));await page.locator('.tt-race').click();await paint(page);
      await earned(page,history[1]);assert.deepEqual(history[1].scores,[-1,-6]);
      assert.deepEqual((await page.locator('.tt-totals strong').allTextContents()).map(Number),treatyTotals(history));
      for(const choice of ['cooperate','race','cooperate','cooperate'] as TreatyChoice[]){
        history.push(playTreaty(history,choice,newSettings,policy));
        await page.locator(choice==='race'?'.tt-race':'.tt-cooperate').click();await paint(page);
        await earned(page,history.at(-1)!);
        const completed=await page.evaluate(()=>JSON.parse(localStorage.getItem('iabied.observatory.notebook.v1')??'{"completed":[]}').completed);
        assert.equal(completed.includes('treaty'),history.length===6,'Completion must occur exactly on the sixth round');
      }
      assert.equal(await page.locator('.tt-rounds .is-played').count(),6);assert(await page.locator('.tt-race').isDisabled());assert(await page.locator('.tt-cooperate').isDisabled());
      assert.deepEqual((await page.locator('.tt-totals strong').allTextContents()).map(Number),treatyTotals(history));
      await page.locator('.tt-history > summary').click();assert.equal(await page.locator('.tt-ledger li').count(),6);
      const ledger=await page.locator('.tt-ledger').innerText();assert(ledger.includes('25% detection'));assert(ledger.includes('100% detection'));assert(ledger.includes('Reciprocal neighbor'));assert(ledger.includes('Committed cooperator'));
      await page.screenshot({path:`${out}/history-${width}.png`,fullPage:true});
      await page.locator('.tt-reset-finished').click();await paint(page);
      assert.equal(await page.locator('.tt-rounds .is-played').count(),0);assert(await page.locator('.tt-cooperate').evaluate(e=>e===document.activeElement));assert.equal(await page.getByLabel('Your neighbor’s decision rule',{exact:true}).inputValue(),'committed');assert.equal(await detection.inputValue(),'1');
      assert.equal(await page.locator('.tt-next strong').innerText(),'Cooperate ↔');assert.deepEqual((await page.locator('.tt-totals strong').allTextContents()).map(Number),[0,0]);
      await page.locator('.tt-current-terms > a').click();await page.getByRole('button',{name:'High temptation',exact:true}).click();await page.getByLabel('Your neighbor’s decision rule',{exact:true}).selectOption('incentives');
      assert.equal(await page.locator('.tt-next strong').innerText(),'Race ↗');assert.match(await page.locator('.tt-optical-table figcaption').innerText(),/Next: race/);
      await page.locator('.tt-return').click();await page.locator('.tt-race').click();await paint(page);await earned(page,playTreaty([],'race',{temptation:12,detection:0,penalty:0},'incentives'));
      const targets=await page.locator('.tt-room :is(.tt-instrument,.tt-depth) :is(button,a,summary,input,select)').evaluateAll(es=>es.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<44}).map(e=>({text:e.textContent?.trim(),height:e.getBoundingClientRect().height})));assert.deepEqual(targets,[],'All visible Treaty controls must reach 44px');
      const motion=await page.locator('.tt-instrument').evaluate(e=>({reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,animations:e.getAnimations({subtree:true}).length,transition:getComputedStyle(e.querySelector('button')!).transitionDuration}));assert(motion.reduced);assert.equal(motion.animations,0);assert.equal(motion.transition,'0s');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      result.viewports.push({width,initial,lens,after,modelChecks:'default breach; settings/policy snapshots; cap; completion at six; reset retains terms; incentive initial race',motion,targets});
    }finally{await context.close();}
  }
  assert.deepEqual(result.errors,[]);
  await writeFile(`${out}/results.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify({passed:true,viewports:result.viewports,blocked:result.blocked,errors:result.errors}));
}finally{await browser.close();}
