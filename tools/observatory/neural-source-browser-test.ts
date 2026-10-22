/** Reading evidence must preserve a trained, locally edited neural experiment. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-first-root/neural-source';await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});const checks:unknown[]=[];
try{for(const [width,height] of [[320,568],[390,667],[1440,900]]){
 const c=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'}),errors:string[]=[],blocked:string[]=[];
 await c.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(u.origin!==base.origin||u.pathname.startsWith('/api/')||q.method()!=='GET'){blocked.push(q.url());return r.abort();}return r.continue();});
 const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));await p.goto(`${base}#/learn/dictionary`);
 await p.getByRole('button',{name:'100 updates',exact:true}).click();await p.getByRole('button',{name:'Next rebuild input',exact:true}).click();
 await p.getByRole('button',{name:/Select rebuilding block 3,/}).click();await p.getByRole('button',{name:'Leave out block 3',exact:true}).click();
 await p.locator('.nw-depth button').last().click();await p.locator('.nw-sources>summary').click();
 const snapshot=()=>p.evaluate(()=>JSON.stringify({training:document.querySelector('.dl-lab')?.getAttribute('data-updates'),rebuild:{...((document.querySelector('.dr-rebuild') as HTMLElement).dataset)},example:{...((document.querySelector('.de-examples') as HTMLElement).dataset)},depth:document.querySelector('.nw-depth button[aria-pressed=true]')?.textContent,storage:[Object.entries(localStorage),Object.entries(sessionStorage)]}));
 const before=await snapshot(),trigger=p.locator('.nw-research-link');
 assert.equal(await trigger.getAttribute('target'),'_blank');assert.equal(await trigger.getAttribute('rel'),'noopener noreferrer');
 for(let round=0;round<2;round++){
  await trigger.focus();await p.keyboard.press('Enter');const d=p.getByRole('dialog');await d.waitFor();assert.equal(new URL(p.url()).hash,'#/learn/dictionary');
  if(!round){await d.getByRole('button',{name:'Visual',exact:true}).click();await d.locator('[data-source-visual="ready"]').waitFor();await d.getByRole('button',{name:'Sources',exact:true}).click();const popup=c.waitForEvent('page');await d.getByRole('link',{name:'Full context in a new tab'}).click({noWaitAfter:true});const tab=await popup;await tab.waitForURL(u=>u.hash==='#/research/scaling-monosemanticity');await tab.locator('.ob-dossier').waitFor();assert.deepEqual(await tab.evaluate(()=>({opener:!!window.opener,referrer:document.referrer})),{opener:false,referrer:''});await tab.close();}
  if(round)await d.getByRole('button',{name:'Close source'}).click();else await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});await p.waitForFunction(el=>document.activeElement===el,await trigger.elementHandle());
  assert.equal(await snapshot(),before,'Evidence reading must preserve exact trained state, intervention, selection, depth and storage');
 }
 await p.locator('.dr-intervention').scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/retained-${width}.jpg`,quality:78});
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push({width,height,updates:100,sourceOpenings:2,contextTabs:1,exactStateRetained:true,focusRestored:true,errors,blocked});await c.close();
}await writeFile(`${out}/result.json`,JSON.stringify({checks,paidCalls:0},null,2));console.log(JSON.stringify({passed:checks.length}));}finally{await browser.close();}
