// Check the portable photographs from disk, without a web server.
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {launch} from '../../../render/browser.ts';

const folder=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('.',import.meta.url));
const browser=await launch();
try {
  const page=await browser.newPage({viewport:{width:1344,height:840}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
  page.on('requestfailed',r=>{
    if(!r.failure()?.errorText.includes('ERR_ABORTED'))errors.push(r.url());
  });
  function link(path){return pathToFileURL(join(folder,path)).href}
  async function inspectLayout(){
    for(const width of [1440,1030,768,436,388,360,320]){
      await page.setViewportSize({width,height:840});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    await page.setViewportSize({width:1160,height:825});
    const links=await page.locator('a:visible').evaluateAll(aa=>aa.map(a=>a.href));
    for(const file of links)assert(existsSync(fileURLToPath(file)),file);
  }
  async function photo(item,w,h){
    const [url,width,height]=await item.evaluate(async im=>{
      await im.decode();
      return [im.src,im.naturalWidth,im.naturalHeight];
    });
    assert.deepEqual([width,height],[w,h]);
    assert(url.endsWith('.avif'),url);
    return url;
  }
  const seen=new Set();
  await page.goto(link('props.html'));
  const figures=page.locator('figure');
  await figures.first().waitFor();
  assert.equal(await figures.count(),25);
  seen.add(await photo(page.locator('.cover img'),1920,960));
  for(const row of await figures.all()){
    await row.scrollIntoViewIfNeeded();
    const buttons=row.locator('button');
    const n=await buttons.count();
    if(n)await row.locator('summary').click();
    for(let i=0;i<Math.max(1,n);i++){
      if(i)await buttons.nth(i).click();
      if(n)assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true');
      const src=await photo(row.locator('img'),672,672);
      assert.equal(await row.locator('a.photo').evaluate(a=>a.href),src);
      seen.add(src);
    }
  }
  assert.equal(seen.size,49);
  await inspectLayout();
  console.log(seen.size,'prop photographs checked, including all the poses.');
  if(!process.argv.includes('--props')){
    const at=id=>page.locator('#'+id);
    for(const [query,count,lights] of [['',13,3],['?outside',16,2]]){
      await page.goto(link('rooms.html')+query);
      const cards=at('angles').locator('button');
      await cards.first().waitFor();
      assert.equal(await cards.count(),count);
      await inspectLayout();
      const exposures=at('lights').locator('button');
      assert.equal(await exposures.count(),lights);
      for(const button of await cards.all()){
        await button.click();
        for(let i=0;i<lights;i++){
          await exposures.nth(i).click();
          const src=await photo(at('main'),1920,1080);
          assert.equal(await at('save').evaluate(a=>a.href),src);
          assert.equal(await button.locator('img').evaluate(im=>im.src),src);
          seen.add(src);
        }
      }
      await at('compare').click();
      await at('wipe').fill('62');
      const address=page.url();
      const a=await photo(at('main'),1920,1080);
      const b=await photo(at('other'),1920,1080);
      assert.notEqual(a,b);
      await page.reload();
      await at('wipe').waitFor();
      assert.equal(page.url(),address);
      assert.equal(await photo(at('main'),1920,1080),a);
      assert.equal(await photo(at('other'),1920,1080),b);
      await page.keyboard.press('c');
      assert(await at('wipe').isHidden());
      const path=await at('list').evaluate(a=>a.href);
      assert.equal(path,link('rooms.html')+(query?'':'?outside'));
      console.log(count,'lenses checked in',lights,'light settings.');
    }
    assert.equal(seen.size,120);
  }
  assert.deepEqual(errors,[]);
  console.log(seen.size,'local photos, links and phone layouts verified.');
} finally {
  await browser.close();
}
