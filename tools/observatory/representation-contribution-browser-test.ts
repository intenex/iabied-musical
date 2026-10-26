/** Manual local regression: tangible two-number memory, optional exact geometry and finite motion. */
import assert from 'node:assert/strict';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRun,trainChunk,summarize,probeDecomposition} from '../../src/observatory/neural/representation-model.ts';
import {contributionSteps} from '../../src/observatory/neural/RepresentationContributionTrace.tsx';

const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const dir=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/representation-contribution-browser';
const origin=new URL(base).origin;
const crowdingOnly=process.env.OBSERVATORY_QA_CROWDING_ONLY==='1';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const results:any[]=[];
const close=(a:number,b:number)=>Math.abs(a-b)<1e-11;
try{
  for(const width of crowdingOnly?[]:[390,320,1440]){
    const context=await browser.newContext({viewport:{width,height:width<600?844:900}});
    const blocked:string[]=[],errors:string[]=[];
    await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api')&&route.request().method()==='GET')return route.continue();blocked.push(url.href);return route.abort();});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`${base}#/learn/superposition`);
    const lab=page.locator('.lr-experiment');await lab.waitFor();
    await openGeometry(page);
    for(let i=0;i<30;i++)await page.getByRole('button',{name:'Step 64',exact:true}).click();
    const theta=await lab.getAttribute('data-sparse-theta');
    assert.equal(await lab.getAttribute('data-updates'),'1920');
    const probes:any[]=[];
    for(const label of ['Probe B alone','Probe D alone','Probe most opposing pair: B + D']){
      await page.getByRole('button',{name:label,exact:true}).click();
      await page.waitForFunction(()=>document.querySelector('.lr-experiment')?.getAttribute('data-trace-progress')==='1');
      await verifyGeometryAndReadback(page,true);
      assert.equal(await lab.getAttribute('data-sparse-theta'),theta,'A probe leaves learned weights frozen');
      probes.push({label,probe:await lab.getAttribute('data-probe'),hidden:await lab.locator('.lr-sparse .lr-contribution-scene').getAttribute('data-hidden'),readout:await lab.locator('.lr-sparse .lr-readout').innerText(),thetaFrozen:theta===await lab.getAttribute('data-sparse-theta')});
    }
    const rects=await page.evaluate(()=>['.lr-memory-inputs','.lr-memory-apparatus','.lr-memory-outputs','.lr-memory-consequence'].map(selector=>{const r=document.querySelector(selector)!.getBoundingClientRect();return {selector,y:r.y,bottom:r.bottom,height:r.height}}));
    for(const rect of rects.filter(r=>r.height>0))assert(rect.y>=0&&rect.bottom<=(width<600?844:900),`${width}px ${rect.selector} keeps the primary input, stored memory and consequence in the viewport`);
    await page.screenshot({path:`${dir}/collision-final-${width}.png`});
    await page.getByRole('button',{name:'Step motion',exact:true}).click();
    await page.getByRole('button',{name:'Step motion',exact:true}).click();
    const atFirst=await lab.locator('.lr-sparse .lr-vector-figure').innerText();
    await page.screenshot({path:`${dir}/collision-first-arrow-${width}.png`});
    await page.getByRole('button',{name:'Send again',exact:true}).click();
    await page.waitForFunction(()=>Number(document.querySelector('.lr-experiment')?.getAttribute('data-trace-progress'))>.3);
    await page.getByRole('button',{name:'Pause motion',exact:true}).click();
    const paused=await lab.getAttribute('data-trace-progress');await page.waitForTimeout(250);
    const stable=paused===await lab.getAttribute('data-trace-progress');
    assert(stable,'Pause freezes the calculation');
    assert(Number(paused)>0&&Number(paused)<1,'Pause stops an unfinished trace');
    await verifyGeometryAndReadback(page,false);
    assert.equal(await lab.locator('.lr-sparse .lr-readout').getAttribute('data-ready'),'false','Readback waits for the complete sum');
    await page.screenshot({path:`${dir}/collision-adding-${width}.png`});
    await page.getByRole('button',{name:'Play motion',exact:true}).focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('.lr-experiment')?.getAttribute('data-trace-progress')==='1');
    await page.getByRole('button',{name:'Send again',exact:true}).click();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(200);
    const offscreenPaused=await lab.getAttribute('data-trace-playing')==='false';
    assert(offscreenPaused,'Offscreen trace stops without requiring another input');
    await lab.locator('.lr-memory-stage').evaluate(e=>e.scrollIntoView({block:'start'}));
    await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Probe B alone',exact:true}).click();
    const reduced={progress:await lab.getAttribute('data-trace-progress'),playing:await lab.getAttribute('data-trace-playing')};
    assert.deepEqual(reduced,{progress:'1',playing:'false'},'Reduced motion reveals final result without animation');
    await verifyGeometryAndReadback(page,true);
    await lab.locator('.lr-sparse .lr-trace-exact summary').click();
    const exact=await lab.locator('.lr-sparse .lr-trace-exact').innerText();
    await lab.locator('.lr-sparse .lr-trace-exact summary').click();
    const crowded=await checkCrowdedInputs(page,width);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
    assert(!overflow,`${width}px has no document overflow`);assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
    results.push({width,probes,rects,atFirst,pauseStable:stable,keyboardReplayCompleted:true,offscreenPaused,reduced,exact,crowded,overflow,blocked,errors});
    await context.close();
  }
  if(crowdingOnly)for(const width of [320,390,1440]){
    const context=await browser.newContext({viewport:{width,height:width<600?844:900},reducedMotion:'reduce'}),errors:string[]=[],blocked:string[]=[];
    try{
      await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin&&!u.pathname.startsWith('/api')&&r.request().method()==='GET')return r.continue();blocked.push(r.request().url());return r.abort();});
      const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(`${base}#/learn/superposition`);await page.locator('.lr-experiment').waitFor();
      const crowded=await checkCrowdedInputs(page,width);assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);results.push({width,crowded,errors,blocked});
    }finally{await context.close();}
  }
  const calculations:any[]=[];
  for(const seed of [1,7,12])for(const ratio of [.25,.7,1])for(const p of [1,.05]){
    const run=createRun({seed,ratio,p});for(let i=0;i<4;i++)trainChunk(run,64);const summary=summarize(run);
    for(const input of [[0,0,0,0,0],[.2,.7,0,.4,.1],[1,1,1,1,1]]){
      const probe=probeDecomposition(summary.theta,input,run.importance),steps=contributionSteps(summary,input),sum=steps.at(-1)?.to??[0,0];
      if(!sum.every((v,k)=>close(v,probe.hidden[k])))throw new Error('Contribution sum does not equal actual h');
      for(let i=0;i<5;i++){const pre=summary.geometry.vectors[i].reduce((s,v,k)=>s+v*sum[k],summary.geometry.bias[i]);if(!close(pre,probe.pre[i])||!close(Math.max(0,pre),probe.output[i]))throw new Error('Readback mismatch');}
      calculations.push({seed,ratio,p,input,hidden:probe.hidden,output:probe.output,exact:true});
    }
  }
  if(!crowdingOnly)await customInputChecks(browser);
  await writeFile(`${dir}/operations.json`,JSON.stringify({base,results,calculations},null,2));
  console.log(JSON.stringify({views:results.map(r=>({width:r.width,rects:r.rects,pauseStable:r.pauseStable,offscreenPaused:r.offscreenPaused,reduced:r.reduced,overflow:r.overflow,errors:r.errors,blocked:r.blocked})),exactCases:calculations.length},null,2));
}finally{await browser.close();}

