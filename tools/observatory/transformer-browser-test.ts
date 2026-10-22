/** Manual, local Transformer QA. No hosted job, provider call or real browser profile.
 * PATH=/Users/intenex/.nvm/versions/node/v22.23.0/bin:$PATH npx tsx tools/observatory/transformer-browser-test.ts
 */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Locator,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {attention as attentionCalculation,KEYS,TOKENS,VALUES,transformerTrace} from '../../src/observatory/neural/model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const origin=new URL(base).origin,out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/twentythird-transformer-builder';
const result:{base:string;viewports:unknown[];grid:unknown[];blocked:unknown[];errors:string[];playback?:unknown}={base,viewports:[],grid:[],blocked:[],errors:[]};
const words=['opens','closes','blue','key'];
const format=(v:number)=>Math.abs(v)<.0005?'0.000':v.toFixed(3).replace('-','−');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY,'--force-color-profile=srgb']});
function close(actual:number[],expected:number[]){assert.equal(actual.length,expected.length);actual.forEach((v,i)=>assert(Math.abs(v-expected[i])<1e-12,`${v} differs from ${expected[i]}`));}
async function paint(page:Page){await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));}
async function geometry(page:Page,selector:string){return page.locator(selector).evaluate(e=>e.getBoundingClientRect().toJSON());}
async function visible(page:Page,selector:string){const box=await geometry(page,selector);assert(box.top>=-1&&box.bottom<=page.viewportSize()!.height+1,`${selector} outside viewport at station ${await page.locator('.tf-workbench').getAttribute('data-stage')}: ${JSON.stringify(box)}`);return box;}
async function station(page:Page,n:number){if(page.viewportSize()!.width<=760)await page.getByRole('combobox',{name:'Follow the calculation'}).selectOption(String(n));else await page.locator('.tf-station-rail button').nth(n).click();assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),String(n));}
async function range(locator:Locator,value:number){await locator.focus();const current=Number(await locator.inputValue());if(current!==value){if(value===0)await locator.press('Home');else if(value===2)await locator.press('End');else for(let i=0;i<5;i++)await locator.press(value>current?'PageUp':'PageDown');}assert.equal(Number(await locator.inputValue()),value);}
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
    for(const [name,values] of expected[n]){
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
try{
  for(const width of [1440,768,390,320]){
    const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce',deviceScaleFactor:1});
    try{
      await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.origin!==origin||/^\/api(?:\/|$)/.test(url.pathname)||!['GET','HEAD'].includes(request.method())){result.blocked.push({url:request.url(),method:request.method()});return route.abort();}return route.continue();});
      const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
      await page.goto(`${base}#/learn/transformer`);await page.locator('.tf-workbench').waitFor();await page.locator('.ob-loading').waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);await paint(page);
      const storage=await page.evaluate(()=>JSON.stringify({...localStorage}));
      assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');
      assert.match(await page.locator('.tf-live-output').innerText(),/FINAL-CALCULATION PREVIEW/);
      await page.screenshot({path:`${out}/entry-${width}.png`});
      await page.screenshot({path:`${out}/full-${width}.png`,fullPage:true});
      let playStart:unknown;
      if(width<=760){
        await visible(page,'.tf-transport');await visible(page,'.tf-mobile-preview');
        const preview=Number(await page.locator('[data-preview-probability]').getAttribute('data-preview-probability'));
        assert.equal(preview,Math.max(...transformerTrace([4,0]).probs));
        // Start from the untouched entrance: Play must reveal the same working view as Step.
        await page.getByRole('button',{name:'Play trace',exact:true}).click();await paint(page);
        playStart={cockpit:await geometry(page,'.tf-cockpit'),transport:await visible(page,'.tf-transport'),current:await visible(page,'.tf-current'),chamber:await visible(page,'.tf-chamber')};
        assert.equal(await page.getByRole('button',{name:'Pause trace',exact:true}).evaluate(e=>e===document.activeElement),true,'Play retains keyboard focus');
        const scrollBeforePause=await page.evaluate(()=>scrollY);
        await page.getByRole('button',{name:'Pause trace',exact:true}).click();await paint(page);
        assert.equal(await page.evaluate(()=>scrollY),scrollBeforePause,'Pause does not move the viewport');
        assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');
        await page.screenshot({path:`${out}/cold-play-${width}.png`});
      }
      await compare(page,'object',1,1,true,true);
      await station(page,1);
      for(const query of ['object','color']){
        const q=query==='object'?[4,0]:[0,4],a=attentionCalculation(q);
        await page.getByRole('button',{name:query==='object'?'Object direction':'Color direction',exact:true}).click();
        // Control interaction may scroll the source chamber away; station selection reveals it again.
        await station(page,1);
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
        await page.screenshot({path:`${out}/attention-routes-${query}-${width}.png`});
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
        if(n===2||n===4||n===5)await page.screenshot({path:`${out}/station-${n+1}-${width}.png`});
      }
      console.log(`Transformer ${width}px: routes and six stations passed; sweeping all 36 control settings.`);
      // Grid boundaries and midpoint include zero writes, two queries and both original-path states.
      const attention=page.getByRole('slider',{name:'Attention contribution',exact:true}),mlp=page.getByRole('slider',{name:'MLP contribution',exact:true});
      for(const query of ['object','color'])for(const gain of [0,1,2])for(const mgain of [0,1,2])for(const residual of [true,false]){
        await page.getByRole('button',{name:query==='object'?'Object direction':'Color direction',exact:true}).click();
        await range(attention,gain);await range(mlp,mgain);await page.getByRole('checkbox',{name:'Keep the original residual path'}).setChecked(residual);
        const t=await compare(page,query,gain,mgain,residual,width===1440);result.grid.push({width,query,gain,mlp:mgain,residual,final:t.final,probs:t.probs});
      }
      await page.getByRole('button',{name:'Object direction',exact:true}).click();await range(attention,1);await range(mlp,1);await page.getByRole('checkbox',{name:'Keep the original residual path'}).check();await station(page,5);
      await attention.focus();await attention.press('Home');await paint(page);
      const zero=await compare(page,'object',0,1,true);
      const attentionFocus={distribution:await visible(page,'.tf-distribution'),consequence:await visible(page,'.tf-consequence'),slider:await visible(page,'.tf-attention-control input'),probabilities:zero.probs,write:zero.context};
      assert.equal(await attention.evaluate(e=>e===document.activeElement),true,'Range must keep keyboard focus');
      assert.match(await page.locator('.tf-consequence').innerText(),/Attention write\s*\[0.000, 0.000\]/);
      await page.screenshot({path:`${out}/attention-zero-${width}.png`});
      await mlp.focus();await mlp.press('End');await paint(page);await compare(page,'object',0,2,true);
      const mlpFocus={distribution:await visible(page,'.tf-distribution'),consequence:await visible(page,'.tf-consequence'),slider:await visible(page,'.tf-mlp-control input')};
      await page.screenshot({path:`${out}/mlp-double-${width}.png`});
      await page.getByRole('checkbox',{name:'Keep the original residual path'}).uncheck();await compare(page,'object',0,2,false);assert.match(await page.locator('.tf-consequence').innerText(),/Only the attention write/);assert.deepEqual(await page.locator('.tf-distribution output').allTextContents(),['25.0%','25.0%','25.0%','25.0%']);
      await station(page,2);assert.match(await page.locator('.tf-bypass').innerText(),/Original bypass removed/);await page.screenshot({path:`${out}/both-paths-zero-${width}.png`});
      await page.locator('.tf-depth>summary').click();assert.match(await page.locator('.tf-depth-content').innerText(),/h₁ = max\(0, x − 0.3y\)/);assert.match(await page.locator('.tf-depth-content').innerText(),/Σ probabilities = 1.000000/);await page.screenshot({path:`${out}/matrices-${width}.png`,fullPage:true});
      for(const [i,row] of (await page.locator('[data-circuit-source]').all()).entries()){
        const a=attentionCalculation([4,0]);assert.equal(Number(await row.getAttribute('data-score')),(4*KEYS[i][0])/Math.sqrt(2));
        assert.equal(Number(await row.getAttribute('data-share')),a.weights[i]);
        close(JSON.parse((await row.getAttribute('data-part'))!),VALUES[i].map(v=>v*a.weights[i]));
      }
      assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),storage,'Inspecting the transformer must not award completion');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'No page overflow');
      const targets=await page.locator('.tf-workbench :is(button,select,summary,input[type=range])').evaluateAll(es=>es.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(r.height<44||r.width<44);}).map(e=>({text:e.textContent,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})));
      assert.deepEqual(targets,[],'Controls have at least 44px targets');
      result.viewports.push({width,playStart,attentionFocus,mlpFocus,targets,storageUnchanged:true});
      console.log(`Transformer ${width}px: controls, exact arithmetic, optional circuit and storage passed.`);
      if(width===390){
        const clockStart=new Date('2026-10-22T00:00:00Z');await page.clock.install({time:clockStart});await page.clock.pauseAt(new Date(clockStart.getTime()+1000));await station(page,0);await page.getByRole('button',{name:'Play trace',exact:true}).click();assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'true');
        await page.clock.runFor(3599);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'0');await page.clock.runFor(1);await page.waitForFunction(()=>document.querySelector('.tf-workbench')?.getAttribute('data-stage')==='1');assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'1');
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
        await station(page,5);await page.getByRole('button',{name:'Play trace',exact:true}).click();assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'0');for(let n=1;n<=5;n++){await page.clock.runFor(3600);await page.waitForFunction(n=>document.querySelector('.tf-workbench')?.getAttribute('data-stage')===String(n),n);}assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'5');assert.equal(await page.locator('.tf-workbench').getAttribute('data-playing'),'false');await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').getAttribute('data-stage'),'5');
        await page.locator('.tf-step').click();await page.getByRole('button',{name:'Play trace',exact:true}).click();await page.goto(`${base}#/learn/neuron`);await page.clock.runFor(10000);assert.equal(await page.locator('.tf-workbench').count(),0);
        result.playback={paceMs:3600,userStarted:true,pausedStable:true,manualStepCancels:true,offscreenPauses:true,syntheticHiddenEventPauses:true,stopsAtSix:true,restartWorks:true,unmountedWithoutError:true};
      }
    }finally{await context.close();}
  }
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.blocked,[]);
  await writeFile(`${out}/results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,viewports:result.viewports,gridCases:result.grid.length,playback:result.playback,blocked:result.blocked,errors:result.errors,output:out},null,2));
}finally{await browser.close();}
