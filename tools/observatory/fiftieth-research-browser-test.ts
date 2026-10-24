/** Real authored-edge, inference-boundary, geometry and visit-state regression. No provider transport. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { NO_APP_COPY } from '../../render/browser.ts';
import { RESEARCH_STUDIES, getStudy } from '../../src/observatory/research/index.ts';
import { RESEARCH_CONNECTION_GRAPH as graph } from '../../src/observatory/research-connections-model.ts';
import { getResearchBridge } from '../../src/observatory/research-bridge-content.ts';
/** Exercise the native disclosure before interacting with its optional controls. */
async function openAtlasChooser(page: import('playwright-core').Page) {
  if (await page.locator('.rc-chooser').getAttribute('open') === null) {
    await page.locator('.rc-chooser > summary').click();
  }
}

const base = process.env.OBSERVATORY_QA_URL ?? 'http://127.0.0.1:5188/explore/';
const output = process.env.OBSERVATORY_QA_OUT ?? 'out/observatory-qa/fiftieth-research';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
const page = await context.newPage();
const errors:string[] = [], blocked:string[] = [], checks:string[] = [];
page.on('pageerror', error => errors.push(error.message));
await context.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(request.method()==='GET' && url.origin===new URL(base).origin && !url.pathname.includes('/api/')) return route.continue();
  blocked.push(`${request.method()} ${url.href}`);return route.abort();
});
await context.routeWebSocket('**/*',socket=>socket.close());
page.setDefaultTimeout(15_000);
const trace=page.locator('.rc-trace');
const storage=()=>page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
async function check(name:string,work:()=>Promise<void>){await work();checks.push(name);}
async function assertBounded(){
  const sourceId=await trace.getAttribute('data-trace-source'),destinationId=await trace.getAttribute('data-trace-destination');
  const study=getStudy(sourceId!)!;
  assert.equal(await trace.locator('.rc-finding-node p').innerText(),study.takeaway);
  assert.equal(await trace.getByRole('link',{name:'Original source',exact:false}).getAttribute('href'),study.source.url);
  const edge=graph.connections.find(edge=>edge.kind==='premise-relevance'
    ? edge.studyId===sourceId && edge.claimId===destinationId
    : edge.studyIds.includes(sourceId!) && edge.studyIds.includes(destinationId!));
  assert.ok(edge,'both named endpoints must have an authored edge');
  const bridge=getResearchBridge(edge)!;
  await trace.getByRole('button',{name:'Check the extra step',exact:true}).click();
  assert.equal(await trace.locator('.rc-inference-gap p').innerText(),bridge.inference);
  assert.equal(await trace.locator('.rc-finding-node p').innerText(),study.takeaway,'checking a leap keeps the finding attached');
  await trace.getByRole('button',{name:'Read the connection',exact:true}).click();
  assert.equal(await trace.locator('.rc-inference-gap p').innerText(),bridge.connection);
}
try{
  await page.goto(`${base}#/research/connections`);await trace.waitFor();
  const before=await storage();
  await check('every corpus study retains its actual bounded finding, original source and authored inference',async()=>{
    await openAtlasChooser(page);
    for(const study of RESEARCH_STUDIES){await page.getByLabel('Inspect a study').selectOption(study.id);await assertBounded();}
  });
  await check('all four visible premise neighbors name the actual study and reveal their distinct authored boundaries',async()=>{
    await openAtlasChooser(page);
    await page.getByLabel('Explore a premise').selectOption('generalization');
    const choices=await page.getByLabel('Follow one connection').locator('option').evaluateAll(els=>els.map(el=>(el as HTMLOptionElement).value));
    assert.equal(choices.length,4);
    for(const choice of choices){await page.getByLabel('Follow one connection').selectOption(choice);await assertBounded();}
  });
  await check('320/390/1440 keep chosen source, actual finding, question and controls together with readable type and measured edges',async()=>{
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:1000});
      await trace.getByRole('button',{name:'Check the extra step',exact:true}).click();
      await page.waitForTimeout(30);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const clip=await trace.locator('p,h2,h3,button,a,span').evaluateAll(els=>els.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.textContent));
      assert.deepEqual(clip,[]);
      const targets=await trace.locator('button,a,select').evaluateAll(els=>els.map(el=>({text:el.textContent,height:el.getBoundingClientRect().height})).filter(el=>el.height<43.9));
      assert.deepEqual(targets,[]);
      const activeArea=await trace.evaluate(el=>{
        const control=el.querySelector('.rc-trace-lenses')!.getBoundingClientRect(), hinge=el.querySelector('.rc-inference-gap')!.getBoundingClientRect();
        return {top:control.top,bottom:hinge.bottom,height:innerHeight};
      });
      assert.ok(activeArea.top>=0 && activeArea.bottom<=activeArea.height,'the control and changed hinge stay visible together; longer chains may scroll');
      const smallType=await trace.locator('p,h2,h3,button,a,span').evaluateAll(els=>els.filter(el=>parseFloat(getComputedStyle(el).fontSize)<12).map(el=>el.textContent));
      assert.deepEqual(smallType,[]);
      await page.waitForFunction(()=>document.querySelectorAll('.rc-lines [data-line-key]').length>0);
      const geometry=await page.locator('.rc-map-grid').evaluate(map=>{
        const active=map.querySelector<SVGGElement>('.rc-lines g[data-active=true]')!, path=active.querySelector<SVGPathElement>('path')!;
        const node=map.querySelector<HTMLElement>(`[data-connection-key="${active.dataset.lineKey}"] .rc-node`)!;
        const box=node.getBoundingClientRect(), area=map.getBoundingClientRect(), end=path.getPointAtLength(path.getTotalLength());
        const phone=innerWidth<=760, right=!!node.closest('.rc-lane-right');
        return{dx:Math.abs(end.x-((phone||right?box.left:box.right)-area.left)),dy:Math.abs(end.y-(box.top+box.height/2-area.top))};
      });
      assert.ok(geometry.dx<1 && geometry.dy<1,'line must meet the actual rendered entity');
      await trace.screenshot({path:`${output}/verified-inference-${width}.png`});
    }
  });
  await check('the longest known 320px incident comparison keeps the action and changed boundary visible without claiming the full chain fits',async()=>{
    await page.setViewportSize({width:320,height:844});
    await openAtlasChooser(page);
    await page.getByLabel('Inspect a study').selectOption('cline-release-compromise');
    await page.getByLabel('Follow one connection').selectOption('study:amazon-q-compromised-release');
    await trace.getByRole('button',{name:'Check the extra step',exact:true}).click();
    await page.waitForTimeout(30);
    const area=await trace.evaluate(el=>({top:el.querySelector('.rc-trace-lenses')!.getBoundingClientRect().top,bottom:el.querySelector('.rc-inference-gap')!.getBoundingClientRect().bottom,height:innerHeight}));
    assert.ok(area.top>=0 && area.bottom<=area.height);
    await page.screenshot({path:`${output}/long-incident-control-320.png`});
    await openAtlasChooser(page);
    await page.getByLabel('Explore a premise').selectOption('generalization');
  });
  await check('keyboard trace changes the exact relationship; full-study return restores its choice, boundary and originating link',async()=>{
    await page.setViewportSize({width:390,height:844});
    const choice=page.getByLabel('Follow one connection');await choice.focus();
    const options=await choice.locator('option').evaluateAll(els=>els.map(el=>(el as HTMLOptionElement).value));
    await choice.selectOption(options[1]);await trace.getByRole('button',{name:'Check the extra step',exact:true}).focus();await page.keyboard.press('Enter');
    const source=await trace.getAttribute('data-trace-source'),boundary=await trace.locator('.rc-inference-gap p').innerText();
    const link=trace.getByRole('link',{name:'Full study',exact:false});await link.focus();await page.keyboard.press('Enter');
    await page.locator('.ob-dossier').waitFor();await page.goBack();await trace.waitFor();
    await page.waitForFunction(()=>document.activeElement?.matches('.rc-trace-actions a[href^="#/research/"]'));
    assert.equal(await choice.inputValue(),options[1]);assert.equal(await trace.getAttribute('data-trace-source'),source);
    assert.equal(await trace.locator('.rc-inference-gap p').innerText(),boundary);assert.equal(await trace.getAttribute('data-trace-lens'),'inference');
    const explain=trace.getByRole('button',{name:'Why read them together?',exact:false});await explain.click();
    await page.locator('.rc-bridge-panel').waitFor();await page.getByRole('button',{name:'Back to this connection',exact:false}).click();
    await page.waitForFunction(()=>document.activeElement?.matches('.rc-explain-edge'));
    assert.ok(await page.locator('.rc-explain-edge:focus').count());
    assert.equal(await trace.getAttribute('data-trace-lens'),'inference');
  });
  await check('checking the extra step opens the actual editorial path and stops the trace at its named hinge while the finding stays anchored',async()=>{
    await trace.getByRole('button',{name:'Read the connection',exact:true}).click();
    const before=await trace.locator('.rc-finding-node').evaluate(el=>({text:el.textContent,top:(el as HTMLElement).offsetTop,height:el.getBoundingClientRect().height}));
    const association=await trace.locator('.rc-editorial-track').getAttribute('d');
    assert.equal(await trace.locator('.rc-hinge-stop').count(),0);
    await trace.getByRole('button',{name:'Check the extra step',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.rc-evidence-track')?.getAttribute('data-relationship-state')==='inference');
    const after=await trace.locator('.rc-finding-node').evaluate(el=>({text:el.textContent,top:(el as HTMLElement).offsetTop,height:el.getBoundingClientRect().height}));
    assert.deepEqual(after,before);
    assert.notEqual(await trace.locator('.rc-editorial-track').getAttribute('d'),association);
    assert.equal(await trace.locator('.rc-hinge-stop').count(),1);
    assert.equal(await trace.locator('.rc-editorial-remainder').count(),1);
    assert.equal(await trace.locator('.rc-inference-gap>div>span').innerText(),'What this connection does not establish');
    assert.ok((await trace.locator('.rc-hinge-name').innerText()).length>10);
    const stops=await trace.locator('.rc-evidence-track').evaluate(svg=>{
      const stop=svg.querySelector<SVGPathElement>('.rc-hinge-stop')!, route=svg.querySelector<SVGPathElement>('.rc-editorial-track')!;
      return Math.abs(route.getPointAtLength(route.getTotalLength()).y-stop.getPointAtLength(0).y)<1;
    });assert.ok(stops,'the highlighted editorial segment terminates at the actual hinge cap');
  });
  await check('motion is finite, reduced-motion static, and offscreen relationship traces do not animate',async()=>{
    await trace.scrollIntoViewIfNeeded();
    assert.equal(await trace.locator('.rc-chain-trace').evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await trace.locator('.rc-evidence-track').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await trace.getByRole('button',{name:'Read the connection',exact:true}).click();
    assert.equal(await trace.locator('.rc-chain-trace').evaluate(el=>getComputedStyle(el).animationIterationCount),'1');
    await page.waitForTimeout(1100);
    assert.equal(await trace.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0);
    await page.evaluate(()=>scrollTo(0,0));await page.waitForFunction(()=>document.querySelector('.rc-trace')?.getAttribute('data-in-view')==='false');
    assert.equal(await trace.locator('.rc-chain-trace').evaluate(el=>getComputedStyle(el).animationName),'none');
  });
  await check('exploring relationships does not write learning, notebook or session storage and makes no external/provider requests',async()=>{
    assert.deepEqual(await storage(),before);assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  });
  await writeFile(`${output}/focused-results.json`,JSON.stringify({base,checks,corpus:RESEARCH_STUDIES.length,errors,blocked},null,2));
  console.log(JSON.stringify({passed:checks.length,checks,errors,blocked},null,2));
}finally{await context.close();await browser.close();}
