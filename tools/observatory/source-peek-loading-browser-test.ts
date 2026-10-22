/** Manual built-entry loading/recovery regression. No providers, external calls or stored progress. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/source-peek-loading';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],unexpected:string[]=[];
const visualChunk=(url:string)=>/\/assets\/SourcePeekVisual-[^/]+\.js(?:\?|$)/.test(url);
try {
  for(const width of [1440,320])for(const mode of ['normal','slow','failed'] as const){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    const requested:string[]=[];let release!:()=>void;
    const gate=new Promise<void>(resolve=>release=resolve);
    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(request.method()!=='GET'||url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')){unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);return route.abort();}
      if(visualChunk(request.url())){
        requested.push(request.url());
        if(mode==='slow')await gate;
        if(mode==='failed')return route.fulfill({status:404,contentType:'text/javascript',body:'/* deliberately missing visual module */'});
      }
      return route.continue();
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.goto(base);await page.locator('.ml-landing').waitFor();
      const musical=page.getByRole('link',{name:'Watch the musical',exact:true});
      assert.equal(await musical.count(),1);assert.equal(await musical.getAttribute('href'),'#/show');
      assert.equal(requested.length,0,'The entry does not download the unopened visual');
      assert.equal(await page.locator('[data-source-visual]').count(),0,'Closed Sources mounts no visual');
      const outer=page.locator('.research-companion-fold').first();
      await outer.locator(':scope>summary').click();
      assert.equal(requested.length,0,'Opening Sources itself does not load an unrequested visualization');
      const source=outer.locator('.ob-source-peek-study').first();
      const summary=source.locator(':scope>summary');
      await summary.focus();await summary.press('Enter');
      await source.locator('.ob-source-peek-takeaway').waitFor();
      assert((await source.locator('.ob-source-peek-boundary').innerText()).includes('What this doesn’t establish'));
      const links=source.locator('.ob-source-peek-links a');
      assert((await links.first().getAttribute('href'))?.startsWith('/explore/#/research/'));
      assert((await links.last().getAttribute('href'))?.startsWith('https://'));
      if(mode==='slow'){
        await source.getByRole('status').filter({hasText:'Loading the interactive view'}).waitFor();
        assert(await links.last().isVisible(),'Sources remain usable while the visual is delayed');
        release();
      }
      if(mode==='failed'){
        await source.getByRole('status').filter({hasText:'The interactive view couldn’t load'}).waitFor();
        assert(await links.last().isVisible(),'A visual failure retains the original source');
        assert.equal(await page.locator('.ob-error').count(),0);
      }else{
        await source.locator('[data-source-visual="ready"]').waitFor();
        const scene=source.locator('.rv-mechanism');
        const before=await scene.getAttribute('data-state');
        await source.locator('.rv-advance').click();
        await page.waitForFunction(({before})=>document.querySelector('.research-companion-fold .rv-mechanism')?.getAttribute('data-state')!==before,{before});
        const selected=await scene.getAttribute('data-state');
        await summary.click();await summary.click();
        assert.equal(await scene.getAttribute('data-state'),selected,'Reopening retains the selected visual step');
      }
      assert.equal(requested.length,1,'Only one deferred chunk request is made');
      await page.screenshot({path:`${out}/${mode}-${width}.jpg`,type:'jpeg',quality:82});
      await outer.locator(':scope>summary').click();
      assert(await musical.isVisible(),'The musical entrance survives loading or failure');
      assert.equal(await page.evaluate(()=>localStorage.length),0,'Reading citations creates no learning records');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'The page fits');
      checks.push(`${width}px ${mode}: explicit loading, readable citations, one request, local recovery and unchanged musical link`);
    }finally{release();await context.close();}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log(`Source visual loading: ${checks.length} cases passed.`);
}catch(error){await writeFile(`${out}/failure.json`,JSON.stringify({error:String(error),checks,errors,unexpected},null,2));throw error;}
finally{await writeFile(`${out}/results.json`,JSON.stringify({checks,errors,unexpected},null,2));await browser.close();}
