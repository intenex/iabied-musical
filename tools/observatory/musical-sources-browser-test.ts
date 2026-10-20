/** Checks citation navigation around the musical without playing or altering any media. */
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_SITE_QA_URL??'http://127.0.0.1:5193/';
const output=new URL('../../out/observatory-qa/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
const errors:string[]=[],checks:string[]=[];
page.on('pageerror',e=>errors.push(e.message));
// This test does not exercise a paid conversation or start a performance.
await page.route('**/api/talk',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"Disabled for citation QA"}'}));
try {
  await page.goto(base);
  const summary=page.locator('.research-companion-header > details > summary');
  await summary.waitFor();
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:1000});
    const box=await summary.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1,'Sources control fits');
    await summary.click();
    await page.locator('.research-companion-content').waitFor({state:'visible'});
    const bounds=await page.locator('.research-companion-content').boundingBox();assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1,'Open source drawer fits');
    if(await page.locator('.ob-source-peek-study').first().getAttribute('open')===null)await page.locator('.ob-source-peek-study > summary').first().click();
    assert.ok(await page.locator('.research-companion .ob-research-visual').first().isVisible());
    const sources=await page.locator('.research-companion a[target="_blank"]').evaluateAll(links=>links.map(a=>(a as HTMLAnchorElement).href));
    assert.ok(sources.length>=2&&sources.every(url=>url.startsWith('https://')));
    await page.screenshot({path:`${output}/musical-sources-${width}.png`});
    await summary.click();checks.push(`Musical source drawer, visual previews, external references fit at ${width}px`);
  }
  await page.goto(`${base}#/song/grown-not-crafted/show`);
  await summary.waitFor();await summary.focus();await page.keyboard.press('Space');
  assert.notEqual(await page.locator('.research-companion-fold').getAttribute('open'),null,'Space opens Sources without media-shortcut interference');
  await page.locator('.ob-source-peek-study > summary').first().focus();await page.keyboard.press('Space');
  assert.notEqual(await page.locator('.ob-source-peek-study').first().getAttribute('open'),null,'Space opens a nested source');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.research-companion-fold').getAttribute('open'),null,'Escape closes reading drawer');
  assert.equal(await summary.evaluate(el=>el===document.activeElement),true,'Escape restores Sources focus');
  await page.keyboard.press('Enter');
  assert.match(await page.locator('.research-companion-chapter').innerText(),/Ch\.|chapter/i);
  assert.ok((await page.locator('.research-companion-claim').first().getAttribute('href'))?.startsWith('/explore/#/map/'));
  await page.locator('.research-companion a[href="/explore/#/research"]').last().click();
  await page.locator('.ob-research').waitFor();assert.equal(await page.locator('.ob-study-card').count(),43);
  await page.goto(`${base}#/show/book-03`);
  await summary.waitFor();await summary.focus();await page.keyboard.press('Space');
  await page.getByText('Reading context:',{exact:false}).waitFor();
  assert.match(await page.locator('.research-companion-chapter').innerText(),/Ch\. 2/);
  // The continuous show updates its URL with replaceState without hashchange.
  await page.evaluate(()=>history.replaceState(null,'','#/show/ice-cream'));
  await page.locator('.ob-source-peek-study > summary').first().focus();await page.keyboard.press('Space');
  assert.match(await page.locator('.research-companion-chapter').innerText(),/Ch\. 2/,'Nested disclosures keep the held reading context');
  await page.keyboard.press('Escape');
  await summary.focus();await page.keyboard.press('Space');
  await page.locator('.research-companion-chapter').filter({hasText:'Ch. 4'}).waitFor();
  checks.push('Continuous-show source context reads current scene on opening, including replaceState advances');
  checks.push('Source keyboard controls work within the musical; Escape closes and restores focus');
  checks.push('Song-specific chapter and argument references lead to the complete research collection');
  assert.deepEqual(errors,[]);
  await writeFile(`${output}/musical-sources-browser.json`,JSON.stringify({checks,errors},null,2));
  console.log(JSON.stringify({passed:checks.length,checks,errors}));
} finally {await browser.close();}
