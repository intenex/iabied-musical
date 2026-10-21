/** Manual local regression; no hosted job, provider call, install, or app-data write. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const allowed=new URL(base);
assert.ok(['127.0.0.1','localhost','::1'].includes(allowed.hostname),'Local QA only');
const output=process.env.OBSERVATORY_QA_OUT??new URL('../../out/observatory-qa/twentyfirst-research-independent/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context=await browser.newContext({viewport:{width:1440,height:1000}});
const external:string[]=[],writes:string[]=[],errors:string[]=[],checks:string[]=[];
const measurements:unknown[]=[];
const cases=[
  {id:'hugging-face-agent-intrusion',source:'https://huggingface.co/blog/agent-intrusion-technical-timeline'},
  {id:'openai-research-cluster',source:'https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf'},
  {id:'replit-production-deletion',source:'https://www.saastr.com/replits-new-release-address-most-of-the-challenges-we-hit-vibe-coding-but-is-prosumer-vibe-coding-really-ready-for-commercial-apps-yet/'},
  {id:'rathbun-reputational-attack',source:'https://theshamblog.com/an-ai-agent-published-a-hit-piece-on-me/'},
];
await context.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==allowed.origin){external.push(request.url());return route.abort();}
  if(request.method()!=='GET'){writes.push(`${request.method()} ${request.url()}`);return route.abort();}
  if(url.pathname.startsWith('/api/'))return route.fulfill({json:{enabled:false,availableProviders:[],requiresAccessCode:true}});
  return route.continue();
});
const page=await context.newPage();page.setDefaultTimeout(12000);
page.on('pageerror',error=>errors.push(error.message));
const featured=page.locator('.ie-featured'),picker=page.getByRole('combobox',{name:'Choose a real incident',exact:true});
const buttons=featured.getByRole('group',{name:'Inspect part of this incident'}).getByRole('button');
const entranceState=()=>featured.evaluate(el=>({
  id:el.getAttribute('data-incident'),lens:el.getAttribute('data-lens'),
  assignment:getComputedStyle(el.querySelector('.ie-assigned-space>span')!).opacity,
  route:getComputedStyle(el.querySelector('.ie-route')!).opacity,
  impact:getComputedStyle(el.querySelector('.ie-impact-effect')!).opacity,
  active:[...el.querySelectorAll('.ie-object[data-active=true]')].map(x=>x.className),
  current:el.querySelector('.ie-current')!.textContent,
}));
try{
  await page.goto(`${base}#/research`);await featured.waitFor();
  const firstViewport:{width:number;sceneBottom:number;controlsBottom:number}[]=[];
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});await page.evaluate(()=>window.scrollTo(0,0));
    const initial=await featured.evaluate(el=>({sceneBottom:el.querySelector('.ie-scene')!.getBoundingClientRect().bottom,controlsBottom:el.querySelector('.ie-lenses')!.getBoundingClientRect().bottom}));
    firstViewport.push({width,...initial});measurements.push({kind:'first-viewport',width,...initial});
    await page.screenshot({path:`${output}/${width}-initial-access.png`});
  }
  console.log(JSON.stringify({firstViewport}));
  await page.setViewportSize({width:1440,height:1000});
  const storageBefore=await page.evaluate(()=>JSON.stringify({local:Object.entries(localStorage),session:Object.entries(sessionStorage)}));
  for(const [index,item] of cases.entries()){
    await picker.selectOption(item.id);
    assert.equal(await featured.getAttribute('data-lens'),'1','New case starts with its access explanation');
    let previous='';
    for(let lens=0;lens<3;lens++){
      await buttons.nth(lens).focus();await page.keyboard.press(lens===1?'Enter':'Space');
      await page.waitForFunction(n=>document.querySelector('.ie-featured')?.getAttribute('data-lens')===String(n),lens);
      await page.waitForFunction(n=>{
        const el=document.querySelector('.ie-featured')!;
        return Math.abs(Number(getComputedStyle(el.querySelector('.ie-assigned-space>span')!).opacity)-(n===0?1:0))<.001&&Math.abs(Number(getComputedStyle(el.querySelector('.ie-impact-effect')!).opacity)-(n===2?1:0))<.001&&Math.abs(Number(getComputedStyle(el.querySelector('.ie-route')!).opacity)-(n===0?.12:1))<.001;
      },lens,{timeout:8000});
      const state=await entranceState();
      assert.equal(state.id,item.id);assert.equal(state.lens,String(lens));assert.notEqual(state.current,previous);previous=state.current??'';
      assert.equal(await buttons.nth(lens).getAttribute('aria-pressed'),'true');
      assert.ok(Math.abs(Number(state.assignment)-(lens===0?1:0))<.001,'Task exposes the assigned enclosure');
      assert.ok(Math.abs(Number(state.impact)-(lens===2?1:0))<.001,'Impact reveals the case-specific consequence object');
      assert.ok(Math.abs(Number(state.route)-(lens===0?.12:1))<.001,'Access exposes the route beyond the task');
      measurements.push({kind:'stage',...state});
    }
    await featured.locator('.ie-evidence summary').focus();await page.keyboard.press('Enter');
    assert.equal(await featured.locator('.ie-evidence details').getAttribute('open'),'');
    assert.equal(await featured.locator('.ie-evidence details a').getAttribute('href'),item.source);
    if(item.id==='openai-research-cluster')assert.match(await featured.locator('.ie-evidence details').innerText(),/separate run.*not a preceding step/is);
    await page.keyboard.press('Tab');
    assert.equal(await featured.locator('.ie-evidence details a').evaluate(el=>el===document.activeElement),true,'Tab reaches primary source after disclosure');
    await featured.locator('.ie-evidence summary').press('Space');
    await featured.locator('.ie-dossier').click();
    assert.ok(page.url().endsWith(`#/research/${item.id}`));await page.locator('.ob-dossier h1').waitFor();
    assert.equal(await page.locator('.ob-original .ob-button').getAttribute('href'),item.source);
    if(index<2)await page.getByRole('link',{name:'← The research collection',exact:true}).click();else await page.goBack();
    await featured.waitFor();
    await page.waitForFunction(()=>document.activeElement?.classList.contains('ie-dossier'));
    assert.equal(await picker.inputValue(),item.id);assert.equal(await featured.getAttribute('data-lens'),'2');
    const returnGeometry=await featured.locator('.ie-dossier').evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight,scrollY};});
    measurements.push({kind:'return',id:item.id,...returnGeometry});
    assert.ok(returnGeometry.top>=-1&&returnGeometry.bottom<=returnGeometry.height+1,`Return focus is visible: ${JSON.stringify(returnGeometry)}`);
  }
  checks.push('All four cases: keyboard stage buttons, changing assignment/route/consequence objects, source disclosure and exact dossier route; case + impact stage survive link return and browser Back with visible link focus');
  // Native popup key routing is verified in the connected CUA browser. macOS
  // headless Chromium does not reliably route keys into its OS popup surface.
  await picker.selectOption(cases[1].id);await picker.focus();
  await page.keyboard.press('Tab');assert.equal(await buttons.nth(0).evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Tab');assert.equal(await buttons.nth(1).evaluate(el=>el===document.activeElement),true);
  checks.push('Native picker selects each case; keyboard focus follows picker → task → access (native popup selection independently verified in CUA)');
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===1440?1000:844});
    for(const [index,item] of cases.entries()){
      await picker.selectOption(item.id);await buttons.nth(2).click();await page.waitForTimeout(500);await page.evaluate(()=>window.scrollTo(0,0));
      const layout=await featured.evaluate(el=>{
        const scene=el.querySelector('.ie-scene')!.getBoundingClientRect(),panel=el.getBoundingClientRect();
        return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,panel:{left:panel.left,right:panel.right,top:panel.top},scene:{top:scene.top,bottom:scene.bottom},buttons:[...el.querySelectorAll('.ie-lenses button')].map(x=>{const r=x.getBoundingClientRect();return {width:r.width,height:r.height};})};
      });
      assert.ok(layout.scrollWidth<=width+1,`${item.id} at ${width}px: no document overflow`);
      assert.ok(layout.panel.left>=0&&layout.panel.right<=width,`${item.id}: panel remains within viewport`);
      assert.ok(layout.buttons.every(x=>x.height>=44),'Stage touch targets are at least 44px tall');
      measurements.push({kind:'layout',id:item.id,width,...layout});
      if(index===0||width===390)await page.screenshot({path:`${output}/${width}-${item.id}.png`});
    }
  }
  checks.push('Desktop 1440px and phones 390/320px: all four cases fit horizontally; all stage touch targets ≥44px; saved representative viewport screenshots');
  assert.ok(firstViewport.every(x=>x.sceneBottom<=844&&x.controlsBottom<=844),`Initial default Hugging Face mechanism fits the first 844px: ${JSON.stringify(firstViewport)}`);
  checks.push('390/320px first 844px: whole default Hugging Face scene and controls visible');
  await page.emulateMedia({reducedMotion:'reduce'});
  await picker.selectOption(cases[2].id);await buttons.nth(0).click();await buttons.nth(2).click();
  const motion=await featured.evaluate(el=>[...el.querySelectorAll('*')].map(x=>({duration:getComputedStyle(x).transitionDuration,animation:getComputedStyle(x).animationName})).filter(x=>x.duration.split(',').some(y=>Number.parseFloat(y)>0)||x.animation!=='none'));
  assert.deepEqual(motion,[],'Reduced motion removes entrance transitions and animations');
  assert.equal(await page.evaluate(()=>JSON.stringify({local:Object.entries(localStorage),session:Object.entries(sessionStorage)})),storageBefore);
  checks.push('Reduced motion: no entrance transition/animation; actions leave local/session storage unchanged');
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  checks.push('No non-GET request or browser page error; external requests blocked and local API stubbed disabled');
  await writeFile(`${output}/entrance-browser.json`,JSON.stringify({base,checks,measurements,externalRequestsBlocked:external.length,errors,writes},null,2));
  console.log(JSON.stringify({checks,externalRequestsBlocked:external.length,output},null,2));
}catch(error){
  await page.screenshot({path:`${output}/entrance-browser-failure.png`});
  await writeFile(`${output}/entrance-browser-failure.json`,JSON.stringify({base,checks,measurements,errors,writes,error:String(error)},null,2));
  throw error;
}finally{await browser.close();}
