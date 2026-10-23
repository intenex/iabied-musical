/** Manual local navigation regression. No hosted execution or provider calls. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {OBJECTIONS} from '../../src/observatory/content.ts';

const base=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/forty-fifth-root/navigation';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[],errors:string[]=[],blocked:string[]=[];
const owned=['src/observatory/DoubtNavigator.tsx','src/observatory/doubt-navigator.css','src/observatory/ArgumentAtlas.tsx','tools/observatory/doubt-navigator-browser-test.ts'];
const hashes=async()=>Object.fromEntries(await Promise.all(owned.map(async p=>[p,createHash('sha256').update(await readFile(p)).digest('hex')])));
const before=await hashes();
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(u.origin!==base.origin||u.pathname.startsWith('/api/')||q.method()!=='GET'){blocked.push(q.url());return r.abort();}return r.continue();});
  await context.routeWebSocket('**/*',s=>s.close());
  const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(`${base}#/objections`);await p.locator('.dn-start').waitFor();await p.evaluate(()=>document.fonts.ready);
  const first=(await p.locator('.dn-questions>button').first().boundingBox())!;
  assert(first.y+first.height<900,'First question is selectable in the initial viewport');
  assert.equal(await p.locator('.dn-directory').getAttribute('open'),null);
  assert.equal(await p.locator('.dn-example').getAttribute('open'),null);
  assert.equal(await p.locator('.ds-starter').isVisible(),false,'Parcel activity is optional');
  const choices=await p.locator('.dn-questions>button').evaluateAll(es=>es.map(e=>e.getAttribute('data-objection')!));
  assert.equal(choices.length,6);assert(choices.every(id=>OBJECTIONS.some(o=>o.id===id)));
  const originalStorage=await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
  await p.screenshot({path:`${out}/questions-${width}.jpg`,type:'jpeg',quality:80});
  for(const id of choices){
   await p.locator(`[data-objection="${id}"]`).press('Enter');
   const card=p.locator(`.dn-selected #ob-objection-${id}`);await card.locator('.ob-objection-body').waitFor();
   assert.equal(new URL(p.url()).hash,`#/objections/${id}`);
   assert.equal(await p.locator(`#ob-objection-${id}`).count(),1,'Selected question has exactly one DOM identity');
   assert.equal(await p.locator('.dn-directory .ob-objection-card').count(),OBJECTIONS.length-1);
   assert.equal(await card.evaluate(e=>document.activeElement===e),true,'Deep link focuses selected question');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Selected question fits viewport');
   if(id==='layered-control'){
    await card.getByRole('button',{name:'Try two checks on one mistake',exact:true}).press('Enter');
    await card.locator('.ds-primary').press('Enter');
    assert.match(await card.locator('.ds-feedback').innerText(),/wrong parcel/);
    await card.screenshot({path:`${out}/focused-question-${width}.jpg`,type:'jpeg',quality:80});
   }
   await p.locator('.dn-back').press('Enter');await p.locator('.dn-start').waitFor();
  }
  await p.locator('.dn-another').press('Enter');
  const search=p.getByRole('searchbox',{name:'Find a question',exact:true});
  await p.waitForFunction(()=>document.activeElement?.matches('#ob-doubt-search input'));
  assert.equal(await p.locator('.dn-directory .ob-objection-card').count(),OBJECTIONS.length);
  for(const query of ['shutdown','evidence','layers']){await search.fill(query);assert(await p.locator('.dn-directory .ob-objection-card').count()>0);}
  await search.fill('no-such-question-zzzz');await p.getByRole('button',{name:'Show every question',exact:true}).press('Enter');
  assert.equal(await search.inputValue(),'');assert.equal(await p.locator('.dn-directory .ob-objection-card').count(),OBJECTIONS.length);
  await p.locator('.dn-directory > summary').press('Enter');
  await p.locator('.dn-example > summary').press('Enter');await p.locator('.dn-example .ds-primary').press('Enter');
  assert.match(await p.locator('.dn-example .ds-feedback').innerText(),/wrong parcel/);
  await p.locator('.dn-example > summary').press('Enter');
  await p.locator('.ds-skip').press('Enter');await p.waitForFunction(()=>document.activeElement?.matches('#ob-doubt-search input'));
  assert.equal(new URL(p.url()).hash,'#/objections');
  assert.equal(await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),originalStorage,'Choosing and reading questions never writes belief or credit');
  checks.push({width,firstQuestion:first,featuredChoices:choices.length,indexQuestions:OBJECTIONS.length,keyboard:true,deepLinkFocus:true,optionalParcel:true,noStorageWrites:true});
  await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(await hashes(),before);
 await writeFile(`${out}/receipt.json`,JSON.stringify({base:base.href,checks,errors,blocked,sourceSha256:before},null,2));
 console.log(JSON.stringify({checks,errors,blocked}));
}finally{await browser.close();}
