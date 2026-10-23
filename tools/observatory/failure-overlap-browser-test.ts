/** Manual local learning regression. No provider, API, non-GET or external requests. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/fifty-third-doubts';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:width===320?568:844},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',route=>{const q=route.request(),u=new URL(q.url());if(u.origin!==base.origin||u.pathname.startsWith('/api/')||q.method()!=='GET'){blocked.push(q.url());return route.abort();}return route.continue();});
  await context.routeWebSocket('**/*',s=>s.close());
  const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(`${base}#/objections/certainty`);const lab=p.locator('.fo-lab');await lab.waitFor();await p.evaluate(()=>document.fonts.ready);
  const storage=await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
  const counts=async(marks:number,missed:number)=>{assert.equal(await lab.getAttribute('data-cause-marks'),String(marks));assert.equal(await lab.getAttribute('data-missed'),String(missed));assert.equal(await lab.locator('.fo-ticket[data-missed=true]').count(),missed);};
  await counts(6,2);assert.equal(await p.locator('#ob-objection-certainty').count(),1);
  await lab.scrollIntoViewIfNeeded();await lab.screenshot({path:`${out}/after-overlap-${width}.jpg`,type:'jpeg',quality:80});
  const spread=lab.getByRole('button',{name:'Move the same causes to different trips',exact:false});await spread.press('Enter');await counts(6,6);
  const visibleScene=()=>lab.locator('.fo-instrument').evaluate(el=>{const bounds=el.getBoundingClientRect();return bounds.top>=0&&bounds.bottom<=innerHeight;});
  assert(await visibleScene(),'The initiating control, all moving tickets and changed counts remain visible together');
  assert.deepEqual(await lab.locator('.fo-key>span,.fo-ticket-no,.fo-ticket>strong,.fo-counts>span').evaluateAll(els=>els.filter(el=>parseFloat(getComputedStyle(el).fontSize)<12).map(el=>el.textContent)),[],'Learning labels remain readable at narrow widths');
  assert.deepEqual(await lab.locator('[data-stamp^="platform-"]').evaluateAll(es=>es.map(e=>e.getAttribute('data-on-trip'))),['3','4']);
  assert.deepEqual(await lab.locator('[data-stamp^="ticket-"]').evaluateAll(es=>es.map(e=>e.getAttribute('data-on-trip'))),['5','6']);
  await lab.locator('.fo-depth').first().locator('summary').press('Enter');
  await lab.getByRole('checkbox',{name:'Prevent: late taxi',exact:true}).check();await counts(4,4);
  assert(await visibleScene(),'Prevention reveals its actual changed outcomes');
  await lab.locator('[data-trip="1"]').press('Enter');assert.match(await lab.locator('.fo-inspection').innerText(),/Trip 1 · boards train/);assert.match(await lab.locator('.fo-inspection').innerText(),/Prevented here: late taxi/);
  await lab.screenshot({path:`${out}/after-spread-prevent-${width}.jpg`,type:'jpeg',quality:80});
  await lab.getByRole('button',{name:'Put the causes on the same two trips',exact:false}).press('Enter');await counts(4,2);
  await lab.locator('[data-trip="1"]').press('Enter');assert.match(await lab.locator('.fo-inspection').innerText(),/wrong platform, invalid ticket/);
  await lab.getByRole('checkbox',{name:'Prevent: wrong platform',exact:true}).check();await lab.getByRole('checkbox',{name:'Prevent: invalid ticket',exact:true}).check();await counts(0,0);
  await lab.getByRole('button',{name:'Reset trips',exact:true}).press('Enter');await counts(6,2);
  const selects=lab.locator('.fo-placement select');await selects.nth(1).selectOption('1');await counts(6,4);await selects.nth(2).selectOption('2');await counts(6,6);
  await lab.locator('.fo-bridge > summary').press('Enter');assert.match(await lab.locator('.fo-bridge').innerText(),/establishes neither near-certainty nor safety/);assert.match(await lab.locator('.fo-boundary').innerText(),/counts are not probabilities/);
  assert.equal(await lab.locator('.fo-bridge a').getAttribute('href'),'https://internationalaisafetyreport.org/sites/default/files/2026-02/ai-safety-report-2026-extended-summary-for-policymakers.pdf#page=14');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
  for(const stamp of await lab.locator('.fo-stamp').all()){
    const tripId=await stamp.getAttribute('data-on-trip');const a=(await stamp.boundingBox())!,ticket=(await lab.locator(`[data-trip="${tripId}"]`).boundingBox())!;
    assert(a.x>=ticket.x&&a.x+a.width<=ticket.x+ticket.width+1,'Each cause stamp sits inside its computed ticket');assert(a.y>=ticket.y&&a.y+a.height<=ticket.y+ticket.height+1,'Stamp fits its ticket vertically');
  }
  assert.equal(await lab.locator('.fo-stamp').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s','Reduced motion snaps stamps');
  assert.equal(await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
  checks.push({width,overlap:[6,2],spread:[6,6],preventSpread:[4,4],preventOverlap:[4,2],allPrevented:[0,0],manualPlacement:true,keyboard:true,stampGeometry:true,noStorageWrites:true});await context.close();
 }
 // Real motion has a final causal location, with no animation loops and offscreen transitions disabled.
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference',serviceWorkers:'block'});
 await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());return u.origin===base.origin&&!u.pathname.startsWith('/api/')&&q.method()==='GET'?r.continue():r.abort();});await context.routeWebSocket('**/*',s=>s.close());
 const p=await context.newPage();await p.goto(`${base}#/objections/certainty`);const lab=p.locator('.fo-lab');await lab.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('.fo-lab')?.classList.contains('fo-visible'));
 const stamp=lab.locator('[data-stamp="platform-0"]');const before=(await stamp.boundingBox())!;await lab.getByRole('button',{name:'Move the same causes to different trips',exact:false}).click();await p.waitForTimeout(820);const after=(await stamp.boundingBox())!;assert(Math.abs(after.x-before.x)>50||Math.abs(after.y-before.y)>50);assert.equal(await stamp.evaluate(e=>getComputedStyle(e).animationName),'none');
 await p.setViewportSize({width:1440,height:100});await p.evaluate(()=>scrollTo(0,0));await p.waitForFunction(()=>!document.querySelector('.fo-lab')?.classList.contains('fo-visible'));assert.equal(await stamp.evaluate(e=>getComputedStyle(e).transitionDuration),'0s');await context.close();
 assert.deepEqual(errors,[]);await writeFile(`${out}/receipt.json`,JSON.stringify({checks,errors,blocked,motion:{causal:true,noLoop:true,offscreenDisabled:true}},null,2));console.log(JSON.stringify({checks,errors,blocked}));
}finally{await browser.close();}