/** Check the actual SVG against independent matrix multiplication from operated DOM weights. */
async function verifyGeometryAndReadback(page:Page,final:boolean){
  const state=await page.locator('.lr-experiment').evaluate(e=>{
    const input=JSON.parse(e.getAttribute('data-probe')!);
    const memory=e.querySelector('[data-testid="representation-memory"]')!;
    return {input,model:Number(memory.getAttribute('data-model')),memory:JSON.parse(memory.getAttribute('data-hidden')!),memoryOutput:JSON.parse(memory.getAttribute('data-output')!),progress:Number(e.getAttribute('data-trace-progress')),cards:[...e.querySelectorAll('.lr-model-card')].map((card,m)=>({
      theta:JSON.parse(e.getAttribute(m?'data-sparse-theta':'data-dense-theta')!),
      hidden:JSON.parse(card.querySelector('.lr-contribution-scene')!.getAttribute('data-hidden')!),
      contributions:JSON.parse(card.querySelector('.lr-contribution-scene')!.getAttribute('data-contributions')!),
      arrows:[...card.querySelectorAll('.lr-added-vector')].map(group=>({feature:group.getAttribute('data-feature'),fraction:Number(group.getAttribute('data-fraction')),line:group.querySelector('.lr-contribution-stroke')?['x1','y1','x2','y2'].map(a=>Number(group.querySelector('.lr-contribution-stroke')!.getAttribute(a))):null})),
      outputs:[...card.querySelectorAll('.lr-output-row>output')].map(o=>o.getAttribute('aria-label')!),
    }))};
  });
  const selected=state.cards[state.model],terms=state.input.filter((v:number)=>v!==0).length,time=state.progress*(terms+2),running=[0,0];let termIndex=0;
  for(let i=0;i<5;i++)if(state.input[i]!==0){const fraction=Math.max(0,Math.min(1,time-termIndex++));for(let axis=0;axis<2;axis++)running[axis]+=selected.theta[axis*5+i]*state.input[i]*fraction;}
  running.forEach((value,axis)=>assert(close(value,state.memory[axis]),'Primary dials use every actual learned input contribution'));
  const hidden=[0,0];for(let i=0;i<5;i++)for(let axis=0;axis<2;axis++)hidden[axis]+=selected.theta[axis*5+i]*state.input[i];
  for(let i=0;i<5;i++)assert(close(state.memoryOutput[i],Math.max(0,selected.theta[10+i]+selected.theta[i]*hidden[0]+selected.theta[5+i]*hidden[1])),'Primary light strengths equal the actual tied-weight readback');
  await verifyMemoryCircuit(page);
  for(const card of state.cards){
    const sum=[0,0];
    let active=0;
    for(let feature=0;feature<5;feature++){
      const strength=state.input[feature];if(strength===0)continue;
      const learned=[card.theta[feature],card.theta[5+feature]],scaled=learned.map(v=>v*strength),from=[...sum];
      for(let k=0;k<2;k++)sum[k]+=scaled[k];
      const contribution=card.contributions[active],arrow=card.arrows[active];
      assert.equal(contribution.feature,feature);assert.equal(contribution.strength,strength);
      assert.deepEqual(contribution.learned,learned);assert.deepEqual(contribution.scaled,scaled);assert.deepEqual(contribution.from,from);assert.deepEqual(contribution.to,sum);
      if(arrow.fraction>0){assert(arrow.line);const expected=[150+from[0]*46,119-from[1]*46,150+(from[0]+scaled[0]*arrow.fraction)*46,119-(from[1]+scaled[1]*arrow.fraction)*46];for(let k=0;k<4;k++)assert(close(arrow.line[k],expected[k]),'The actual arrow runs from the previous sum to its strength-scaled tip');}
      if(final)assert.equal(arrow.fraction,1);active++;
    }
    assert.equal(card.arrows.length,active);assert.deepEqual(card.hidden,sum,'Displayed h is the actual sum of contributions');
    if(final)for(let i=0;i<5;i++){const pre=card.theta[10+i]+card.theta[i]*sum[0]+card.theta[5+i]*sum[1],expected=Math.max(0,pre);const match=card.outputs[i].match(/reconstructed output (.*)$/);assert(match,'Final readback is exposed accessibly');assert(Math.abs(Number(match[1].replace('−','-'))-expected)<=.000501,'Rendered readback equals tied weights + bias + ReLU');}
  }
}

