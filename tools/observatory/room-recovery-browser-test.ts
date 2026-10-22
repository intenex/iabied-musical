import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
const home=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/explore/');
if(!['127.0.0.1','localhost','[::1]'].includes(home.hostname))throw new Error('Use a local production preview.');
home.hash='/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/room-recovery';
await mkdir(out, {recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const receipts: unknown[]=[];
// Manual local failure injection against the production preview; no AI calls.
// Tests a missing lazy chunk, a persistent failure, and saved-note preservation.
try {
 for(const persistent of [false,true]) {
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  let failures=0,loads=0;const errors: string[]=[];
  await context.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.origin!==home.origin||r.method()!=='GET'||u.pathname.startsWith('/api/'))return route.abort();
   if(/NeuralWorkshop-.*\.js$/.test(u.pathname)&&(persistent||failures===0)){failures++;return route.fulfill({status:404,contentType:'text/plain',body:'Simulated removed old build chunk'});}
   return route.continue();
  });
  const page=await context.newPage(); page.on('pageerror',e=>errors.push(e.message));
  page.on('framenavigated',frame=>{if(frame===page.mainFrame()&&frame.url().includes('/explore/'))loads++;});
  await page.goto(home.href);
  await page.locator('.ob-app').waitFor();
  await page.evaluate(()=>localStorage.setItem('recovery-test-saved-note','Keep this private note'));
  await page.locator('.ob-nav a[href="#/learn"]').click();
  if(persistent){await page.getByRole('heading',{name:'This room couldn’t open.'}).waitFor();await page.waitForTimeout(1500);assert.equal(failures,2);}
  else {await page.locator('.nn-workbench').waitFor();assert.equal(failures,1);}
  // Hash navigation adds one frame event; there must be only one additional full document load.
  assert.equal(await page.evaluate(()=>localStorage.getItem('recovery-test-saved-note')),'Keep this private note');
  assert.equal(new URL(page.url()).hash,'#/learn');
  assert.equal(loads,3,'Initial document, hash navigation, then exactly one recovery reload');
  const guard=await page.evaluate(()=>sessionStorage.getItem('observatory:room-load-recovery'));assert(guard);
  await page.screenshot({path:`${out}/${persistent?'persistent-error':'recovered-learn'}.png`});
  receipts.push({persistent,failures,loads,guard:!!guard,noteRetained:true,hashRetained:true,errors});
  await context.close();
 }
 await writeFile(`${out}/receipt.json`,JSON.stringify(receipts,null,2));console.log(JSON.stringify(receipts));
} finally {await browser.close();}
