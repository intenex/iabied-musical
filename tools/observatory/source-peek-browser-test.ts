/** Manual citation-context regression. Isolated storage; no provider or external requests. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, type Locator, type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {ARGUMENT_CLAIMS} from '../../src/observatory/content.ts';
import {getStudy} from '../../src/observatory/research/index.ts';
import {evidenceLabel, evidenceExplanation} from '../../src/observatory/research-labels.ts';

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/source-peek';
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:'chromium', headless:true, args:[NO_APP_COPY]});
const checks: string[] = [], errors: string[] = [], unexpected: string[] = [];
const geometry: unknown[] = [];
async function inspectPhoneScene(peek:Locator, page:Page, width:number, label:string) {
  const replay=peek.locator('.ir-replay');
  if(!await replay.count()||width>390)return;
  const steps=replay.locator('.ir-steps button');
  for(let i=0;i<await steps.count();i++){
    await steps.nth(i).click();
    assert.equal(await replay.getAttribute('data-step'),String(i));
    const measured=await replay.evaluate(el=>({
      replay:{width:el.getBoundingClientRect().width},
      narrative:{width:el.querySelector('.ir-current p')!.getBoundingClientRect().width,font:parseFloat(getComputedStyle(el.querySelector('.ir-current p')!).fontSize)},
      steps:Array.from(el.querySelectorAll('.ir-steps button')).map(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,font:parseFloat(getComputedStyle(node).fontSize)})),
      zones:Array.from(el.querySelectorAll('.is-zone[data-active=true]')).map(node=>({width:node.getBoundingClientRect().width,scroll:node.scrollWidth,client:node.clientWidth})),
      objects:Array.from(el.querySelectorAll('.is-zone[data-active=true] :is(svg,.is-server,.is-document,.is-records,.ri-object)')).map(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height})),
      labels:Array.from(el.querySelectorAll('.is-zone[data-active=true] :is(.is-agent strong,.is-server>strong,.is-document>strong,.is-message-board span)')).map(node=>({font:parseFloat(getComputedStyle(node).fontSize)})),
    }));
    geometry.push({label,width,step:i,...measured});
    assert(measured.replay.width>=240,`${label}: preview needs a readable phone width`);
    assert(measured.narrative.width>=200&&measured.narrative.font>=14,`${label}: narrative must remain readable inside the nested card`);
    assert(measured.steps.every(s=>s.height>=44&&s.width>=200&&s.font>=12),`${label}: full-width readable step controls`);
    assert(measured.zones.length>0&&measured.zones.every(z=>z.width>=180&&z.scroll<=z.client+1),`${label}: active actor zone must fit without internal clipping`);
    assert(measured.objects.some(o=>o.width>=40&&o.height>=20),`${label}: the step retains an actual visual object`);
    assert(measured.labels.every(l=>l.font>=12),`${label}: actor and object labels must remain readable`);
    assert(await replay.locator('.ir-controls button').evaluateAll(els=>els.every(el=>el.getBoundingClientRect().height>=44)),`${label}: touch targets`);
  }
  await steps.first().click();
  const firstLink=peek.locator('.ob-source-peek-links a').first();
  assert.equal(await peek.locator('.ob-source-peek-scene').getAttribute('href'),await firstLink.getAttribute('href'),'Full scene and account links share the canonical research route');
  const next=replay.getByRole('button',{name:'Next →',exact:true});
  await next.focus();await page.keyboard.press('Enter');assert.equal(await replay.getAttribute('data-step'),'1','Keyboard transport changes the actual scene');
  await replay.getByRole('button',{name:'← Previous',exact:true}).click();
  checks.push(`${width}px ${label}: every incident step, internal geometry, readable labels, visual objects and keyboard transport`);
}
try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({viewport:{width, height:900}, reducedMotion:'reduce'});
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.pathname === '/api/observatory' && request.method() === 'GET') return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});
      if (request.method() !== 'GET' || url.pathname.startsWith('/api/') || url.origin !== new URL(base).origin) {
        unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
        return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    try {
      const claims = width === 1440 ? ARGUMENT_CLAIMS : ARGUMENT_CLAIMS.filter(c => ['testing-gap', 'alignment'].includes(c.id));
      for (const claim of claims) {
        await page.goto(`${base}#/map/${claim.id}`);
        await page.locator('.ac-evidence > summary').click();
        const peeks = page.locator('.ob-source-peek-study');
        for (let i = 0; i < await peeks.count(); i++) {
          const peek = peeks.nth(i), summary = peek.locator(':scope > summary');
          const href = await peek.locator('.ob-source-peek-links a').first().getAttribute('href');
          const study = getStudy(decodeURIComponent(href!.split('/research/')[1]));
          assert.ok(study);
          assert.ok((await summary.innerText()).includes(evidenceLabel(study)), `${study.id} uses its actual evidence setting`);
          assert.ok(await peek.locator('.ob-source-peek-signal').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 11));
          await summary.focus(); await summary.press('Enter');
          assert.notEqual(await peek.getAttribute('open'), null);
          await peek.locator('[data-source-visual="ready"]').waitFor();
          if (study.incident) assert.equal(await peek.locator('.ob-source-peek-setting').innerText(), evidenceExplanation(study));
          if(study.incident&&claim.id==='testing-gap')await inspectPhoneScene(peek,page,width,`map/${claim.id}/${study.id}`);
          assert.ok((await peek.locator('.ob-source-peek-credit').innerText()).includes(study.reviewedOn));
          assert.equal(await peek.locator('.ob-source-peek-links a').last().getAttribute('href'), study.source.url);
          assert.ok((await peek.locator('.ob-source-peek-boundary').innerText()).includes(study.limitation));
          assert.ok((await page.evaluate(() => [document.body.scrollWidth, document.documentElement.scrollWidth])).every(x => x <= width + 1));
          if (claim.id === 'testing-gap' && i === 0) await peek.screenshot({path:`${output}/incident-context-${width}.jpg`,type:'jpeg',quality:86});
          await summary.press('Enter');
          assert.equal(await peek.getAttribute('open'), null);
          checks.push(`${width}px ${claim.id}/${study.id}: setting, source, limit, review date, keyboard and fit`);
        }
      }
      await page.goto(`${base}#/objections/layered-control`);
      const objection=page.locator('#ob-objection-layered-control');
      await objection.locator('.ob-objection-body').waitFor();
      if(await objection.locator('.os-discussion>summary').count())await objection.locator('.os-discussion>summary').click();
      await objection.locator('.ob-source-peek').waitFor();
      const incidentPeeks=objection.locator('.ob-source-peek-study').filter({has:page.locator('.ob-source-peek-scene')});
      assert(await incidentPeeks.count()>0,'Layered-control keeps an incident preview alongside the controlled study');
      for(let i=0;i<await incidentPeeks.count();i++){
        const peek=incidentPeeks.nth(i);await peek.locator(':scope>summary').click();
        await peek.locator('.ir-replay').waitFor();
        await inspectPhoneScene(peek,page,width,`objections/layered-control/incident-${i+1}`);
        if(i===0)await peek.locator('.ir-replay').screenshot({path:`${output}/objection-scene-${width}.jpg`,type:'jpeg',quality:86});
        await peek.locator(':scope>summary').click();
      }
      if(width===390){
        const peek=incidentPeeks.first();await peek.locator(':scope>summary').click();
        const replay=peek.locator('.ir-replay');await page.emulateMedia({reducedMotion:'no-preference'});
        await replay.getByRole('button',{name:'Play the sequence',exact:true}).click();
        await replay.locator('.is-mechanism[data-moving=true]').waitFor();
        await page.waitForTimeout(6300);
        assert.equal(await replay.getAttribute('data-step'),'1','The compact visual actually advances during playback');
        await replay.locator('.ir-evidence>summary').click();
        await replay.locator('.is-mechanism[data-moving=false]').waitFor();
        await page.waitForTimeout(200);assert.equal(await replay.getAttribute('data-step'),'1','Inspecting evidence pauses the scene');
        await page.emulateMedia({reducedMotion:'reduce'});await peek.locator(':scope>summary').click();
        checks.push('390px compact scene: actual motion advances the sequence and evidence inspection pauses it');
      }
      if(width===320){
        const peek=incidentPeeks.first();await peek.locator(':scope>summary').click();
        const route=await peek.locator('.ob-source-peek-scene').getAttribute('href');
        await peek.locator('.ob-source-peek-scene').click();await page.locator('.ir-facts').waitFor();
        assert(page.url().endsWith(route!), 'The full scene link opens the intended account');
        checks.push('320px full incident scene route retains the complete access and impact disclosure');
      }
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [], 'Reading source previews creates no notebook or progress record');
    } finally {await context.close();}
  }
  assert.deepEqual(errors, []); assert.deepEqual(unexpected, []);
  console.log(`Source preview context: ${checks.length} checks passed.`);
} catch (error) {
  await writeFile(`${output}/failure.json`, JSON.stringify({error:String(error), checks, errors, unexpected}, null, 2));
  throw error;
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify({checks, geometry, errors, unexpected}, null, 2));
  await browser.close();
}