/** Actual rendered circuit anchors must follow the bulbs after responsive layout. */
async function verifyMemoryCircuit(page:Page){
 const layout=await page.locator('.lr-memory-scene').evaluate(scene=>{
  const bounds=scene.getBoundingClientRect(),flow=scene.querySelector('.lr-memory-flow')!;
  const centres=(selector:string)=>[...scene.querySelectorAll(selector)].map(item=>{const r=item.querySelector('.lr-memory-bulb')!.getBoundingClientRect();return {x:r.x+r.width/2-bounds.x,y:r.y+r.height/2-bounds.y};});
  return {inputs:centres('.lr-memory-input'),outputs:centres('.lr-memory-output'),incoming:JSON.parse(flow.getAttribute('data-incoming')!),outgoing:JSON.parse(flow.getAttribute('data-outgoing')!),direction:flow.getAttribute('data-direction'),width:innerWidth,pulses:[...flow.querySelectorAll('.lr-memory-input-pulse')].map(pulse=>({feature:Number(pulse.getAttribute('data-feature')),axis:Number(pulse.getAttribute('data-axis'))}))};
 });
 assert.equal(layout.direction,layout.width<=600?'down':'across');
 assert.equal(layout.incoming.length,5);assert.equal(layout.outgoing.length,5);
 for(let feature=0;feature<5;feature++)for(let axis=0;axis<2;axis++){
  assert.deepEqual(layout.incoming[feature][axis][0],layout.inputs[feature],'Incoming motion begins at this actual input bulb');
  assert.deepEqual(layout.outgoing[feature][axis].at(-1),layout.outputs[feature],'Readback motion ends at this actual output bulb');
 }
 if(layout.pulses.length){assert.equal(layout.pulses.length,2,'The active input travels into both memory values');assert.equal(layout.pulses[0].feature,layout.pulses[1].feature);assert.deepEqual(layout.pulses.map(pulse=>pulse.axis),[0,1]);}
}

