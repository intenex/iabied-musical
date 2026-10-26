/** Manual, local Transformer QA. No hosted job, provider call or real browser profile.
 * PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/transformer-browser-test.ts
 */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Locator,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {attention as attentionCalculation,KEYS,TOKENS,VALUES,transformerTrace} from '../../src/observatory/neural/model.ts';
import {WORD_PATH_STAGE_MS,WORD_PATH_STAGE_COUNT} from '../../src/observatory/neural/transformer-word-path-model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin,out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtyfifth-transformer-build';
const result:{base:string;viewports:unknown[];grid:unknown[];blocked:unknown[];errors:string[];playback?:unknown}={base,viewports:[],grid:[],blocked:[],errors:[]};
const words=['opens','closes','blue','key'];
const format=(v:number)=>Math.abs(v)<.0005?'0.000':v.toFixed(3).replace('-','−');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY,'--force-color-profile=srgb']});
function close(actual:number[],expected:number[]){assert.equal(actual.length,expected.length);actual.forEach((v,i)=>assert(Math.abs(v-expected[i])<1e-12,`${v} differs from ${expected[i]}`));}
async function paint(page:Page){await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));}
async function openInstrument(page:Page){const exact=page.locator('.tf-exact');if(!await exact.evaluate(e=>(e as HTMLDetailsElement).open))await exact.locator(':scope > summary').click();}
async function geometry(page:Page,selector:string){return page.locator(selector).evaluate(e=>e.getBoundingClientRect().toJSON());}
async function visible(page:Page,selector:string){const box=await geometry(page,selector);assert(box.top>=-1&&box.bottom<=page.viewportSize()!.height+1,`${selector} outside viewport at station ${await page.locator('.tf-workbench').getAttribute('data-stage')}: ${JSON.stringify(box)}`);return box;}
async function coLocated(page:Page,selector:string,control:string){
  await paint(page);assert.equal(await page.locator('.tf-control-lens').getAttribute('data-lens'),control);
  const lens=await visible(page,'.tf-control-lens'),target=await visible(page,selector);
  assert(target.top>=lens.bottom-1,`${control} control obscured by its live mechanism: ${JSON.stringify({lens,target})}`);
  const containment=await page.locator('.tf-control-lens').evaluate(lens=>{const box=lens.getBoundingClientRect();return Array.from(lens.querySelectorAll('header,.tf-lens-routes,.tf-lens-equation,.tf-lens-input,.tf-lens-neurons,.tf-lens-mlp-write,p,footer,output')).filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1);}).map(e=>e.textContent);});assert.deepEqual(containment,[],`${control} mechanism must contain its formulas and result`);
  const clipped=await page.locator('.tf-control-lens :is(output,p,small)').evaluateAll(es=>es.filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent));assert.deepEqual(clipped,[],`${control} mechanism must not clip`);
  return {lens,target,station:await page.locator('.tf-control-lens').getAttribute('data-lens-station')};
}
async function station(page:Page,n:number){if(page.viewportSize()!.width<=760)await page.getByRole('combobox',{name:'Follow the calculation'}).selectOption(String(n));else await page.locator('.tf-station-rail button').nth(n).click();await page.waitForFunction(n=>document.querySelector('.tf-workbench')?.getAttribute('data-stage')===String(n),n);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),String(n));}
async function range(locator:Locator,value:number){await locator.focus();const current=Number(await locator.inputValue()),keyboard=locator.page().keyboard;if(current!==value){if(value===0)await keyboard.press('Home');else if(value===2)await keyboard.press('End');else for(let i=0;i<5;i++)await keyboard.press(value>current?'PageUp':'PageDown');}assert.equal(Number(await locator.inputValue()),value);}
async function compare(page:Page,query:string,gain:number,mlp:number,residual:boolean,allStations=false){
  const t=transformerTrace(query==='object'?[4,0]:[0,4],gain,mlp,residual);
  const actual=await page.locator('.tf-distribution>[data-token]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-probability'))));
  close(actual,t.probs);assert(Math.abs(actual.reduce((a,v)=>a+v,0)-1)<1e-12);
  assert.deepEqual(await page.locator('.tf-distribution output').allTextContents(),t.probs.map(v=>`${(v*100).toFixed(1)}%`));
  const expected:[string,number[]][][]=[
    [['embedding',t.embedding]],
    [['context-unscaled',transformerTrace(query==='object'?[4,0]:[0,4]).context],['context',t.context]],
    [['input',residual?t.embedding:[0,0]],['write',t.context],['output',t.mixed]],
    [['mixed',t.mixed],['hidden',t.hidden],['mlp',t.mlp]],
    [['input',t.mixed],['write',t.mlp],['output',t.final]],
    [['final',t.final]],
  ];
  for(const n of allStations?[0,1,2,3,4,5]:[Number(await page.locator('.tf-workbench').getAttribute('data-stage'))]){
    if(allStations)await station(page,n);
    if(n===3){
      const circuit=page.locator('.tm-circuit'),unit=Number(await circuit.getAttribute('data-unit'));
      close(JSON.parse((await circuit.getAttribute('data-input'))!),t.mixed);
      close(await circuit.locator('.tm-heading button output').evaluateAll(es=>es.map(e=>Number(e.textContent!.replace('−','-')))),t.hidden.map(v=>Number(v.toFixed(3))));
      const pre=unit===0?t.mixed[0]-.3*t.mixed[1]:t.mixed[1]-.5*t.mixed[0];
      close([Number(await circuit.getAttribute('data-preactivation')),Number(await circuit.getAttribute('data-activation'))],[pre,t.hidden[unit]]);
      close(await circuit.locator('[data-write-coordinate]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value')))),t.mlp);
      const products=unit===0?[t.mixed[0],-.3*t.mixed[1]]:[-.5*t.mixed[0],t.mixed[1]];
      close(await circuit.locator('[data-product]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value')))),products);
    }
    for(const [name,values] of n===3?[]:expected[n]){
      const cartridge=page.locator(`.tf-chamber [data-vector="${name}"]`);
      close(JSON.parse((await cartridge.getAttribute('data-values'))!),values);
      assert.deepEqual(await cartridge.locator('output').allTextContents(),values.map(format));
      for(const value of values)assert(Math.abs(value)<=4,'All signed signals must fit the stated, common ±4 scale');
      const beams=await cartridge.locator('.tf-signal-track i').evaluateAll(es=>es.map(e=>({width:parseFloat((e as HTMLElement).style.width),left:parseFloat((e as HTMLElement).style.left)})));
      beams.forEach((beam,i)=>{assert(Math.abs(beam.width-Math.abs(values[i])/4*50)<1e-4);assert(Math.abs(beam.left-(50+Math.min(0,values[i])/4*50))<1e-4);});
    }
    if(n===2||n===4){const text=await page.locator('.tf-arithmetic').innerText();const input=n===2?(residual?t.embedding:[0,0]):t.mixed,write=n===2?t.context:t.mlp,output=n===2?t.mixed:t.final;for(let i=0;i<2;i++){assert(text.includes(`${format(input[i])} + (${format(write[i])})`));assert(text.includes(`= ${format(output[i])}`));}}
    if(n===5)close(await page.locator('[data-logit]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value')))),t.logits);
  }
  return t;
}
// A bounded follow-up for responsive/focus fixes. The default run above/below
// retains the complete settings sweep and finite-playback checks.
if(process.env.OBSERVATORY_QA_FOCUS_ONLY==='1'){
  const focused:{passed?:boolean;viewports:unknown[];errors:string[];blocked:string[]}={viewports:[],errors:[],blocked:[]};
  try{
    for(const [width,height] of (process.env.OBSERVATORY_QA_FOCUS_SIZES??'320x844,390x844,1440x1000,720x500,390x600').split(',').map(size=>size.split('x').map(Number))){
      const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',deviceScaleFactor:1});
      try{
        await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||/^\/api(?:\/|$)/.test(url.pathname)||!['GET','HEAD'].includes(request.method())){focused.blocked.push(request.url());return route.abort();}return route.continue();});
        const page=await context.newPage();page.on('pageerror',e=>focused.errors.push(e.message));
        await page.goto(`${base}#/learn/transformer`);await page.locator('.tf-workbench').waitFor();await page.locator('.ob-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);await openInstrument(page);
        const attention=page.getByRole('slider',{name:'Attention contribution',exact:true}),mlp=page.getByRole('slider',{name:'MLP contribution',exact:true}),residual=page.getByRole('checkbox',{name:'Keep the original residual path'}),checks:unknown[]=[];
        for(const query of ['object','color']){
          await range(attention,1);await range(mlp,1);await residual.check();await station(page,1);
          await page.getByRole('button',{name:query==='object'?'Object direction':'Color direction',exact:true}).click();
          checks.push({query,control:'query',...await coLocated(page,'.tf-query','query')});
          const a=attentionCalculation(query==='object'?[4,0]:[0,4]);close(await page.locator('[data-lens-source]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-weight')))),a.weights);close(JSON.parse((await page.locator('[data-lens-vector=mixture]').getAttribute('data-values'))!),a.output);close(JSON.parse((await page.locator('[data-lens-vector=write]').getAttribute('data-values'))!),a.output);
          const equation=await page.locator('.tf-lens-equation').evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,outputs:Array.from(e.querySelectorAll('output')).map(o=>({font:Number.parseFloat(getComputedStyle(o).fontSize),width:o.clientWidth,scroll:o.scrollWidth}))}));assert(equation.scroll<=equation.width+1);for(const o of equation.outputs){assert(o.font>=12);assert(o.scroll<=o.width+1);}
          if(query==='color'&&height===844)await page.screenshot({path:`${out}/final-query-${width}.png`});
          for(const gain of [0,2]){await range(attention,gain);checks.push({query,control:'attention',gain,...await coLocated(page,'.tf-attention-control','attention')});close(JSON.parse((await page.locator('[data-lens-vector=write]').getAttribute('data-values'))!),a.output.map(v=>v*gain));}
          const scroll=await page.evaluate(()=>scrollY);await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>scrollY),scroll,'Slider ticks retain viewport');assert.equal(await attention.evaluate(e=>e===document.activeElement),true);
          for(const gain of [0,2]){await range(mlp,gain);checks.push({query,control:'mlp',gain,...await coLocated(page,'.tf-mlp-control','mlp')});const t=transformerTrace(query==='object'?[4,0]:[0,4],2,gain,true);close(await page.locator('[data-lens-neuron]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value')))),t.hidden);close(JSON.parse((await page.locator('[data-lens-vector=write]').getAttribute('data-values'))!),t.mlp);}
          await residual.focus();await page.keyboard.press('Space');assert.equal(await residual.isChecked(),false);checks.push({query,control:'residual',...await coLocated(page,'.tf-residual-control','residual')});const t=await compare(page,query,2,2,false);close(JSON.parse((await page.locator('[data-lens-vector=original]').getAttribute('data-values'))!),[0,0]);close(JSON.parse((await page.locator('[data-lens-vector=mixed]').getAttribute('data-values'))!),t.mixed);
          if(query==='color'&&height<700)await page.screenshot({path:`${out}/final-short-${width}-${height}.png`});
        }
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);focused.viewports.push({width,height,checks});console.log(`Focused transformer ${width}×${height}: native controls, full labels, co-located calculations and vector geometry passed.`);
      }finally{await context.close();}
    }
    assert.deepEqual(focused.errors,[]);assert.deepEqual(focused.blocked,[]);focused.passed=true;await writeFile(`${out}/focused-regression.json`,JSON.stringify(focused,null,2));
  }finally{await browser.close();}
  process.exit(0);
}
try{
  for(const width of [390,320,1440]){
    const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',deviceScaleFactor:1});
    try{
      await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||/^\/api(?:\/|$)/.test(url.pathname)||!['GET','HEAD'].includes(request.method())){result.blocked.push({url:request.url(),method:request.method()});return route.abort();}return route.continue();});
      const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
      await page.goto(`${base}#/learn/transformer`);await page.locator('.tf-workbench').waitFor();await page.locator('.ob-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);await paint(page);
      const storage=await page.evaluate(()=>JSON.stringify({...localStorage}));
      assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');
      assert.match(await page.locator('.tf-live-output').innerText(),/FINAL-CALCULATION PREVIEW/);
      await page.screenshot({path:`${out}/entry-${width}.png`});
      assert.equal(await page.locator('.tf-exact').evaluate(e=>(e as HTMLDetailsElement).open),false,'Numbers begin as optional depth');
      close(await page.locator('[data-word-choice]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-probability')))),transformerTrace([4,0]).probs);
      await openInstrument(page);
      let playStart:unknown;
      if(width<=760){
        await visible(page,'.tf-transport');await visible(page,'.tf-mobile-preview');
        const preview=Number(await page.locator('[data-preview-probability]').getAttribute('data-preview-probability'));
        assert.equal(preview,Math.max(...transformerTrace([4,0]).probs));
        // Reduced motion advances by a discrete step and never starts a frame loop.
        await page.getByRole('button',{name:'Advance trace',exact:true}).click();await paint(page);
        playStart={cockpit:await geometry(page,'.tf-cockpit'),transport:await visible(page,'.tf-transport'),current:await visible(page,'.tf-current'),chamber:await visible(page,'.tf-chamber')};
        assert.equal(await page.getByRole('button',{name:'Advance trace',exact:true}).evaluate(e=>e===document.activeElement),true,'Advance retains keyboard focus');
        assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');
        assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'1');
        await page.screenshot({path:`${out}/cold-play-${width}.png`});
      }
      await compare(page,'object',1,1,true,true);
      await station(page,1);
      for(const query of ['object','color']){
        const q=query==='object'?[4,0]:[0,4],a=attentionCalculation(q);
        await page.getByRole('button',{name:query==='object'?'Object direction':'Color direction',exact:true}).click();
        await coLocated(page,'.tf-query', 'query');
        close(await page.locator('[data-lens-source]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-weight')))),a.weights);
        close(JSON.parse((await page.locator('[data-lens-vector=mixture]').getAttribute('data-values'))!),a.output);
        assert.equal(await page.getByRole('button',{name:query==='object'?'Object direction':'Color direction',exact:true}).evaluate(e=>e===document.activeElement),true,'Query retains native button focus');
        close(await page.locator('.tf-route-sources>[data-source]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-weight')))),a.weights);
        assert.deepEqual(await page.locator('.tf-route-sources output').allTextContents(),a.weights.map(v=>`${(v*100).toFixed(1)}%`));
        const bars=await page.locator('.tf-share-track i').evaluateAll(es=>es.map(e=>parseFloat((e as HTMLElement).style.height)));
        bars.forEach((height,i)=>assert(Math.abs(height-a.weights[i]*100)<1e-4,'CSS serializes percentages to finite precision'));
        const routes=await page.locator('.tf-route-flow path').evaluateAll(es=>es.map(e=>Number(e.getAttribute('stroke-width'))));
        close(routes,a.weights.map(weight=>weight*22));
        for(let i=0;i<TOKENS.length;i++){
          await page.getByRole('combobox',{name:'Inspect a token contribution',exact:true}).selectOption(String(i));
          close(JSON.parse((await page.locator('.tf-source-receipt').getAttribute('data-weighted-value'))!),VALUES[i].map(v=>v*a.weights[i]));
          assert.equal(await page.locator('.tf-route-flow .tf-selected-route').getAttribute('data-route'),String(i));
          await compare(page,query,1,1,true);
        }
        const clipped=await page.locator('.tf-routing :is(output,p,label)').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent));
        assert.deepEqual(clipped,[],`${width}: source shares and contribution must not clip`);
        if(query==='color')await page.screenshot({path:`${out}/final-query-${width}.png`});
      }
      await page.getByRole('button',{name:'Object direction',exact:true}).click();
      for(let n=0;n<6;n++){
        await station(page,n);await paint(page);
        assert.equal(await page.locator('.tf-station-rail [aria-current=step]').count(),1);
        const chamber=await geometry(page,'.tf-chamber');
        assert(chamber.left>=0&&chamber.right<=width,`Station ${n+1}: chamber fits width ${width}`);
        const clipped=await page.locator('.tf-chamber :is(output,.tf-cartridge-lid,.tf-arithmetic p)').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent));
        assert.deepEqual(clipped,[],`${width}, station ${n+1}: numbers and labels cannot clip`);
        if(width<760){await visible(page,'.tf-phone-station');await visible(page,'.tf-transport');await visible(page,'.tf-current');await visible(page,'.tf-chamber');}
        if(n===1&&width===1440)await page.screenshot({path:`${out}/final-station02-${width}.png`});
      }
      console.log(`Transformer ${width}px: routes and six stations passed; sweeping all 36 control settings.`);
      // Grid boundaries and midpoint include zero writes, two queries and both original-path states.
      const attention=page.getByRole('slider',{name:'Attention contribution',exact:true}),mlp=page.getByRole('slider',{name:'MLP contribution',exact:true});
      for(const query of ['object','color'])for(const gain of [0,1,2])for(const mgain of [0,1,2])for(const residual of [true,false]){
        await page.getByRole('button',{name:query==='object'?'Object direction':'Color direction',exact:true}).click();
        await coLocated(page,'.tf-query','query');
        await range(attention,gain);await coLocated(page,'.tf-attention-control input','attention');
        await range(mlp,mgain);await coLocated(page,'.tf-mlp-control input','mlp');
        const before=await page.evaluate(()=>scrollY);await mlp.press(mgain===2?'ArrowLeft':'ArrowRight');await mlp.press(mgain===2?'ArrowRight':'ArrowLeft');assert.equal(await page.evaluate(()=>scrollY),before,'Range ticks do not move the viewport');
        const residualInput=page.getByRole('checkbox',{name:'Keep the original residual path'});await residualInput.focus();await residualInput.setChecked(residual);await coLocated(page,'.tf-residual-control','residual');
        const lensValues=JSON.parse((await page.locator('[data-lens-vector=mixed]').getAttribute('data-values'))!);close(lensValues,transformerTrace(query==='object'?[4,0]:[0,4],gain,mgain,residual).mixed);
        const t=await compare(page,query,gain,mgain,residual);result.grid.push({width,query,gain,mlp:mgain,residual,final:t.final,probs:t.probs});
      }
      await page.getByRole('button',{name:'Object direction',exact:true}).click();await range(attention,1);await range(mlp,1);await page.getByRole('checkbox',{name:'Keep the original residual path'}).check();await station(page,5);
      await attention.focus();await attention.press('Home');await paint(page);
      const zero=await compare(page,'object',0,1,true);
      const attentionFocus={lens:await coLocated(page,'.tf-attention-control input','attention'),slider:await visible(page,'.tf-attention-control input'),probabilities:zero.probs,write:zero.context};
      assert.equal(await attention.evaluate(e=>e===document.activeElement),true,'Range must keep keyboard focus');
      close(JSON.parse((await page.locator('[data-lens-vector=write]').getAttribute('data-values'))!),zero.context);
      await page.screenshot({path:`${out}/attention-zero-${width}.png`});
      await mlp.focus();await mlp.press('End');await paint(page);await compare(page,'object',0,2,true);
      const mlpFocus={lens:await coLocated(page,'.tf-mlp-control input','mlp'),slider:await visible(page,'.tf-mlp-control input')};
      assert.equal(await mlp.evaluate(e=>e===document.activeElement),true,'MLP range keeps native focus');
      const mlpTrace=transformerTrace([4,0],0,2,true);close(await page.locator('[data-lens-neuron]').evaluateAll(es=>es.map(e=>Number(e.getAttribute('data-value')))),mlpTrace.hidden);
      close(JSON.parse((await page.locator('[data-lens-vector=write]').getAttribute('data-values'))!),mlpTrace.mlp);
      await page.screenshot({path:`${out}/mlp-double-${width}.png`});
      await page.getByRole('checkbox',{name:'Keep the original residual path'}).uncheck();await compare(page,'object',0,2,false);await coLocated(page,'.tf-residual-control','residual');assert.match(await page.locator('.tf-control-lens').innerText(),/Original path removed/);await page.screenshot({path:`${out}/final-residual-${width}.png`});assert.deepEqual(await page.locator('.tf-distribution output').allTextContents(),['25.0%','25.0%','25.0%','25.0%']);
      await station(page,2);assert.match(await page.locator('.tf-bypass').innerText(),/Original bypass removed/);
      await page.locator('.tf-depth>summary').click();assert.match(await page.locator('.tf-depth-content').innerText(),/h₁ = max\(0, x − 0.3y\)/);assert.match(await page.locator('.tf-depth-content').innerText(),/Σ probabilities = 1.000000/);
      for(const [i,row] of (await page.locator('[data-circuit-source]').all()).entries()){
        const a=attentionCalculation([4,0]);assert.equal(Number(await row.getAttribute('data-score')),(4*KEYS[i][0])/Math.sqrt(2));
        assert.equal(Number(await row.getAttribute('data-share')),a.weights[i]);
        close(JSON.parse((await row.getAttribute('data-part'))!),VALUES[i].map(v=>v*a.weights[i]));
      }
      assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storage,'Inspecting the transformer must not award completion');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'No page overflow');
      const targets=await page.locator('.tf-workbench :is(button,select,summary,input[type=range])').evaluateAll(es=>es.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.height<44||r.width<44);}).map(e=>({text:e.textContent,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})));
      assert.deepEqual(targets,[],'Controls have at least 44px targets');
      const motion=await page.locator('.tf-workbench *').evaluateAll(es=>es.filter(e=>getComputedStyle(e).animationName!=='none').map(e=>({name:getComputedStyle(e).animationName,iterations:getComputedStyle(e).animationIterationCount})));assert.deepEqual(motion,[],'Reduced motion has no CSS animations');
      result.viewports.push({width,playStart,attentionFocus,mlpFocus,targets,storageUnchanged:true,reducedMotion:true});
      console.log(`Transformer ${width}px: controls, exact arithmetic, optional circuit and storage passed.`);
      if(width===390){
        await page.emulateMedia({reducedMotion:'no-preference'});
        const clockStart=new Date('2026-10-22T00:00:00Z');await page.clock.install({time:clockStart});await page.clock.pauseAt(new Date(clockStart.getTime()+1000));await station(page,0);await page.getByRole('button',{name:'Play trace',exact:true}).click();assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'true');
        await page.clock.runFor(WORD_PATH_STAGE_MS-100);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'0');await page.clock.runFor(150);await page.waitForFunction(()=>document.querySelector('.tf-workbench')?.getAttribute('data-stage')==='1');assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'1');
        await page.getByRole('button',{name:'Pause trace',exact:true}).click();await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'1');
        await page.getByRole('button',{name:'Play trace',exact:true}).click();await page.locator('.tf-step').click();await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'2');assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');
        await station(page,0);await page.getByRole('button',{name:'Play trace',exact:true}).click();
        await page.locator('.tf-depth>summary').scrollIntoViewIfNeeded();await page.clock.runFor(20);
        await page.waitForFunction(()=>document.querySelector('.tf-workbench')?.getAttribute('data-playing')==='false');
        await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'0','Offscreen trace pauses without advancing');
        await station(page,0);await page.getByRole('button',{name:'Play trace',exact:true}).click();
        // Exercise the browser visibility event in this isolated context; this is a synthetic hidden-state check.
        await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
        await page.waitForFunction(()=>document.querySelector('.tf-workbench')?.getAttribute('data-playing')==='false');
        await page.evaluate(()=>Reflect.deleteProperty(document,'hidden'));await page.clock.runFor(10000);
        assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'0','Hidden-state event cancels the pending advance');
        await station(page,5);await page.getByRole('button',{name:'Play trace',exact:true}).click();assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'0');await page.clock.runFor(WORD_PATH_STAGE_MS*WORD_PATH_STAGE_COUNT+100);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'5');assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'5');
        await page.locator('.tf-step').click();await page.getByRole('button',{name:'Play trace',exact:true}).click();await page.goto(`${base}#/learn/neuron`);await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').count(),0);
        result.playback={paceMs:WORD_PATH_STAGE_MS,userStarted:true,pausedStable:true,manualStepCancels:true,offscreenPauses:true,syntheticHiddenEventPauses:true,stopsAtSix:true,restartWorks:true,unmountedWithoutError:true};
      }
    }finally{await context.close();}
  }
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.blocked,[]);
  await writeFile(`${out}/results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,viewports:result.viewports,gridCases:result.grid.length,playback:result.playback,blocked:result.blocked,errors:result.errors,output:out},null,2));
}finally{await browser.close();}
