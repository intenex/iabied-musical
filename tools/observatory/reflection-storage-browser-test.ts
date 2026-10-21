/** Manual, isolated local-browser checks for reflection storage failures. Never calls AI services. */
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {chromium, type BrowserContext, type Page, type Request} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {NOTEBOOK_KEY} from '../../src/observatory/notebook-model.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://localhost:5188/explore/';
const output = new URL('../../out/observatory-qa/', import.meta.url).pathname;
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks: string[] = [];
const findings: {check:string;error:string}[] = [];
const apiRequests: {url:string;method:string}[] = [];
const pageErrors: string[] = [];
const isApiRequest = (request: Request) => ['fetch','xhr'].includes(request.resourceType())
  || new URL(request.url()).pathname.startsWith('/api/') || !['GET','HEAD'].includes(request.method());

async function isolated(seed: string, refuseWrites: boolean): Promise<{context:BrowserContext;page:Page}> {
  const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',acceptDownloads:true});
  // This executes before notebook-store imports. Seed only synthetic data in this fresh context.
  await context.addInitScript(({key,raw,blocked}) => {
    const originalSet = Storage.prototype.setItem;
    if (localStorage.getItem(key) === null) originalSet.call(localStorage,key,raw);
    if (blocked) Storage.prototype.setItem = function() {
      throw new DOMException('Synthetic browser storage refusal for local QA','QuotaExceededError');
    };
  }, {key:NOTEBOOK_KEY,raw:seed,blocked:refuseWrites});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('request',request=>{
    if (isApiRequest(request)) apiRequests.push({url:request.url(),method:request.method()});
  });
  // Fail closed if an unrelated future change introduces a provider request.
  await page.route('**/*',route=>isApiRequest(route.request()) ? route.abort('blockedbyclient') : route.continue());
  await page.goto(`${base}#/future`);
  await page.getByLabel('Your letter',{exact:true}).waitFor();
  return {context,page};
}

async function exportAndVerify(page: Page, body: string, expectedRecipient: string, filename: string) {
  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export text',exact:false}).click();
  const download = await downloadReady;
  assert.equal(download.suggestedFilename(),'my-letter-from-tomorrow.txt');
  const path = await download.path();
  assert.ok(path,'Browser made the export available');
  const exported = await readFile(path,'utf8');
  assert.ok(exported.includes(body),'Export preserves the complete draft, including newlines and Unicode');
  assert.ok(exported.includes(`To ${expectedRecipient},`),'Export preserves the recipient');
  assert.ok(exported.includes('fictional reflection — not a forecast'),'Export retains the fiction boundary');
  await writeFile(`${output}/${filename}`,exported);
}

async function check(name:string, run:()=>Promise<void>) {
  try {await run();checks.push(name);}
  catch(error) {findings.push({check:name,error:error instanceof Error?error.message:String(error)});}
}

try {
  await check('Near-capacity save rejects the append, preserves the original notebook exactly, and leaves the full draft exportable',async()=>{
    const original = `SYNTHETIC EXISTING NOTES — PRESERVE EXACTLY\n${'n'.repeat(11910)}`;
    assert.ok(original.length<12_000 && original.length>11_900);
    const seed = JSON.stringify({version:1,positions:{opacity:'uncertain'},reflections:original,completed:['wish']});
    const {context,page} = await isolated(seed,false);
    try {
      const body = 'Synthetic capacity-path letter — preserve every character.\nSecond line: café, tomorrow, and an open question.';
      await page.getByLabel('To',{exact:true}).fill('Synthetic future reader');
      await page.getByLabel('Your letter',{exact:true}).fill(body);
      await page.getByRole('button',{name:'Save to Field Notes',exact:false}).click();
      await page.locator('.ob-reflection-status').filter({hasText:'would exceed their storage limit'}).waitFor();
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),NOTEBOOK_KEY),seed,'No truncation or unrelated-note/metadata overwrite');
      assert.equal(await page.getByLabel('Your letter',{exact:true}).inputValue(),body,'Rejected save leaves the draft intact');
      assert.equal(await page.getByRole('button',{name:'Export text',exact:false}).isEnabled(),true);
      await page.locator('.ob-future-paper').screenshot({path:`${output}/reflection-capacity-warning.png`});
      await exportAndVerify(page,body,'Synthetic future reader','reflection-capacity-export.txt');
      await page.getByRole('link',{name:'Manage saved copies in Field Notes',exact:false}).click();
      const note = page.locator('textarea');
      await note.waitFor();
      assert.equal(await note.inputValue(),original,'In-memory Field Notes also retain the complete original');
    } finally {await context.close();}
  });

  await check('Storage.setItem failure reports memory-only retention, preserves prior durable data, and exports the full draft',async()=>{
    const original = 'SYNTHETIC DURABLE NOTE — the failed write must not replace this.';
    const seed = JSON.stringify({version:1,positions:{research:'uncertain'},reflections:original,completed:[]});
    const {context,page} = await isolated(seed,true);
    try {
      const body = 'Synthetic write-failure letter — do not lose this text.\nMy uncertainty is honest; my hope is still mine.\n最後の行も残す。';
      await page.getByLabel('To',{exact:true}).fill('Synthetic tomorrow');
      await page.getByLabel('Your letter',{exact:true}).fill(body);
      await page.getByRole('button',{name:'Save to Field Notes',exact:false}).click();
      await page.locator('.ob-reflection-status').filter({hasText:'in memory, but browser storage is unavailable'}).waitFor();
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),NOTEBOOK_KEY),seed,'Failed persistence preserves prior durable notes exactly');
      assert.equal(await page.getByLabel('Your letter',{exact:true}).inputValue(),body);
      await page.locator('.ob-future-paper').screenshot({path:`${output}/reflection-storage-unavailable.png`});
      await exportAndVerify(page,body,'Synthetic tomorrow','reflection-storage-failure-export.txt');
      await page.getByRole('link',{name:'Manage saved copies in Field Notes',exact:false}).click();
      const note = page.locator('textarea');
      await note.waitFor();
      const memoryText = await note.inputValue();
      assert.ok(memoryText.startsWith(original),'The in-memory snapshot preserves earlier notes');
      assert.ok(memoryText.includes(body),'The failed durable write still keeps the full letter in memory');
    } finally {await context.close();}
  });

  await check('Neither failure path makes an API request or produces a browser runtime error',async()=>{
    assert.deepEqual(apiRequests,[]);
    assert.deepEqual(pageErrors,[]);
  });
} finally {
  await browser.close();
  await writeFile(`${output}/reflection-storage-browser.json`,JSON.stringify({date:new Date().toISOString(),base,browser:'Chrome for Testing; channel chromium; NO_APP_COPY',syntheticOnly:true,checks,findings,apiRequests,pageErrors,limitations:['Local isolated Chromium evidence, not physical-device testing.','Storage refusal is deliberately simulated by replacing Storage.setItem before app initialization.']},null,2));
  console.log(JSON.stringify({passed:checks.length,checks,findings,apiRequests,pageErrors},null,2));
}
if(findings.length) process.exitCode=1;