async function openGeometry(page:Page){const geometry=page.locator('.lr-geometry');if(await geometry.getAttribute('open')===null)await geometry.locator(':scope>summary').click();}

async function customInputChecks(browser:import('playwright-core').Browser){
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors:string[]=[],blocked:string[]=[];
 try{
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin&&!u.pathname.startsWith('/api')&&r.request().method()==='GET')return r.continue();blocked.push(r.request().url());return r.abort();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(`${base}#/learn/superposition`);const lab=page.locator('.lr-experiment');await lab.waitFor();
    await openGeometry(page);
  await lab.locator('.lr-setup>summary').click();await lab.getByRole('combobox',{name:/Starting seed/}).selectOption('7');await lab.getByRole('combobox',{name:/Importance from A/}).selectOption('1');await lab.getByRole('button',{name:'Step 64',exact:true}).click();
  await lab.locator('.lr-custom-probe>summary').click();
  for(const kind of ['All five','All zero','mixed']){
   if(kind==='mixed')for(const [i,value] of [.2,.7,0,.4,.1].entries())await lab.getByRole('slider',{name:`Test input feature ${'ABCDE'[i]}`}).fill(String(value));
   else await lab.getByRole('button',{name:kind,exact:true}).click();
   await lab.getByRole('button',{name:'Send this input',exact:true}).click();await verifyGeometryAndReadback(page,true);
  }
  await page.screenshot({path:`${dir}/custom-scaled-390.png`});
  await lab.getByRole('button',{name:'Reset',exact:true}).click();assert.equal(await lab.getAttribute('data-seed'),'7');assert.equal(await lab.getAttribute('data-ratio'),'1');assert.equal(await lab.getAttribute('data-updates'),'0');assert.equal(await lab.getAttribute('data-probe'),'[1,0,0,0,0]');await verifyGeometryAndReadback(page,true);
  await lab.getByRole('button',{name:'Teach the machine',exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector('.lr-experiment')?.getAttribute('data-updates'))>0);await lab.getByRole('button',{name:'Probe C alone',exact:true}).click();assert.equal(await lab.getAttribute('data-running'),'false','A probe during training freezes its weights');await verifyGeometryAndReadback(page,true);
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 }finally{await context.close();}
}

