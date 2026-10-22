/** Manual local regression: isolated browser, no provider calls or persistent profile. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {getStudy} from '../../src/observatory/research/index.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin;
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'Local QA only');
const out=process.env.INCIDENT_PLAIN_QA_OUT??'out/observatory-qa/twentyfifth-research-audit';
const study=getStudy('cline-release-compromise')!;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],requests:string[]=[];
const measurements:unknown[]=[];
try {
  for(const width of [1440,390,320]) {
    const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==origin||request.method()!=='GET'||/(^|\/)api(\/|$)/.test(url.pathname)) {
        requests.push(`${request.method()} ${url.origin}${url.pathname}`);return route.abort();
      }
      return route.continue();
    });
    await context.routeWebSocket('**/*',socket=>socket.close());
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${base}#/research/${study.id}`);
    const replay=page.locator('.ir-replay'),mechanism=replay.locator('.is-mechanism');
    await replay.waitFor();
    const storage=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
    assert.equal(await replay.locator('.ir-steps>button').count(),4);
    assert.equal(await replay.locator('.ri-technical[open]').count(),0);
    assert.match(await page.locator('.ob-dossier-takeaway').innerText(),/secret code used to publish software/);
    assert.equal(await page.locator('.ob-original a.ob-button').getAttribute('href'),study.source.url);
    await page.screenshot({path:`${out}/after-cline-first-${width}.jpg`,type:'jpeg',quality:78});
    for(let step=0;step<4;step++) {
      await replay.locator('.ir-steps>button').nth(step).click();
      assert.equal(await mechanism.getAttribute('data-phase'),String(step));
      assert.equal(await replay.locator('.ir-current p').innerText(),study.incident!.sequence[step].detail);
      assert.equal(await replay.locator('.ri-handoff').getAttribute('data-exposed'),String(step>=1));
      assert.equal(await replay.locator('.ri-handoff').getAttribute('data-removed'),String(step>=2));
      assert.equal(await replay.locator('.ri-job-removed').count(),step>=2?1:0);
      assert.equal(await replay.locator('.ri-delivery').getAttribute('data-extra'),String(step===3));
      assert.equal(await replay.locator('.ri-report-command').count(),1,'Report and command objects persist through every step');
      assert.equal(await replay.locator('.ri-cache-object,.ri-job-object,.ri-key-object').count(),3,'Files, publishing job and key remain the same causal objects');
      assert.match(await replay.locator('.ri-key-meaning').innerText(),/secret code that authorizes a software release/);
      if(width<600)await replay.locator('.ir-controls').scrollIntoViewIfNeeded();
      const layout=await replay.evaluate(element=>{
        const active=element.querySelector('.is-zone[data-active=true]')!.getBoundingClientRect();
        const controls=element.querySelector('.ir-controls')!.getBoundingClientRect();
        return {scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,
          activeVisible:Math.max(0,Math.min(innerHeight,active.bottom)-Math.max(0,active.top)),activeHeight:active.height,
          controls:{top:controls.top,bottom:controls.bottom},
          buttons:[...element.querySelectorAll('.ir-controls button')].map(button=>button.getBoundingClientRect().height)};
      });
      assert(layout.scrollWidth<=width+1,'No page overflow');
      assert(layout.buttons.every(height=>height>=43),'Transport keeps touch-sized targets');
      if(width<600) {
        assert(layout.activeVisible>=Math.min(layout.activeHeight*.5,150),`Current causal object remains visible with transport: ${JSON.stringify({width,step,...layout})}`);
        assert(layout.controls.top>=0&&layout.controls.bottom<=845,'Entire transport remains in the phone viewport');
      }
      measurements.push({width,step,...layout});
      const animations=await mechanism.evaluate(element=>[...element.querySelectorAll('*')].filter(child=>getComputedStyle(child).animationName!=='none').map(child=>child.className));
      assert.deepEqual(animations,[],'Reduced motion removes scene animation');
      await mechanism.screenshot({path:`${out}/after-cline-step${step+1}-${width}.jpg`,type:'jpeg',quality:80});
      // Inspecting evidence deliberately scrolls below the scene, so verify the
      // transport geometry before that separate reading action.
      const evidence=replay.locator('.ir-evidence');
      await evidence.locator('summary').click();
      assert((await evidence.locator('a').count())>0,'Every renamed step still resolves its primary evidence');
      const hrefs=await evidence.locator('a').evaluateAll(links=>links.map(link=>(link as HTMLAnchorElement).href));
      assert(hrefs.every(href=>['cline.bot','github.com','adnanthekhan.com'].includes(new URL(href).hostname)));
      if(step===0)assert.match(await evidence.innerText(),/mirror test.*distinct events/s);
      if(step===3)assert.match(await evidence.innerText(),/legitimate.*does not describe malware/s);
      await evidence.locator('summary').click();
    }
    const technical=replay.locator('.ri-technical');
    await technical.locator('summary').focus();await page.keyboard.press('Enter');
    assert.equal(await technical.getAttribute('open'),'');
    assert.match(await technical.innerText(),/Existing entries could not be edited/);
    assert.match(await technical.innerText(),/npm publish token.*secret code authorizing releases/);
    assert.match(await technical.innerText(),/CLI means command-line interface/);
    await page.keyboard.press('Space');assert.equal(await technical.getAttribute('open'),null);
    assert.equal(await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),storage);
    checks.push(`${width}px: four step/object states; primary source for each step; keyboard technical disclosure; no overflow, reduced-motion animation or storage changes`);
    await context.close();
  }
  const motion=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference',serviceWorkers:'block'});
  await motion.route('**/*',route=>{const request=route.request(),url=new URL(request.url());return url.origin!==origin||request.method()!=='GET'||/(^|\/)api(\/|$)/.test(url.pathname)?route.abort():route.continue();});
  await motion.routeWebSocket('**/*',socket=>socket.close());
  const page=await motion.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${base}#/research/${study.id}`);const replay=page.locator('.ir-replay');await replay.waitFor();
  await replay.getByRole('button',{name:'Play the sequence',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.ir-replay')?.getAttribute('data-step')==='1',{}, {timeout:12000});
  await replay.getByRole('button',{name:'Pause replay',exact:true}).click();
  assert.equal(await replay.getAttribute('data-moving'),'false');
  assert.equal(await replay.locator('.ri-handoff').getAttribute('data-exposed'),'true');
  await replay.locator('.is-mechanism').screenshot({path:`${out}/after-cline-motion-paused-1440.jpg`,type:'jpeg',quality:80});
  checks.push('Motion enabled: play advances into the file → publishing job → key state; explicit pause holds that state');
  for(const selector of ['.ri-technical','.ir-evidence','.ir-facts']){
    await replay.locator('.ir-steps>button').first().click();
    await replay.getByRole('button',{name:'Play the sequence',exact:true}).click();
    const disclosure=replay.locator(selector);
    await disclosure.locator('summary').focus();await page.keyboard.press('Enter');
    await replay.getByRole('button',{name:'Play the sequence',exact:true}).waitFor();
    const frozen=await replay.getAttribute('data-step');
    await page.waitForTimeout(6200);
    assert.equal(await replay.getAttribute('data-step'),frozen,`${selector} pauses while reading`);
    await disclosure.locator('summary').click();
    assert.equal(await replay.getByRole('button',{name:'Pause replay',exact:true}).count(),0,'Closing a disclosure does not resume automatically');
  }
  checks.push('Technical names, primary evidence and access facts each pause replay; reading holds the current step and closing does not resume');
  await motion.close();assert.deepEqual(errors,[]);
  await writeFile(`${out}/cline-plain-browser.json`,JSON.stringify({base,checks,measurements,blockedRequests:requests,errors},null,2));
  console.log(JSON.stringify({checks,errors,out},null,2));
} finally {await browser.close();}
