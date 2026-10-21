/** Local UI verification. AI transport is stubbed; this never calls a paid provider. */
import { chromium, type Page } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { NO_APP_COPY } from '../../render/browser.ts';
import { ARGUMENT_CLAIMS, OBJECTIONS } from '../../src/observatory/content.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5186/explore/';
const output = new URL('../../out/observatory-qa/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',acceptDownloads:true});
const page = await context.newPage();
const errors:string[]=[];
const requests:{method:string;body:string|null}[]=[];
const checked:string[]=[];
let transport:'disabled'|'enabled'|'error'='disabled';
page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/observatory',async route=>{
  const request=route.request();
  requests.push({method:request.method(),body:request.postData()});
  if(request.method()==='GET')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({enabled:transport!=='disabled',requiresAccessCode:true})});
  if(transport==='error')return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'UI TEST STUB: provider temporarily unavailable.'})});
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:'UI TEST STUB: This is a transport fixture, not a real AI answer.',provider:'fixture-provider',model:'fixture-model',fallbackUsed:true,sources:[{id:'fixture',title:'Fixture source context',claimId:ARGUMENT_CLAIMS[0].id,locator:'UI verification only'}]})});
});
async function room(section:string){await page.goto(`${base}#/${section}`);await page.locator('main').waitFor();await page.locator('.ob-loading').waitFor({state:'hidden'});}
async function shown(text:string|RegExp){await page.getByText(text,{exact:typeof text==='string'}).first().waitFor({state:'visible'});}
async function capture(filename:string){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${output}/${filename}`,fullPage:true});}
async function noOverflow(route:string,width:number){
  const dimensions=await page.evaluate(()=>({viewport:innerWidth,body:document.body.scrollWidth,document:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('main *')].filter(el=>{const rect=el.getBoundingClientRect();return rect.width>0&&(rect.left<-.5||rect.right>innerWidth+.5)}).slice(0,8).map(el=>({tag:el.tagName,class:el.className}))}));
  assert.ok(dimensions.document<=dimensions.viewport+1&&dimensions.body<=dimensions.viewport+1,`${route} at ${width}px overflows: ${JSON.stringify(dimensions)}`);
}
try{
  await room('wish');
  const runWish=page.getByRole('button',{name:'Run the wish'});
  assert.equal(await runWish.isDisabled(),true,'prediction is required');
  await page.getByRole('slider',{name:'Optimization pressure'}).press('End');
  await page.getByRole('radio',{name:/No, something gives/}).check();
  await runWish.click();
  await shown('A thousand paper petals');
  await capture('wish-desktop.png');
  await page.getByRole('checkbox',{name:/Check what is real/}).check();
  await runWish.click();await shown('The magnificent monoculture');
  await page.getByRole('checkbox',{name:/Protect living habitat/}).check();
  await runWish.click();await shown('The shared garden');
  await page.getByRole('button',{name:'Reset experiment'}).click();
  assert.equal(await runWish.isDisabled(),true);
  assert.equal(await page.getByRole('slider',{name:'Optimization pressure'}).inputValue(),'1');
  assert.equal(await page.getByRole('checkbox',{name:/Check what is real/}).isChecked(),false);
  await page.getByRole('radio',{name:/Ecological health/}).check();
  await page.getByRole('slider',{name:'Optimization pressure'}).press('Home');
  await page.getByRole('radio',{name:/No, something gives/}).check();
  await runWish.click();await shown('A living refuge');
  await page.getByRole('checkbox',{name:/Keep room for people/}).check();
  await runWish.click();await shown('The shared garden');
  await page.getByText('Inspect the rules',{exact:false}).click();
  await page.getByRole('table').waitFor({state:'visible'});
  checked.push('Wish prediction gating, pressure, authentic/habitat/access guards, different results, reset, inspectable menu');

  await page.getByRole('button',{name:/The decision room/}).click();
  await page.waitForURL('**/#/deployment');
  const trace=page.getByRole('button',{name:'Trace this decision'});
  await trace.click();await shown('Recovery within the pilot');
  await page.getByRole('checkbox',{name:/Start with one greenhouse/}).uncheck();
  await trace.click();await shown('A wider, harder recovery');
  await page.getByRole('checkbox',{name:/Require independent action approval/}).check();
  await trace.click();await shown('A boundary does its job');
  await page.getByRole('checkbox',{name:/Challenge the test conditions/}).check();
  await trace.click();await shown('A useful pause');
  await page.getByLabel('Which world are we testing?').selectOption('clean');
  await trace.click();await shown('A successful run');
  await page.getByRole('radio',{name:/Research-capable/}).check();
  await page.getByLabel('Which world are we testing?').selectOption('hidden');
  await trace.click();await shown('A boundary does its job');
  await capture('deployment-desktop.png');
  await page.getByRole('button',{name:'Reset experiment'}).click();
  assert.equal(await page.getByRole('checkbox',{name:/Start with one greenhouse/}).isChecked(),true);
  assert.equal(await page.getByRole('checkbox',{name:/Require independent action approval/}).isChecked(),false);
  checked.push('Decision-room route tabs, evaluation/containment/staging/restore branches, capability and clean/hidden scenarios, reset');

  await room(`map/${ARGUMENT_CLAIMS[1].id}`);
  await page.locator('#ob-atlas-claim-title').filter({hasText:ARGUMENT_CLAIMS[1].title}).waitFor();
  await page.getByRole('button',{name:'Still uncertain',exact:true}).focus();
  await page.keyboard.press('Space');
  assert.equal(await page.getByRole('button',{name:'Still uncertain',exact:true}).getAttribute('aria-pressed'),'true');
  await page.reload();await page.getByRole('button',{name:'Still uncertain',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Still uncertain',exact:true}).getAttribute('aria-pressed'),'true');
  await room('notebook');
  await shown(ARGUMENT_CLAIMS[1].title);
  const reflection='UI verification private note: retain locally, never send this to the guide.';
  await page.getByLabel('Leave yourself a thought').fill(reflection);
  await page.evaluate(()=>localStorage.setItem('unrelated-app-sentinel','keep'));
  await page.reload();await page.getByLabel('Leave yourself a thought').waitFor();
  assert.equal(await page.getByLabel('Leave yourself a thought').inputValue(),reflection);
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export my notes'}).click();
  const download=await downloaded;
  const file=await download.path();assert.ok(file);
  const exported=await readFile(file,'utf8');assert.ok(exported.includes(reflection));assert.ok(exported.includes(ARGUMENT_CLAIMS[1].title));
  checked.push('Keyboard judgment selection, deep-linked claim, browser reload persistence, private reflection, real text export download');

  await room('objections');
  assert.equal(await page.locator('.ob-objection-card').count(),OBJECTIONS.length);
  await page.getByRole('button',{name:'governance',exact:true}).click();
  assert.equal(await page.locator('.ob-objection-card').count(),OBJECTIONS.filter(item=>item.category==='governance').length);
  await page.getByRole('searchbox').fill('zzzz-no-such-objection');await shown('No questions match yet.');
  await page.getByRole('button',{name:'Show every question'}).click();
  assert.equal(await page.locator('.ob-objection-card').count(),OBJECTIONS.length);
  await room(`objections/${OBJECTIONS[0].id}`);
  assert.equal(await page.locator(`#ob-objection-${OBJECTIONS[0].id} button.ob-objection-toggle`).getAttribute('aria-expanded'),'true');
  await page.locator(`#ob-objection-${OBJECTIONS[0].id} .ob-atlas-dependency`).first().click();
  assert.ok(page.url().includes('#/map/'));
  checked.push('Objection category filter, no-result search/recovery, expanded deep link, navigation to relevant claim');

  await room('guide');await shown('The live guide is not enabled here yet.');
  await page.getByLabel('Your question or objection').fill('An unconnected guide must not pretend to answer.');
  assert.equal(await page.getByRole('button',{name:'Send to the guide'}).isDisabled(),true);
  assert.equal(requests.filter(request=>request.method==='POST').length,0);
  transport='enabled';await page.reload();await shown('Start with what you actually think.');
  await page.getByLabel('Your question or objection').fill('UI transport fixture question');
  await page.getByRole('button',{name:'Send to the guide'}).click();
  await shown('Enter the host’s access code to start a conversation.');
  assert.equal(requests.filter(request=>request.method==='POST').length,0);
  await page.getByLabel('Host’s access code').fill('ui-test-fixture-only');
  await page.getByRole('button',{name:'Send to the guide'}).click();
  await shown('UI TEST STUB: This is a transport fixture, not a real AI answer.');
  await shown(/Guide · fixture-provider · fallback provider/);
  const post=requests.find(request=>request.method==='POST');assert.ok(post?.body);assert.equal(post.body.includes(reflection),false,'private notebook must not enter guide transport');
  await page.getByText('Source material supplied to this answer',{exact:true}).click();await shown('Fixture source context');
  transport='error';await page.getByLabel('Your question or objection').fill('Retain this question after an error.');
  await page.getByRole('button',{name:'Send to the guide'}).click();await shown('UI TEST STUB: provider temporarily unavailable.');
  assert.equal(await page.getByLabel('Your question or objection').inputValue(),'Retain this question after an error.');
  checked.push('Stub transport only: disabled guide is truthful; no-code blocks POST; fixture fallback identity/source display; no notebook in payload; request error retains question');
  transport='disabled';

  await room('notebook');await page.getByRole('button',{name:'Erase my Observatory notes',exact:true}).click();
  await page.getByRole('button',{name:'Keep my notes',exact:true}).click();assert.equal(await page.getByLabel('Leave yourself a thought').inputValue(),reflection);
  await page.getByRole('button',{name:'Erase my Observatory notes',exact:true}).click();
  await page.getByRole('button',{name:'Yes, erase these notes',exact:true}).click();
  assert.equal(await page.getByLabel('Leave yourself a thought').inputValue(),'');
  assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated-app-sentinel')),'keep');
  checked.push('Notebook erase cancel/confirm and preservation of unrelated browser data');

  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===1440?1000:844});
    for(const route of ['','wish','deployment','map','objections','notebook','sources','guide']){
      await room(route);await page.evaluate(()=>document.fonts.ready);
      await noOverflow(route||'home',width);
      if(route===''&&(width===1440||width===390))await capture(`home-${width}.png`);
      if(route==='wish'&&width===390){await page.getByRole('radio',{name:/No, something gives/}).check();await page.getByRole('button',{name:'Run the wish'}).click();await noOverflow('wish result',width);await capture('wish-phone.png');}
      if(route==='deployment'&&width===320){await page.getByRole('button',{name:'Trace this decision'}).click();await noOverflow('deployment result',width);await capture('deployment-320.png');}
    }
  }
  checked.push('All 8 routes at 1440px, 390px and 320px: no document horizontal overflow; experiment result states also checked on mobile');
  // A hash transition deliberately focuses main. Test first-tab behavior from a fresh document.
  await page.goto(`${base}?keyboard-check=1#/`);await page.locator('.ob-hero').waitFor();await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Skip to the experience');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'ob-main');
  assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
  checked.push('Keyboard skip-to-main and native Space activation; reduced-motion media preference active for all route checks');
  assert.deepEqual(errors,[],'no uncaught browser errors');
  await writeFile(`${output}/results.json`,JSON.stringify({base,checked,uncaughtErrors:errors,apiTransport:'ALL API requests intercepted with explicit fixtures; zero real provider calls',stubPostCount:requests.filter(r=>r.method==='POST').length},null,2));
  console.log(JSON.stringify({passed:checked.length,checked,output},null,2));
}finally{await context.close();await browser.close();}