/** Reproduce the independent critic's fully trained short-loop label case. */
async function checkCrowdedInputs(page:Page,width:number){
 const lab=page.locator('.lr-experiment'),records:unknown[]=[];
 await openGeometry(page);
 await page.getByRole('button',{name:Number(await lab.getAttribute('data-updates'))>0?'Resume teaching':'Teach the machine',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.lr-experiment')?.getAttribute('data-updates')==='6000',null,{timeout:45000});
 assert.equal(await lab.getAttribute('data-running'),'false');
 for(const kind of ['pair','all-five','mixed']){
  if(kind==='pair')await lab.getByRole('button',{name:/^Probe most opposing pair:/}).click();
  else {
   const custom=lab.locator('.lr-custom-probe');if(await custom.getAttribute('open')===null)await custom.locator('summary').click();
   if(kind==='all-five')await lab.getByRole('button',{name:'All five',exact:true}).click();
   else for(const [i,value] of [.2,.7,0,.4,.1].entries())await lab.getByRole('slider',{name:`Test input feature ${'ABCDE'[i]}`}).fill(String(value));
   await lab.getByRole('button',{name:'Send this input',exact:true}).click();
  }
  await verifyGeometryAndReadback(page,true);
  assert.equal(await lab.locator('.lr-added-vector text,.lr-learned-ghost text').count(),0,'Signal labels never obscure true short/overlapping vector paths');
  const card=lab.locator('.lr-sparse');
  await card.evaluate(e=>e.scrollIntoView({block:'start'}));
  const positions=await card.evaluate(e=>{
   const boxes=['.lr-vector-figure','.lr-vector-figure figcaption','.lr-readout'].map(selector=>{const r=e.querySelector(selector)!.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}});
   return {terms:[...e.querySelectorAll('.lr-contribution-term')].map(term=>{const r=term.getBoundingClientRect();return {text:term.textContent,order:term.querySelector('.lr-contribution-order')!.textContent,top:r.top,bottom:r.bottom,left:r.left,right:r.right}}),plot:boxes[0],sum:boxes[1],readout:boxes[2]};
  });
  for(let i=0;i<positions.terms.length;i++){
   const term=positions.terms[i];assert.equal(Number(term.order),i+1,'External key names the real addition order');
   assert(term.bottom<=positions.plot.top,'Contribution labels stay outside the graph');
   for(let j=i+1;j<positions.terms.length;j++){const other=positions.terms[j];assert(term.right<=other.left||other.right<=term.left||term.bottom<=other.top||other.bottom<=term.top,'Contribution labels do not overlap each other');}
  }
  assert(positions.terms.every(term=>term.bottom<=positions.plot.top),'Ordered strength labels precede the exact optional plot');
  assert(positions.readout.bottom<=(width<600?844:900),'The optional exact instrument keeps its stored sum and all five outputs in view');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Crowded case has no document overflow');
  await page.screenshot({path:`${dir}/trained-${kind}-${width}.png`});
  if(kind==='all-five'){
   await lab.getByRole('button',{name:'Step motion',exact:true}).focus();await page.keyboard.press('Enter');await page.keyboard.press('Enter');
   await verifyGeometryAndReadback(page,false);assert.equal(await lab.getAttribute('data-trace-playing'),'false');
   assert.match(await card.locator('.lr-trace-explanation').innerText(),/^2 of 5 · Add B/,'Keyboard step names the current contribution outside the plot');
   await page.screenshot({path:`${dir}/trained-step-${width}.png`});
  }
  records.push({kind,positions});
 }
 return records;
}
