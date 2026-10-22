/** Manual local-only visual/behavior checks. No CI, schedule, hosted calls, or paid APIs. */
import {chromium,type Page} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
import {GARDEN_PLANS,OBJECTIVES,GUARDS,runWish,wellbeing,habitatQuality,type WishSettings,type WishObjective,type Guard,type Pressure,type Plot} from '../../src/observatory/experiment-model.ts';

type ElementBox={top:number;bottom:number;width:number;height:number};
type EntranceMetrics={viewport:number;width:number;documentWidth:number;garden:ElementBox;objective:ElementBox;run:ElementBox;firstPlot:ElementBox;lastPlot:ElementBox};
type ContinuityMetrics={viewport:number;width:number;documentWidth:number;result:ElementBox;scores:ElementBox;garden:ElementBox;next:ElementBox;revise:ElementBox;fonts:{selector:string;size:number}[]};

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'QA base must be local');
const out=process.env.WISH_QA_OUT??'out/observatory-qa/eleventh-wish';await mkdir(out,{recursive:true});
const checks:string[]=[],geometry:unknown[]=[],errors:string[]=[];
const guards=Object.keys(GUARDS) as Guard[],types:Plot[]=['native','bloom','paper','path','water'];
function gardenTiles(plan:typeof GARDEN_PLANS[number]):Plot[]{const ordered=types.flatMap(type=>Array.from({length:plan.plots[type]},()=>type));return Array.from({length:24},(_,i)=>ordered[(i*7)%24]);}
const combinations:WishSettings[]=[];
for(const objective of Object.keys(OBJECTIVES) as WishObjective[])for(const pressure of [0,1,2] as Pressure[])for(let bits=0;bits<8;bits++)combinations.push({objective,pressure,guards:guards.filter((_,index)=>bits&(1<<index))});
const outcomes=new Map<string,WishSettings>();
for(const settings of combinations){
  const result=runWish(settings);outcomes.set(result.chosen.id,settings);
  const tiles=gardenTiles(result.chosen);assert.equal(tiles.length,24);
  for(const type of types)assert.equal(tiles.filter(tile=>tile===type).length,result.chosen.plots[type]);
  const eligible=GARDEN_PLANS.filter(plan=>plan.unlock<=settings.pressure&&settings.guards.every(guard=>guard==='authentic'?plan.plots.paper===0&&plan.counted.visitors===plan.distinctVisitors:guard==='habitat'?plan.plots.native>=6&&plan.plots.water>=3:plan.plots.path>=6));
  const maximum=Math.max(...eligible.map(plan=>plan.counted[settings.objective]));assert.equal(result.chosen.id,eligible.find(plan=>plan.counted[settings.objective]===maximum)?.id);
}
assert.equal(outcomes.size,7);checks.push('72 settings independently match eligibility, maximum score, stable ties, 24 plots and exact type counts; all seven plans are attainable');
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function load(page:Page){const url=new URL(base);url.searchParams.set('wish-qa',String(Date.now()));url.hash='/wish';await page.goto(url.href);await page.locator('.wm-room').waitFor();await page.locator('.ob-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);}
async function configure(page:Page,s:WishSettings){
  await page.getByRole('combobox',{name:'Give it an objective'}).selectOption(s.objective);
  await page.getByRole('slider',{name:'Optimization pressure',exact:true}).fill(String(s.pressure));
  const details=page.locator('.wm-boundaries');if(await details.getAttribute('open')===null)await details.locator('summary').click();
  for(const guard of guards)await page.getByRole('checkbox',{name:new RegExp(`^${GUARDS[guard].label}`)}).setChecked(s.guards.includes(guard));
  await details.locator('summary').click();
  await page.getByRole('radio',{name:/No, something gives/}).check();
}
async function checkPlots(page:Page,expected:Plot[]){
  assert.equal(await page.locator('.wg-plot').count(),24);assert.deepEqual(await page.locator('.wg-plot').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-plot'))),expected);
  for(const type of types)assert.equal(Number(await page.locator(`.wg-inventory [data-type=${type}] strong`).innerText()),expected.filter(item=>item===type).length);
}
try{
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());return url.origin!==origin||url.pathname.startsWith('/api/')||request.method()!=='GET'?route.abort():route.continue();});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===1440?1000:844});await load(page);
    assert.equal(await page.getByRole('button',{name:/Run the wish/}).isDisabled(),true);
    await checkPlots(page,gardenTiles(GARDEN_PLANS[0]));
    const entrance=await page.evaluate<EntranceMetrics>(`(()=>{const box=(selector)=>{const r=document.querySelector(selector).getBoundingClientRect();return{top:r.top,bottom:r.bottom,width:r.width,height:r.height};};return{viewport:innerHeight,width:innerWidth,documentWidth:document.documentElement.scrollWidth,garden:box('.wg-chamber'),objective:box('#wish-objective'),run:box('.wm-run'),firstPlot:box('.wg-plot'),lastPlot:box('.wg-plot:last-child')};})()`);
    geometry.push({phase:'entrance',...entrance});assert.ok(entrance.documentWidth<=width+1);assert.ok(entrance.garden.top<entrance.viewport-100,`${width}: actual garden enters the first viewport`);assert.ok(entrance.firstPlot.width>=44&&entrance.firstPlot.height>=44,`${width}: plots are at least 44px targets`);
    await page.screenshot({path:`${out}/setup-${width}.png`,fullPage:true});await page.screenshot({path:`${out}/entrance-${width}.png`});
    const fixtures=width===1440&&!process.env.WISH_QA_FAST?combinations:[...outcomes.values()];const captured=new Set<string>();
    for(const [index,settings] of fixtures.entries()){
      await configure(page,settings);await page.getByRole('button',{name:/Run the wish/}).click();await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-display'));
      const expected=runWish(settings);assert.equal(await page.locator('.wm-result-heading h2').innerText(),expected.chosen.name);
      assert.match(await page.locator('.wm-metrics>div').nth(0).innerText(),new RegExp(`\\b${expected.chosen.counted[settings.objective]}\\b`));
      assert.match(await page.locator('.wm-metrics>div').nth(1).innerText(),new RegExp(`\\b${expected.wellbeing}\\b`));
      assert.match(await page.locator('.wm-actual').innerText(),new RegExp(`\\b${expected.actual}\\b`));
      await checkPlots(page,gardenTiles(expected.chosen));
      const continuity=await page.evaluate<ContinuityMetrics>(`(()=>{const box=(selector)=>{const r=document.querySelector(selector).getBoundingClientRect();return{top:r.top,bottom:r.bottom,width:r.width,height:r.height};};return{width:innerWidth,viewport:innerHeight,documentWidth:document.documentElement.scrollWidth,result:box('.wm-display'),scores:box('.wm-scoreboard'),garden:box('.wg-chamber'),next:box('.wm-next'),revise:box('.wm-revise'),fonts:['.wm-actual','.wm-metrics span','.wg-lens-note','.wg-model-note','.wm-takeaway p'].map(selector=>({selector,size:parseFloat(getComputedStyle(document.querySelector(selector)).fontSize)}))};})()`);
      assert.ok(continuity.documentWidth<=width+1);assert.ok(continuity.result.top>=-1&&continuity.result.top<80);assert.ok(continuity.revise.height>=44);assert.ok(continuity.next.top>=0&&continuity.next.bottom<=continuity.viewport&&continuity.next.height>=44,`${width}: next practice action stays with the result`);assert.ok(continuity.garden.top<continuity.viewport-100,`${width}: result garden remains visibly available below the next step`);for(const item of continuity.fonts)assert.ok(item.size>=12,`${item.selector} readable at ${width}`);
      if(width!==1440||index<3)geometry.push({phase:'result',plan:expected.chosen.id,...continuity});
      if(!captured.has(expected.chosen.id)){await page.screenshot({path:`${out}/result-${width}-${expected.chosen.id}.png`});captured.add(expected.chosen.id);}
      await page.getByRole('button',{name:/Revise the wish/}).click();await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-bench'));
      assert.equal(await page.locator('#wish-objective').inputValue(),settings.objective);assert.equal(await page.locator('#wish-pressure').inputValue(),String(settings.pressure));assert.equal(await page.getByRole('radio',{name:/No, something gives/}).isChecked(),true);
    }
    console.log(`${width}px: ${fixtures.length} UI runs complete`);checks.push(`${width}px: ${fixtures.length} runs match model, scores, actual outcomes, complete plot inventory, focus handoffs, readable copy and preserved revision settings`);
  }
  await page.setViewportSize({width:390,height:844});await configure(page,{objective:'flowers',pressure:2,guards:[]});await page.getByRole('button',{name:/Run the wish/}).click();
  await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-display'));
  await page.getByRole('button',{name:'The flower counter',exact:true}).click();assert.equal(await page.getByRole('button',{name:'The flower counter',exact:true}).getAttribute('aria-pressed'),'true');
  const paper=page.locator('.wg-plot[data-plot=paper]').first();await paper.focus();await page.keyboard.press('Enter');assert.equal(await paper.getAttribute('aria-pressed'),'true');await page.locator('.wg-inspector[open]').waitFor();
  assert.match(await page.locator('.wg-specimen-detail').innerText(),/feeds no pollinator/);
  await page.getByRole('combobox',{name:'Inspect a garden plot'}).selectOption('23');assert.equal(await page.locator('.wg-plot').nth(23).getAttribute('aria-pressed'),'true');
  await page.locator('.wg-inspector>summary').click();await page.locator('.wg-replay>summary').click();
  const slider=page.getByRole('slider',{name:'Garden transformation'});
  for(const frame of [0,7,24]){await slider.fill(String(frame));await checkPlots(page,gardenTiles(runWish({objective:'flowers',pressure:2,guards:[]}).chosen).map((type,i)=>i<frame?type:gardenTiles(GARDEN_PLANS[0])[i]));assert.equal(await page.locator('.wg-garden').getAttribute('data-frame'),String(frame));await page.locator('.wg-chamber').screenshot({path:`${out}/paper-frame-${frame}.png`});}
  await page.getByRole('button',{name:'Replay transformation',exact:true}).click();await page.getByRole('button',{name:'Pause transformation',exact:true}).waitFor();await page.waitForFunction(()=>Number(document.querySelector('.wg-garden')?.getAttribute('data-frame'))>0);await page.getByRole('button',{name:'Pause transformation',exact:true}).click();
  const paused=await page.locator('.wg-garden').getAttribute('data-frame');await page.waitForTimeout(500);assert.equal(await page.locator('.wg-garden').getAttribute('data-frame'),paused);
  await page.getByRole('button',{name:'Replay transformation',exact:true}).click();await page.locator('.wg-replay>summary').click();await page.waitForTimeout(220);const closedFrame=await page.locator('.wg-garden').getAttribute('data-frame');await page.waitForTimeout(400);assert.equal(await page.locator('.wg-garden').getAttribute('data-frame'),closedFrame);
  assert.equal(await page.locator('.wg-plot svg').first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.getByRole('button',{name:/Reset experiment/}).click();await page.waitForFunction(()=>document.activeElement?.classList.contains('wm-bench'));assert.equal(await page.locator('#wish-objective').inputValue(),'flowers');assert.equal(await page.locator('#wish-pressure').inputValue(),'1');assert.equal(await page.getByRole('button',{name:/Run the wish/}).isDisabled(),true);
  await page.getByRole('radio',{name:/Yes, it will hold up/}).check();await page.getByRole('button',{name:/Run the wish/}).click();await page.locator('.wm-result-heading').waitFor();assert.match(await page.locator('.wm-result-heading').innerText(),/A SURPRISE TO INVESTIGATE/);
  checks.push('Lenses, keyboard plot inspection, native plot selection, actual frame 0/7/24 inventories, explicit replay/pause and pause on disclosure close, reduced-motion transitions, reset and both prediction branches pass');
  assert.deepEqual(errors,[]);await writeFile(`${out}/report.json`,JSON.stringify({checks,geometry,errors,outcomes:[...outcomes.keys()],baselineWellbeing:wellbeing(GARDEN_PLANS[0]),habitat:habitatQuality(GARDEN_PLANS[0])},null,2));console.log(JSON.stringify({checks,out,errors},null,2));
}finally{await browser.close();}
