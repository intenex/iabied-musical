/** Manual local browser QA. No CI, hosted jobs, paid calls, or external requests. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const out=process.env.WISH_RESULT_QA_OUT??'out/observatory-qa/thirtyninth-entry-audit';
await mkdir(out,{recursive:true});
const results:unknown[]=[],errors:string[]=[];
type Box={top:number;bottom:number;width:number;height:number};
type Geometry={viewport:number;width:number;documentWidth:number;result:Box;scores:Box;garden:Box;wholeGarden:Box;tray:Box;firstPlot:Box;transfer:Box;transition:string};
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
try{
  for(const reducedMotion of ['no-preference','reduce'] as const)for(const [width,height] of [[320,568],[390,664],[1440,900]]){
    const context=await browser.newContext({viewport:{width,height},reducedMotion});
    await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());return request.method()==='GET'&&url.origin===origin&&!url.pathname.startsWith('/api/')?route.continue():route.abort();});
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    const url=new URL(base);url.hash='/journey';
    await page.goto(url.href);
    await page.getByRole('link',{name:'Try the garden'}).first().click();
    await page.getByRole('button',{name:/Run the wish/}).waitFor();
    const gardenUrl=page.url();
    const startingPlots=await page.locator('.wg-plot').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-plot')));
    await page.getByRole('radio',{name:/No, something gives/}).focus();await page.keyboard.press('Space');
    await page.getByRole('button',{name:/Run the wish/}).focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-display'));
    await page.evaluate(()=>document.fonts.ready);
    const geometry=await page.evaluate<Geometry>(`(()=>{
      const box=(selector)=>{const r=document.querySelector(selector).getBoundingClientRect();return{top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      return{viewport:innerHeight,width:innerWidth,documentWidth:document.documentElement.scrollWidth,result:box('.wm-display'),scores:box('.wm-scoreboard'),garden:box('.wg-chamber'),wholeGarden:box('.wg-garden'),tray:box('.wg-tray'),firstPlot:box('.wg-plot'),transfer:box('.wm-next'),transition:getComputedStyle(document.querySelector('.wg-plot svg')).transitionDuration};
    })()`);
    assert.ok(geometry.documentWidth<=width+1,'no horizontal overflow');
    assert.ok(geometry.result.top>=0&&geometry.result.top<40,'run focuses the result at its start');
    assert.ok(geometry.scores.bottom<=geometry.garden.top,'before/after summary immediately precedes the actual garden');
    assert.ok(geometry.garden.top<height-150,`${width}: changed garden enters the short result viewport`);
    assert.ok(geometry.transfer.top>=geometry.wholeGarden.bottom,'transfer follows the entire visual consequence');
    assert.ok(geometry.firstPlot.width>=44&&geometry.firstPlot.height>=44,'plot targets retain their readable size');
    const chosenPlots=await page.locator('.wg-plot').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-plot')));
    assert.equal(chosenPlots.length,24);assert.notDeepEqual(chosenPlots,startingPlots,'the result contains the changed plan');
    assert.match(await page.locator('.wm-metrics>div').nth(0).innerText(),/40.*64/s);
    assert.match(await page.locator('.wm-metrics>div').nth(1).innerText(),/88.*58/s);
    if(reducedMotion==='reduce')assert.ok(geometry.transition.split(',').every(value=>parseFloat(value)===0),'reduced motion removes decorative transitions');
    if(reducedMotion==='no-preference'||width===320)await page.screenshot({path:`${out}/repaired-result-${width}-${reducedMotion}.png`});
    await page.getByRole('button',{name:'The flower counter',exact:true}).focus();await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('button',{name:'The flower counter',exact:true}).getAttribute('aria-pressed'),'true');
    const plot=page.locator('.wg-plot[data-plot=paper]').first();await plot.focus();await page.keyboard.press('Enter');
    await page.locator('.wg-inspector[open]').waitFor();assert.equal(await plot.getAttribute('aria-pressed'),'true');
    await page.getByRole('button',{name:'Try the delivery test'}).focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-delivery'));
    assert.equal(page.url(),gardenUrl,'delivery keeps the journey URL/context');
    await page.getByRole('button',{name:'Back to your garden'}).first().click();
    await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-next'));
    assert.deepEqual(await page.locator('.wg-plot').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-plot'))),chosenPlots);
    await page.getByRole('button',{name:/Revise the wish/}).focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-bench'));
    assert.equal(await page.getByRole('combobox',{name:'Give it an objective'}).inputValue(),'flowers');
    assert.equal(await page.getByRole('slider',{name:'Optimization pressure'}).inputValue(),'1');
    assert.ok(await page.getByRole('radio',{name:/No, something gives/}).isChecked(),'revision retains the prediction');
    results.push({reducedMotion,...geometry,nativeKeyboard:'run, lens, plot, delivery and revision passed',journeyContext:'preserved'});
    console.log(`${width}×${height}, ${reducedMotion}: result, visible changed garden, transfer order and keyboard flow passed`);
    await context.close();
  }
  assert.deepEqual(errors,[]);
  await writeFile(`${out}/result-verification.json`,JSON.stringify({base,results,errors},null,2));
}finally{await browser.close();}
