/** Manual local QA for the authored Future workbench. Uses an isolated Chromium context and synthetic letters. */
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {getStudy} from '../../src/observatory/research/index.ts';
const base=new URL('../../out/observatory-qa/ninth-future',import.meta.url).pathname;
const appUrl=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').replace(/\/?$/,'/');
await mkdir(base,{recursive:true});
const states=['111','110','101','100','011','010','001','000'];
const ids=['oversight','benefits','cooperation'];
const sourceIds=[['weak-to-strong','alignment-faking'],['ai-benefits-productivity','ai-open-models'],['verification-mechanisms','international-safety-2026']];
const labels=[['Safeguards survive independent tests','Confidence runs ahead of evidence'],['Benefits are broadly accessible','Benefits and power concentrate'],['Claims can be checked','Promises carry little consequence']];
const hash=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex');
const result:any={viewports:[],states:[],phoneDetails:[],keyboard:{},privacy:{},reducedMotion:{}};
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
try {
 for(const width of [1440,390,320]) {
  const context=await browser.newContext({viewport:{width,height:width===1440?1050:844},deviceScaleFactor:1,acceptDownloads:true});
  await context.route('**/*',route=>{const request=route.request();return ['fetch','xhr'].includes(request.resourceType())||new URL(request.url()).pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())?route.abort('blockedbyclient'):route.continue();});
  const page=await context.newPage(); const errors:string[]=[];const requests:any[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>requests.push({url:r.url(),method:r.method(),body:r.postData()}));
  await page.goto(`${appUrl}#/future`);await page.locator('.fw-horizon').waitFor();await page.evaluate(()=>document.fonts.ready);
  const before=await page.evaluate(()=>JSON.stringify({...localStorage}));requests.length=0;
  const byDistrict=ids.map(()=>[new Set<string>(),new Set<string>()]);const worldHashes=new Set<string>();const titles=new Set<string>();
  for(const state of states) {
   for(let i=0;i<3;i++){await page.locator('.fw-lens').nth(i).click();await page.locator('.fw-choices button').nth(state[i]==='1'?0:1).click();}
   await page.locator('.fw-lens').first().click();
   assert.equal(await page.locator('.fw-workbench').getAttribute('data-world'),state);
   await page.evaluate(()=>document.querySelector('.fw-lenses')?.scrollIntoView({block:'start'}));await page.waitForTimeout(330);
   const dom=await page.evaluate(()=>({world:document.querySelector('.fw-horizon')!.outerHTML,districts:[...document.querySelectorAll('.fw-district')].map(e=>({id:e.classList.contains('fw-oversight')?'oversight':e.classList.contains('fw-benefits')?'benefits':'cooperation',html:e.outerHTML})),title:document.querySelector('.fw-world-caption h3')!.textContent}));
   worldHashes.add(hash(dom.world));titles.add(dom.title!);
   for(let i=0;i<3;i++)byDistrict[i][Number(state[i])].add(hash(dom.districts.find(item=>item.id===ids[i])!.html));
   if(width===1440){const png=await page.locator('.fw-world').screenshot({path:`${base}/world-${state}-1440.png`});result.states.push({state,title:dom.title,svgHash:hash(dom.world),pixelHash:hash(png)});}
  }
  assert.equal(worldHashes.size,8);assert.equal(titles.size,8);
  for(let i=0;i<3;i++){assert.equal(byDistrict[i][0].size,1);assert.equal(byDistrict[i][1].size,1);assert.notEqual([...byDistrict[i][0]][0],[...byDistrict[i][1]][0]);}
  if(width<760)for(let i=0;i<3;i++)for(const value of [true,false]){
   await page.locator('.fw-lens').nth(i).click();await page.locator('.fw-choices button').nth(value?0:1).click();
   await page.evaluate(()=>document.querySelector('.fw-lenses')?.scrollIntoView({block:'start'}));await page.waitForTimeout(330);
   const geometry=await page.evaluate(()=>{return {lens:document.querySelector('.fw-lenses')!.getBoundingClientRect().toJSON(),scene:document.querySelector('.fw-world')!.getBoundingClientRect().toJSON(),choices:document.querySelector('.fw-choices')!.getBoundingClientRect().toJSON(),consequence:document.querySelector('.fw-consequence')!.getBoundingClientRect().toJSON(),choiceFont:parseFloat(getComputedStyle(document.querySelector('.fw-choices button')!).fontSize),consequenceFont:parseFloat(getComputedStyle(document.querySelector('.fw-consequence p')!).fontSize),boundaryFont:parseFloat(getComputedStyle(document.querySelector('.fw-footnote p')!).fontSize),statusFont:parseFloat(getComputedStyle(document.querySelector('.fw-lens small')!).fontSize),scrollWidth:document.documentElement.scrollWidth};});
   assert.ok(geometry.consequence.bottom<=844,`${width} ${ids[i]} ${value}: consequence bottom ${geometry.consequence.bottom}`);
   assert.ok(geometry.choiceFont>=13);assert.ok(geometry.consequenceFont>=13);assert.ok(geometry.boundaryFont>=12);assert.ok(geometry.statusFont>=11);assert.equal(geometry.scrollWidth,width);
   await page.screenshot({path:`${base}/detail-${ids[i]}-${value?'held':'thin'}-${width}.png`});
   await page.locator('.fw-evidence summary').click();assert.equal(await page.locator('.fw-evidence a').getAttribute('href'),`#/research/${sourceIds[i][value?0:1]}`);await page.locator('.fw-evidence summary').click();
   result.phoneDetails.push({width,condition:ids[i],value,geometry});
  }
  assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),before,'Browsing must not change stored notebook or learning state');
  assert.deepEqual(requests,[],'Changing conditions, detail lenses, and evidence boundaries makes no network requests');
  await page.locator('.fw-lens').first().focus();await page.keyboard.press('Space');assert.equal(await page.locator('.fw-lens').first().getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Tab');await page.keyboard.press('Enter');assert.equal(await page.locator('.fw-lens').nth(1).getAttribute('aria-pressed'),'true');
  await page.locator('.fw-choices button').nth(1).focus();await page.keyboard.press('Space');assert.equal(await page.locator('.fw-choices button').nth(1).getAttribute('aria-pressed'),'true');assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'●Benefits and power concentrate');
  await page.locator('.fw-choices button').first().focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.fw-choices button').first().getAttribute('aria-pressed'),'true');
  result.keyboard[width]='Native Tab, Enter, and Space select lenses and conditions while retaining control focus';
  if(width<760){await page.locator('.fw-overview').click();assert.ok(await page.locator('.fw-horizon').evaluate(e=>e.classList.contains('is-overview')));await page.locator('.fw-world').screenshot({path:`${base}/overview-${width}.png`});await page.locator('.fw-lens').first().click();assert.equal(await page.locator('.fw-horizon').evaluate(e=>e.classList.contains('is-overview')),false);}
  for(let i=0;i<3;i++){await page.locator('.fw-lens').nth(i).click();await page.locator('.fw-choices button').nth(i===1?0:1).click();}
  await page.locator('.fw-hero-link').click();assert.equal(new URL(page.url()).hash,'#/future');assert.equal(await page.evaluate(()=>document.activeElement?.id),'future-letter-title');
  await page.locator('#future-recipient').fill('QA future reader');await page.locator('#future-letter').fill('Synthetic private letter. I hope we keep the freedom to ask questions.');
  assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),before,'Writing a draft must not save it automatically');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('.ob-future-paper').getByRole('button',{name:'Export text'}).click()]);await download.saveAs(`${base}/letter-${width}.txt`);
  const exported=await readFile(`${base}/letter-${width}.txt`,'utf8');for(let i=0;i<3;i++){assert.ok(exported.includes(`• ${labels[i][i===1?0:1]}`));assert.ok(!exported.includes(`• ${labels[i][i===1?1:0]}`));assert.ok(exported.includes(getStudy(sourceIds[i][i===1?0:1])!.source.url));assert.ok(!exported.includes(getStudy(sourceIds[i][i===1?1:0])!.source.url));}assert.ok(exported.includes('QA future reader'));assert.ok(exported.includes('not a forecast'));
  await page.locator('.ob-future-paper').getByRole('button',{name:'Save to Field Notes'}).click();const saved=await page.evaluate(()=>JSON.stringify({...localStorage}));assert.notEqual(saved,before);assert.ok(saved.includes('Synthetic private letter'));
  await page.locator('.ob-future-paper').getByRole('button',{name:'Clear this letter draft'}).click();assert.equal(await page.locator('#future-letter').inputValue(),'');assert.equal(await page.locator('.fw-workbench').getAttribute('data-world'),'010');
  assert.equal(errors.length,0);result.viewports.push({width,independentDistricts:3,uniqueWorlds:worldHashes.size,uniqueTitles:titles.size,errors});result.privacy[width]={browsingStorageUnchanged:true,browsingRequests:requests.length,unsavedDraftStaysUnsaved:true,explicitSaveAndExactConditionsExport:true};
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${base}/final-${width}.png`,fullPage:true});
  await context.close();
 }
 const reduced=await browser.newContext({viewport:{width:320,height:844},reducedMotion:'reduce'});await reduced.route('**/*',route=>{const request=route.request();return ['fetch','xhr'].includes(request.resourceType())||new URL(request.url()).pathname.startsWith('/api/')||!['GET','HEAD'].includes(request.method())?route.abort('blockedbyclient'):route.continue();});const page=await reduced.newPage();await page.goto(`${appUrl}#/future`);await page.locator('.fw-horizon').waitFor();await page.locator('.fw-lens').nth(2).click();await page.locator('.fw-choices button').nth(1).click();await page.evaluate(()=>document.querySelector('.fw-lenses')?.scrollIntoView({block:'start'}));
 const motion=await page.evaluate(()=>({media:matchMedia('(prefers-reduced-motion: reduce)').matches,city:getComputedStyle(document.querySelector('.fw-city-content')!).transitionDuration,button:getComputedStyle(document.querySelector('.fw-choices button')!).transitionDuration,animations:document.querySelector('.fw-workbench')!.getAnimations({subtree:true}).length}));assert.ok(motion.media);assert.equal(motion.city,'0s');assert.equal(motion.button,'0s');assert.equal(motion.animations,0);result.reducedMotion=motion;await page.screenshot({path:`${base}/reduced-motion-320.png`});await reduced.close();
 assert.equal(new Set(result.states.map((x:any)=>x.pixelHash)).size,8);
 await writeFile(`${base}/results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,viewports:result.viewports,phoneDetailChecks:result.phoneDetails.length,privacy:result.privacy,reducedMotion:motion}));
}finally{await browser.close();}
