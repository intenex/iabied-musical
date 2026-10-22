/** Controlled local stream: inspect citations without losing or resending the answer. */
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const url=new URL(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/');
assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname));url.hash='/guide';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtysixth-guide-build/source';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:unknown[]=[];
try{for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),errors:string[]=[],blocked:string[]=[];
 await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(u.origin!==url.origin||r.method()!=='GET'||u.pathname.startsWith('/api/')){blocked.push(u.pathname);return route.abort();}return route.continue();});
 await context.addInitScript(()=>{
  const original=window.fetch.bind(window),encoder=new TextEncoder();
  const fixture={requests:[] as unknown[],controller:null as ReadableStreamDefaultController<Uint8Array>|null,cancelled:false,
   emit(event:unknown){this.controller?.enqueue(encoder.encode(JSON.stringify(event)+'\n'));},
   append(){this.emit({type:'delta',text:'\n\nThis arrived while you inspected the source. [C:generalization] [O:slow-feedback] [P:1]'});},
   finish(){this.emit({type:'done'});this.controller?.close();this.controller=null;}};
  (window as any).__citationQA=fixture;
  window.fetch=async(resource,init)=>{
   const address=typeof resource==='string'?resource:resource instanceof URL?resource.href:resource.url;
   if(new URL(address,location.origin).pathname!=='/api/observatory')return original(resource,init);
   if((init?.method??'GET')==='GET')return Response.json({enabled:true,requiresAccessCode:true});
   fixture.requests.push(JSON.parse(String(init?.body)));
   const body=new ReadableStream<Uint8Array>({start(controller){fixture.controller=controller;
    fixture.emit({type:'meta',provider:'fixture',model:'fixture',sources:[{id:'R:goal-misgeneralization',title:'Goal Misgeneralization',researchId:'goal-misgeneralization'},{id:'C:generalization',title:'Generalization',claimId:'generalization'},{id:'O:slow-feedback',title:'Slow feedback',objectionId:'slow-feedback'},{id:'P:1',title:'External reference',url:'https://example.org/source'}]});
    fixture.emit({type:'delta',text:'# A test is only a beginning\n\nTraining success can fail to transfer. [R:goal-misgeneralization]'});
    init?.signal?.addEventListener('abort',()=>{fixture.cancelled=true;fixture.controller=null;controller.error(new DOMException('Stopped','AbortError'));},{once:true});
   }});return new Response(body,{headers:{'content-type':'application/x-ndjson'}});
  };
 });
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(url.href);
 await page.getByLabel('Host’s access code').fill('local-fixture');await page.getByLabel('Your question or objection').fill('How can I check the evidence?');
 const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
 await page.getByRole('button',{name:'Send to the guide'}).click();
 const citation=page.locator('.ob-guide-citation').first();await citation.waitFor();await citation.focus();await page.keyboard.press('Enter');
 const dialog=page.getByRole('dialog');await dialog.waitFor();assert.equal(new URL(page.url()).hash,'#/guide');
 assert.equal(await dialog.getByRole('button',{name:'Close source'}).evaluate(el=>document.activeElement===el),true);
 assert(await dialog.getByRole('heading',{name:'What it doesn’t establish',exact:true}).isVisible());
 await page.evaluate(()=>(window as any).__citationQA.append());
 assert.equal(await dialog.getByRole('button',{name:'Close source'}).evaluate(el=>document.activeElement===el),true,'Incoming text cannot steal dialog focus');
 await page.screenshot({path:`${out}/source-${width}.jpg`,type:'jpeg',quality:72});
 const geometry=await dialog.evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth};});
 assert(geometry.x>=0&&geometry.y>=0&&geometry.right<=width&&geometry.bottom<=844);assert(geometry.scrollWidth<=geometry.clientWidth+1);
 const full=dialog.getByRole('link',{name:'Full context in a new tab'});assert.equal(await full.getAttribute('target'),'_blank');assert.equal(await full.getAttribute('rel'),'noopener noreferrer');
 await dialog.locator('summary').filter({hasText:'Explore the visual explanation'}).click();await dialog.locator('[data-source-visual="ready"]').waitFor();
 assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 assert.equal(await citation.evaluate(el=>document.activeElement===el),true,'Escape restores exact citation focus');
 assert(await page.getByText(/This arrived while you inspected/).isVisible());
 assert.equal(await page.evaluate(()=>(window as any).__citationQA.requests.length),1);
 const previewLibrary=page.locator('.ob-guide-assistant .ob-source-peek-library').first();assert.equal(await previewLibrary.getAttribute('target'),'_blank');assert.equal(await previewLibrary.getAttribute('rel'),'noopener noreferrer');
 await page.evaluate(()=>(window as any).__citationQA.finish());
 await page.getByRole('button',{name:'Stop',exact:true}).waitFor({state:'hidden'});
 for(const number of [2,3]){const link=page.locator('.ob-guide-citation').nth(number-1);await link.click();await dialog.waitFor();assert(await dialog.locator('.ob-guide-source-limit').isVisible());await dialog.getByRole('button',{name:'Close source'}).click();await dialog.waitFor({state:'hidden'});assert.equal(await link.evaluate(el=>document.activeElement===el),true);}
 const external=page.locator('.ob-guide-citation').nth(3);await external.click();await dialog.waitFor();assert(await dialog.getByText(/There isn’t a local summary/).isVisible());assert.equal(await dialog.getByRole('link',{name:/Original source/}).getAttribute('href'),'https://example.org/source');await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 const supplied=page.locator('.ob-guide-assistant').first().locator('summary').filter({hasText:'Source material supplied to this answer'});await supplied.click();const suppliedCitation=page.locator('.ob-guide-assistant').first().locator('details').first().getByRole('link',{name:'Goal Misgeneralization',exact:true});await suppliedCitation.click();await dialog.waitFor();await page.keyboard.press('Escape');assert.equal(await suppliedCitation.evaluate(el=>document.activeElement===el),true);
 await page.getByLabel('Your question or objection').fill('A follow-up after checking.');await page.getByRole('button',{name:'Send to the guide'}).click();await page.locator('.ob-guide-assistant').nth(1).waitFor();
 assert.equal(await page.evaluate(()=>(window as any).__citationQA.requests[1].messages.length),3,'Completed earlier answer remains in follow-up');
 const second=page.locator('.ob-guide-assistant').nth(1).locator('.ob-guide-citation').first();await second.click();await dialog.getByRole('button',{name:'Stop answering'}).click();await dialog.getByText('Your conversation is still here.',{exact:true}).waitFor();
 assert.equal(await dialog.getByRole('button',{name:'Close source'}).evaluate(el=>document.activeElement===el),true,'Stop cannot drop focus');
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert(await page.getByText('This answer stopped before it was finished.',{exact:true}).isVisible());
 assert.equal(await page.getByLabel('Your question or objection').inputValue(),'A follow-up after checking.');
 assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 // Leaving still deliberately clears the ephemeral conversation and code.
 await page.goto(url.href.replace('#/guide','#/sources'));await page.getByRole('heading',{level:1}).waitFor();await page.goto(url.href);await page.getByLabel('Host’s access code').waitFor();assert.equal(await page.locator('.ob-guide-message').count(),0);assert.equal(await page.getByLabel('Host’s access code').inputValue(),'');
 checks.push({width,geometry,dialogFocus:true,streamContinues:true,requestCount:2,followUpHistory:3,noStorageWrites:true,leavingClears:true,errors,blocked});await context.close();
}await writeFile(`${out}/receipt.json`,JSON.stringify({transport:'Local controlled stream; zero paid/provider requests',checks},null,2));console.log(JSON.stringify({passed:checks.length}));}finally{await browser.close();}
