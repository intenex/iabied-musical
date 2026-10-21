/** Manual local regression: isolated storage, no hosted job or provider calls. */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {NOTEBOOK_KEY} from '../../src/observatory/notebook-model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const output=process.env.COURT_QA_OUT??'out/observatory-qa/court-desk';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],requests:string[]=[];
try {
  for(const width of [1440,768,390,320]){
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce',acceptDownloads:true});
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())){requests.push(`${request.method()} ${url.pathname}`);return route.abort();}
      return route.continue();
    });
    await page.goto(`${base}#/court`);await page.locator('.cd-instrument').waitFor();
    assert.equal(await page.locator('#court-premise-select option').count(),9);
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),0);
    const sockets=page.locator('.cd-sockets>button');
    assert.equal(await sockets.count(),3);
    await sockets.nth(1).focus();await page.keyboard.press('Space');
    assert.equal(await sockets.nth(1).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),1);
    assert.equal(await page.locator('.lane-challenge .ob-court-pin').count(),1);
    await sockets.nth(0).click();await sockets.nth(2).click();
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),3);
    assert.equal(await page.locator('.ob-court-pin').count(),3);
    assert.match(await page.locator('.cd-board-heading>p').innerText(),/^1 of 9 premises placed/);
    await sockets.nth(1).click();
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),2);
    assert.equal(await page.locator('.lane-challenge .ob-court-pin').count(),0);
    await page.locator('#court-premise-select').selectOption('layered-control');
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),0);
    await sockets.nth(1).click();
    assert.match(await page.locator('.lane-challenge .ob-court-pin').innerText(),/Defenses can work/);
    await page.locator('.cd-instrument').screenshot({path:`${output}/placed-${width}.png`});
    await page.locator('#court-premise-select').selectOption('visible-behavior');
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),2);
    await page.locator('.lane-case .ob-court-remove').click();
    assert.equal(await page.locator('.cd-optics:visible .cd-route.is-connected').count(),1);
    await page.getByRole('button',{name:/EXHIBIT 08/}).click();
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.ob-court-inspector'));
    assert.match(await page.locator('.ob-court-inspector h2').innerText(),/alternatives/);
    await page.getByRole('button',{name:/Choose another premise/}).click();
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.ob-court-card.is-selected'));
    const shelfFocus=await page.locator('.ob-court-card.is-selected').boundingBox();assert.ok(shelfFocus&&shelfFocus.y>=0&&shelfFocus.y+shelfFocus.height<=844);
    await page.locator('.lane-case .cd-lane-note>summary').click();
    const note='Synthetic private reasoning — retain the uncertainty.\nKeep the alternatives visible.';
    await page.locator('#court-note-case').fill(note);
    assert.equal(await page.evaluate(()=>localStorage.length),0,'Selections and drafts do not autosave or grant credit');
    const downloadReady=page.waitForEvent('download');
    await page.getByRole('button',{name:'Export text',exact:false}).click();
    const download=await downloadReady;assert.equal(download.suggestedFilename(),'my-evidence-board.txt');
    const path=await download.path();assert.ok(path);
    const exported=await readFile(path,'utf8');
    assert.ok(exported.includes(note));assert.ok(exported.includes('Defenses can work'));
    assert.ok(exported.includes('A personal evidence board, not an automated verdict.'));
    assert.ok(exported.includes('https://'));
    await page.getByRole('button',{name:'Save to Field Notes',exact:false}).click();
    const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}').reflections,NOTEBOOK_KEY);
    assert.equal(saved,exported);
    await page.getByRole('button',{name:'Clear this board draft',exact:true}).click();
    assert.equal(await page.locator('.ob-court-pin').count(),0);
    assert.equal(await page.locator('#court-note-case').inputValue(),'');
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}').reflections,NOTEBOOK_KEY),saved,'Clearing draft preserves explicit saved copy');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    checks.push(`${width}: nine premises, native placement, multilane/reversible membership, local feedback, shelf focus roundtrip, private draft/export/save/clear`);
    await page.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  await writeFile(`${output}/report.json`,JSON.stringify({base,checks,errors,requests,paidCalls:0},null,2));
  console.log(JSON.stringify({passed:checks.length,errors,requests},null,2));
}finally{await browser.close();}
