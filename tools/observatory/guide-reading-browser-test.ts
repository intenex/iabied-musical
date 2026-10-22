/** Manual local browser fixture: long-answer navigation, with no provider calls. */
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('Use a local preview.');
url.hash='/guide';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtieth-release/guide-reading';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[];
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
  await context.route('**/*',route=>{
   const request=route.request(),u=new URL(request.url());
   if(u.origin!==url.origin||request.method()!=='GET'||u.pathname.startsWith('/api/'))return route.abort();
   return route.continue();
  });
  await context.addInitScript(()=>{
   const original=window.fetch.bind(window),encoder=new TextEncoder();
   const fixture={controller:null as ReadableStreamDefaultController<Uint8Array>|null,requests:[] as unknown[],cancelled:false,
    emit(event:unknown){this.controller?.enqueue(encoder.encode(JSON.stringify(event)+'\n'));},
    append(){for(let i=1;i<=14;i++)this.emit({type:'delta',text:`\n\nParagraph ${i}. A machine can give a good answer for a reason that fails on a new example. Try changing the example to learn what its answer depends on.`});},
    finish(){this.emit({type:'done'});this.controller?.close();this.controller=null;}};
   (window as any).__readingQA=fixture;
   window.fetch=async(resource,init)=>{
    const address=typeof resource==='string'?resource:resource instanceof URL?resource.href:resource.url;
    if(new URL(address,location.origin).pathname!=='/api/observatory')return original(resource,init);
    if((init?.method??'GET')==='GET')return Response.json({enabled:true,requiresAccessCode:true});
    fixture.requests.push(JSON.parse(String(init?.body)));fixture.cancelled=false;
    const body=new ReadableStream<Uint8Array>({start(controller){
     fixture.controller=controller;
     fixture.emit({type:'meta',provider:'fixture',model:'fixture',fallbackUsed:false,sources:[]});
     fixture.emit({type:'delta',text:'# One example is not enough\n\nThis first paragraph is visible while the answer is still arriving.'});
     init?.signal?.addEventListener('abort',()=>{fixture.cancelled=true;fixture.controller=null;controller.error(new DOMException('Stopped','AbortError'));},{once:true});
    }});
    return new Response(body,{headers:{'content-type':'application/x-ndjson'}});
   };
  });
  const page=await context.newPage(),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url.href);
  await page.getByLabel('Host’s access code').fill('local-test-only');
  await page.getByLabel('Your question or objection').fill('Explain why one good answer is not enough.');
  await page.getByRole('button',{name:'Send to the guide'}).click();
  await page.locator('.ob-guide-assistant h3').waitFor();
  await page.getByRole('button',{name:'Beginning',exact:true}).click();
  const readingY=await page.evaluate(()=>scrollY);
  await page.evaluate(()=>(window as any).__readingQA.append());
  await page.getByText(/Paragraph 14\./).waitFor();
  assert.equal(await page.evaluate(()=>scrollY),readingY,'New tokens must not move an earlier paragraph');
  const stop=page.getByRole('button',{name:'Stop',exact:true}),stopBox=await stop.boundingBox();
  assert(stopBox&&stopBox.y>=0&&stopBox.y+stopBox.height<=844,'Stop stays in the viewport');
  await page.screenshot({path:`${out}/reading-${width}.png`});
  await page.getByRole('button',{name:'Latest text',exact:true}).click();
  const latestBox=await page.locator('.ob-guide-answer-end').boundingBox();
  assert(latestBox&&latestBox.y>0&&latestBox.y<700,'Latest text is above the reading toolbar');
  assert.equal(await page.locator('.ob-guide-answer-end').evaluate(el=>document.activeElement===el),true);
  await page.getByRole('button',{name:'Beginning',exact:true}).click();
  assert.equal(await page.locator('.ob-guide-assistant').evaluate(el=>document.activeElement===el),true);
  await stop.click();
  await page.getByText('This answer stopped before it was finished.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>(window as any).__readingQA.cancelled),true);
  assert.equal(await page.getByLabel('Your question or objection').inputValue(),'Explain why one good answer is not enough.');
  assert.equal(await page.getByRole('button',{name:'Beginning',exact:true}).evaluate(el=>document.activeElement===el),true,'Stop returns focus to a surviving control');
  await page.getByRole('button',{name:'Latest text',exact:true}).click();
  await page.getByRole('complementary',{name:'Answer reading controls'}).waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Start a fresh conversation'}).click();
  await page.getByLabel('Your question or objection').fill('A fresh question.');
  await page.getByRole('button',{name:'Send to the guide'}).click();
  await page.locator('.ob-guide-assistant h3').waitFor();
  await page.evaluate(()=>{(window as any).__readingQA.append();(window as any).__readingQA.finish();});
  await stop.waitFor({state:'hidden'});
  assert.equal(await page.getByLabel('Your question or objection').inputValue(),'');
  assert.equal(await page.evaluate(()=>(window as any).__readingQA.requests[1].messages.length),1);
  await page.getByRole('button',{name:'Start a fresh conversation'}).click();
  await page.getByLabel('Your question or objection').fill('A short answer.');
  await page.getByRole('button',{name:'Send to the guide'}).click();
  await page.locator('.ob-guide-assistant h3').waitFor();
  await page.getByRole('button',{name:'Latest text',exact:true}).click();
  await stop.focus();
  await page.evaluate(()=>(window as any).__readingQA.finish());
  await stop.waitFor({state:'hidden'});
  assert.equal(await page.getByLabel('Your question or objection').evaluate(el=>document.activeElement===el),true,'Natural completion restores focus when Stop disappears');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  checks.push({width,readingY,stopBox,latestBox,earlierTextStable:true,manualNavigation:true,stopPreservesQuestion:true,freshHistory:true,errors});
  await context.close();
 }
 await writeFile(`${out}/receipt.json`,JSON.stringify({transport:'Controlled local browser fixture; zero paid calls',checks},null,2));
 console.log(JSON.stringify({passed:checks.length,widths:[1440,390,320]}));
}finally{await browser.close();}
