/** Manual, local-only result → transfer → receipt checks. No hosted job or paid request. */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {GARDEN_PLANS,runWish,wellbeing} from '../../src/observatory/experiment-model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'This check must stay local');
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtieth-garden-build';
await mkdir(out,{recursive:true});
const learningKey='iabied.observatory.learning.v1',questionId='experiment-wish-proxy';
const expected=runWish({objective:'flowers',pressure:2,guards:[]});
const checks:string[]=[],geometry:unknown[]=[],errors:string[]=[],unexpected:string[]=[];
const sourceHashes=Object.fromEntries(await Promise.all(['src/observatory/WishMachine.tsx','src/observatory/wish-machine.css'].map(async file=>[file,createHash('sha256').update(await readFile(file)).digest('hex')])));
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function readLog(page:Page){return page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'null'),learningKey);}
async function fits(page:Page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1),'No horizontal page overflow');}
async function focused(page:Page,selector:string){await page.waitForFunction(selector=>document.activeElement?.matches(selector),selector);}
async function load(page:Page,hash:string){await page.goto(`${base}${hash}`);await page.locator('.wm-room').waitFor();await page.evaluate(()=>document.fonts.ready);}
try{
 for(const [width,height] of [[1440,1000],[390,844],[320,720]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());
   if(url.pathname==='/api/observatory'&&request.method()==='GET')return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});
   if(request.method()!=='GET'||url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')){unexpected.push(`${request.method()} ${url.pathname}`);return route.abort();}
   return route.continue();
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await load(page,'#/wish?journey=first-steps&stop=wish');
  assert.equal(await readLog(page),null);
  await page.getByRole('slider',{name:'Optimization pressure',exact:true}).fill('2');
  await page.getByRole('radio',{name:/Yes, it will hold up/}).check();
  await page.getByRole('button',{name:/Run the wish/}).press('Enter');await focused(page,'.wm-display');
  assert.equal(await readLog(page),null,'Running the garden awards no learning credit');
  assert.equal(await page.locator('.wm-result-heading h2').innerText(),expected.chosen.name);
  assert.match(await page.locator('.wm-actual').innerText(),/Living flowers: 0 toy units/);
  const next=page.getByRole('button',{name:'Try the delivery test',exact:false});
  assert.equal(await next.count(),1);
  const resultGeometry=await next.evaluate(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,viewport:innerHeight}));
  assert.ok(resultGeometry.top>=0&&resultGeometry.bottom<=height,`${width}: local next step is visible with the result: ${JSON.stringify(resultGeometry)}`);
  geometry.push({width,height,result:resultGeometry});await fits(page);
  await page.screenshot({path:`${out}/result-${width}.png`});
  await page.getByRole('button',{name:'The flower counter',exact:true}).click();
  const paper=page.locator('.wg-plot[data-plot=paper]').first();await paper.press('Enter');
  await page.locator('.wg-replay>summary').click();await page.getByRole('slider',{name:'Garden transformation'}).fill('7');
  const gardenBefore=await page.locator('.wg-garden').evaluate(el=>({frame:el.getAttribute('data-frame'),lens:el.className,selected:el.querySelector('.wg-plot[aria-pressed=true]')?.getAttribute('aria-label'),inspector:el.querySelector('details.wg-inspector')?.hasAttribute('open'),replay:el.querySelector('details.wg-replay')?.hasAttribute('open')}));
  await next.focus();await page.keyboard.press('Enter');await focused(page,'.wm-delivery');
  assert.equal(await page.locator(`[data-challenge-id="${questionId}"]`).count(),1);
  assert.ok(await page.locator('.wm-delivery').isVisible());assert.equal(await page.locator('.wm-workgrid').isVisible(),false);
  assert.match(await page.locator('.wm-delivery-bridge').innerText(),/180 camera-counted blooms/);
  assert.match(await page.locator('.wm-delivery-bridge').innerText(),/Living flowers: 0 toy units/);
  assert.match(await page.locator('.wm-delivery-bridge').innerText(),new RegExp(`Wider wellbeing: ${expected.wellbeing} / 100, from ${wellbeing(GARDEN_PLANS[0])}`));
  assert.equal(await readLog(page),null,'Opening the next step awards no learning credit');
  await fits(page);await page.screenshot({path:`${out}/delivery-${width}.png`});
  const checkpoint=page.locator(`[data-challenge-id="${questionId}"]`);
  await checkpoint.getByRole('radio',{name:'Confirm that the delivered counter rises.',exact:true}).check();
  await checkpoint.getByRole('button',{name:'Check my prediction'}).press('Enter');
  await checkpoint.getByText('A useful distinction to revisit.',{exact:true}).waitFor();
  const wrong=await readLog(page);assert.equal(wrong.records.length,1);assert.equal(wrong.records[0].firstCorrect,false);assert.equal(wrong.records[0].attempts,1);assert.equal(wrong.records[0].solvedAt,undefined);
  await checkpoint.getByRole('button',{name:'Try again from memory'}).press('Enter');
  await page.waitForFunction(()=>document.activeElement?.getAttribute('type')==='radio');
  await checkpoint.getByRole('radio',{name:'Independently check that recipients actually receive intact parcels.',exact:true}).check();
  await checkpoint.getByRole('radio',{name:'Confident',exact:true}).check();
  await checkpoint.getByRole('button',{name:'Check my prediction'}).press('Enter');
  await checkpoint.getByText('Your prediction holds.',{exact:true}).waitFor();
  const corrected=await readLog(page);assert.equal(corrected.records.length,1);assert.equal(corrected.records[0].id,questionId);assert.equal(corrected.records[0].firstCorrect,false);assert.equal(corrected.records[0].firstConfidence,'unsure');assert.equal(corrected.records[0].attempts,2);assert.ok(corrected.records[0].solvedAt!==undefined);assert.equal(corrected.records[0].retestedAt,undefined);
  await page.locator('.wm-delivery-return').getByRole('button',{name:'Back to your garden'}).press('Enter');await focused(page,'.wm-next');
  const gardenAfter=await page.locator('.wg-garden').evaluate(el=>({frame:el.getAttribute('data-frame'),lens:el.className,selected:el.querySelector('.wg-plot[aria-pressed=true]')?.getAttribute('aria-label'),inspector:el.querySelector('details.wg-inspector')?.hasAttribute('open'),replay:el.querySelector('details.wg-replay')?.hasAttribute('open')}));
  assert.deepEqual(gardenAfter,gardenBefore,'Return restores the same lens, plot, replay frame and open disclosures');
  assert.equal(await page.locator('.wm-result-heading h2').innerText(),expected.chosen.name);
  assert.equal(await page.locator('.wg-plot svg').first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.getByRole('button',{name:'Continue the delivery test',exact:false}).press('Enter');await focused(page,'.wm-delivery');
  await checkpoint.getByText('Your prediction holds.',{exact:true}).waitFor();assert.deepEqual(await readLog(page),corrected,'Returning to the same question adds no attempt');
  await checkpoint.getByRole('link',{name:'View my learning map'}).click();
  await page.locator('.pc-reopen-question').waitFor();await page.reload();await page.locator('.pc-reopen-question').waitFor();
  assert.match(await page.locator('.pc-saved-practice').innerText(),/First prediction: not correct · not sure yet/);
  assert.match(await page.locator('.pc-saved-practice').innerText(),/Correct at least once · 2 attempts/);
  if(width===390)await page.locator('.pc-practice-thread').screenshot({path:`${out}/receipt-390.png`});
  await page.locator('.pc-reopen-question').press('Enter');await focused(page,`[data-challenge-id="${questionId}"]`);
  assert.equal(await checkpoint.count(),1);assert.ok(await checkpoint.isVisible());assert.deepEqual(await readLog(page),corrected,'Receipt reopening preserves first miss and correction');await fits(page);
  checks.push(`${width}×${height}, reduced motion: result next step in viewport; keyboard opens local transfer; real first miss/correct retry; garden lens/plot/frame continuity; named receipt reload and exact-question reopen`);
  await context.close();
 }
 const cold=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});const page=await cold.newPage();page.on('pageerror',e=>errors.push(e.message));
 await cold.route('**/api/observatory',route=>route.fulfill({contentType:'application/json',body:'{"enabled":false}'}));
 await load(page,`#/wish?question=${questionId}`);await focused(page,`[data-challenge-id="${questionId}"]`);
 assert.ok(await page.locator('.ob-checkpoint').isVisible());assert.equal(await page.locator('.wm-scoreboard').count(),0);assert.equal(await readLog(page),null);
 await page.locator('.wm-delivery-return').getByRole('button',{name:'Explore the garden'}).press('Enter');await focused(page,'.wm-bench');
 await page.evaluate(()=>{location.hash='#/wish';});await page.evaluate(id=>{location.hash=`#/wish?question=${id}`;},questionId);await focused(page,`[data-challenge-id="${questionId}"]`);
 assert.ok(await page.locator('.ob-checkpoint').isVisible());assert.equal(await readLog(page),null);await fits(page);
 await page.screenshot({path:`${out}/cold-question-390.png`});
 checks.push('Cold and same-room exact-question URLs reveal/focus the single canonical exercise without inventing a result or recording practice');
 await cold.close();assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 await writeFile(`${out}/results.json`,JSON.stringify({base,sourceHashes,checks,geometry,errors,unexpected,scope:'Local synthetic browser evidence only. No hosted/paid calls, deployment, physical-device, screen-reader or novice-learning acceptance.'},null,2));
 console.log(JSON.stringify({checks,geometry,errors,unexpected},null,2));
}finally{await browser.close();}
