/** Manual local regression: isolated storage, no API or external writes, no hosted job. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {forward,type Network} from '../../src/observatory/neural/model.ts';
import {cornerNetwork,dividingNetwork,SHAPE_CORNERS} from '../../src/observatory/neural/network-shape-model.ts';
import {networkWithDisconnectedRoutes} from '../../src/observatory/neural/network-job-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??process.env.NETWORK_SHAPE_QA_OUT??'out/observatory-qa/sock-network';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],writes:string[]=[];
const numeric=(text:string)=>Number(text.replace('−','-'));
async function storedNetwork(page:Page,selector='.nshape-story'):Promise<Network>{return JSON.parse((await page.locator(selector).getAttribute('data-network'))!);}
async function noOverflow(page:Page,width:number,label:string){
  const sizes=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.scrollWidth]);
  assert.ok(sizes.every(size=>size<=width+1),`${label} at ${width}px: ${sizes}`);
}
async function inspect(page:Page,network:Network,index:number){
  await page.locator('.nshape-cases>button').nth(index).click();
  await page.getByRole('button',{name:'Inspect this pair’s exact calculation ↗',exact:true}).click();
  assert.deepEqual(await storedNetwork(page,'.nb-workbench'),network,'Inspect retains the exact displayed weights and bend setting');
  assert.deepEqual(JSON.parse((await page.locator('.nb-workbench').getAttribute('data-point'))!),[SHAPE_CORNERS[index].x,SHAPE_CORNERS[index].y],'Inspect retains the selected pair');
  assert.equal(await page.locator('.nb-full-builder').getAttribute('open'),'');
  assert.equal(await page.locator('.nshape-story').count(),0);
  await page.waitForFunction(()=>document.activeElement===document.querySelector('.nb-full-builder>summary'));
  assert.equal(await page.locator('.nb-full-builder>summary').evaluate(element=>document.activeElement===element),true,'Inspect focuses the opened builder');
}
/** Every mode is checked at all four actual supplied readings, including reduced-motion arrival. */
async function verifyPairs(page:Page,network:Network){
  assert.deepEqual(await storedNetwork(page),network);
  const expectedMatches=SHAPE_CORNERS.filter(corner=>Number(forward(network,corner.x,corner.y).p>=.5)===corner.target).length;
  assert.equal(await page.locator('.nshape-story').getAttribute('data-matches'),String(expectedMatches));
  for(let index=0;index<SHAPE_CORNERS.length;index++){
    const corner=SHAPE_CORNERS[index],run=forward(network,corner.x,corner.y),prediction=Number(run.p>=.5),scene=page.locator('.nm-machine');
    await page.locator('.nshape-cases>button').nth(index).click();
    assert.equal(await page.locator('.nshape-story').getAttribute('data-corner'),String(index));
    assert.equal(await page.locator('.nshape-cases>button').nth(index).getAttribute('aria-pressed'),'true');
    assert.equal(await scene.getAttribute('data-progress'),'0','A changed pair starts a fresh route');
    assert.ok(Math.abs(Number(await scene.getAttribute('data-probability'))-run.p)<1e-12);
    assert.equal(await scene.getAttribute('data-prediction'),String(prediction));
    assert.equal(await page.locator('.nm-result').getAttribute('data-correct'),String(prediction===corner.target));
    assert.deepEqual(await page.locator('.nm-pattern-readings strong').allTextContents(),[corner.x<0?'Dotted':'Striped',corner.y<0?'Dotted':'Striped']);
    assert.deepEqual(await page.locator('.nm-pattern-readings small').allTextContents(),[corner.x<0?'−1':'+1',corner.y<0?'−1':'+1']);
    const signals=(await page.locator('.nm-unit-response>span').allTextContents()).map(value=>value.replace('signal ',''));
    assert.equal(signals.length,run.h.length);
    signals.forEach((value,j)=>assert.ok(Math.abs(numeric(value)-run.h[j])<=.0005));
    assert.ok((await page.locator('.nm-combiner>output').innerText()).includes((run.p*100).toFixed(1)+'%'));
    const expected=(run.p*100).toFixed(1),mapButton=page.getByRole('button',{name:new RegExp(`^${corner.name}: target .*model ${expected} percent teal`)});
    assert.equal(await mapButton.count(),1,'Optional map and socks share the actual output');
    for(let phase=0;phase<3;phase++)await scene.getByRole('button',{name:'Next step →',exact:true}).click();
    assert.equal(await scene.getAttribute('data-phase'),'3');
    const contributions=await page.locator('.nshape-sum>div>span>output').allTextContents();
    contributions.slice(0,run.h.length).forEach((value,j)=>assert.ok(Math.abs(numeric(value)-run.h[j]*network.v[j])<=.005));
    const score=await page.locator('.nshape-sum>div>span').filter({hasText:'= raw score'}).locator('output').innerText();
    assert.ok(Math.abs(numeric(score)-run.logit)<=.005,'Optional arithmetic uses the same actual combined score');
    await scene.getByRole('button',{name:'Show outcome',exact:true}).click();
    assert.equal(await scene.getAttribute('data-phase'),'4');
    assert.equal(await scene.getAttribute('data-running'),'false','Reduced motion does not start a timer');
    assert.equal(await scene.getAttribute('data-progress'),'1');
    assert.equal(await page.locator('.nm-delivery').count(),1);
    const arrived=page.locator('.nm-baskets>div[data-chosen="true"]');
    assert.equal(await arrived.count(),1);
    assert.equal(await arrived.locator('strong').innerText(),prediction?'Pair them':'Keep looking','The actual decision chooses the basket, including mistakes');
  }
}
try{
  for(const width of [1440,768,390,320]){
    const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'});
    await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.pathname.startsWith('/api/'))return request.method()==='GET'&&url.pathname==='/api/observatory'?route.fulfill({contentType:'application/json',body:'{"enabled":false}'}):route.abort();if(request.method()!=='GET'){writes.push(request.method()+' '+url.pathname);return route.abort();}return url.origin===new URL(base).origin?route.continue():route.abort();});
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${base}#/learn/network`);await page.locator('.nshape-story[data-stage="1"]').waitFor();
    assert.equal(await page.locator('.nb-full-builder').getAttribute('open'),null,'The full builder begins optional');
    assert.equal(await page.locator('.nshape-map-details').getAttribute('open'),null,'Coordinate maps begin optional');
    assert.equal(await page.locator('.nshape-story').getAttribute('data-matches'),'4');
    await page.locator('.nb-full-builder>summary').click();
    await page.getByRole('slider',{name:'h1 · weight from x',exact:true}).press('End');
    const edited=await page.locator('.nb-workbench').getAttribute('data-network');
    await page.locator('.nb-full-builder>summary').click();
    await page.locator('.nshape-map-details>summary').click();
    await page.getByRole('button',{name:'Try just one neuron',exact:true}).click();
    await verifyPairs(page,dividingNetwork(45,.7));
    await noOverflow(page,width,'one calculation');
    await page.locator('.nshape-story').screenshot({path:`${out}/one-${width}.png`});
    await page.getByRole('slider',{name:/^Turn its dividing line/}).press('End');
    await page.getByRole('slider',{name:/^Shift when it says/}).press('Home');
    assert.deepEqual(await storedNetwork(page),dividingNetwork(360,-1.5),'Both one-neuron controls change the authoritative model');
    await page.getByRole('button',{name:'Connect two neurons →',exact:true}).click();
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.nshape-task-controls .nshape-two>h3'));
    assert.equal(await page.locator('.nshape-task-controls .nshape-two>h3').evaluate(element=>{const rect=element.getBoundingClientRect();return rect.top>=0&&rect.bottom<=innerHeight;}),true,'The newly focused heading is visible after the stacked-layout transition');
    await verifyPairs(page,cornerNetwork());
    assert.equal(await page.locator('.nshape-pieces figure').count(),2);
    await noOverflow(page,width,'two calculations with bends');
    await page.locator('.nshape-story').screenshot({path:`${out}/two-${width}.png`});
    for(const route of [0,1]){
      await page.getByRole('button',{name:`Disconnect neuron ${route+1}'s outgoing route`,exact:true}).click();
      await verifyPairs(page,networkWithDisconnectedRoutes(cornerNetwork(),[route]));
      await page.getByRole('button',{name:'Reconnect both routes',exact:true}).click();
    }
    for(const route of [0,1])await page.getByRole('button',{name:`Disconnect neuron ${route+1}'s outgoing route`,exact:true}).click();
    await verifyPairs(page,networkWithDisconnectedRoutes(cornerNetwork(),[0,1]));
    await page.getByRole('button',{name:'Reconnect both routes',exact:true}).click();
    await page.locator('.nj-bend-details>summary').click();
    await page.getByRole('button',{name:'Remove bends',exact:true}).click();
    await verifyPairs(page,cornerNetwork(true));
    assert.ok((await page.locator('.nshape-sum').innerText()).includes('−15.00'));
    await noOverflow(page,width,'two calculations without bends');
    await page.locator('.nshape-story').screenshot({path:`${out}/straight-${width}.png`});
    assert.equal(await page.locator('.nb-workbench').getAttribute('data-network'),edited,'Comparing all 12 cases preserves separately edited builder weights');
    // Preserve both bend settings across the explicit transfer, across both desktop and mobile.
    const inspectLinear=width===768||width===320;
    if(!inspectLinear)await page.getByRole('button',{name:'Bends on',exact:true}).click();
    await inspect(page,cornerNetwork(inspectLinear),2);
    await page.getByRole('button',{name:'Off · straight',exact:true}).click();
    assert.ok(Math.abs(Number(await page.locator('.nb-workbench').getAttribute('data-logit'))+15)<1e-12);
    assert.ok((await page.locator('.nb-example-note').innerText()).includes('2 of four target corners match'));
    // The one-neuron shift can create either ±6 bias. Its imported native control must
    // retain that value, rather than silently clamping the thumb to the old ±4 range.
    for(const offset of [-1.5,1.5]){
      await page.getByRole('button',{name:'← Back to matching socks',exact:true}).click();
      await page.waitForFunction(()=>document.activeElement===document.querySelector('.nshape-heading h2'));
      assert.equal(await page.locator('.nshape-heading h2').evaluate(element=>document.activeElement===element),true);
      if(await page.locator('.nb-full-builder').getAttribute('open')!==null)await page.locator('.nb-full-builder>summary').click();
      await page.getByRole('button',{name:'Try just one neuron',exact:true}).click();
      await page.getByRole('slider',{name:/^Shift when it says/}).press(offset<0?'Home':'End');
      const one=dividingNetwork(45,offset);
      await inspect(page,one,offset<0?0:3);
      const bias=await page.getByRole('slider',{name:'h1 · bias',exact:true}).evaluate(element=>{const input=element as HTMLInputElement;return {min:Number(input.min),max:Number(input.max),value:input.valueAsNumber};});
      assert.ok(bias.min<=one.b[0]&&bias.max>=one.b[0],'Imported bias fits the actual native slider bounds');
      assert.equal(bias.value,one.b[0],'Native control shows the exact imported bias');
      await noOverflow(page,width,`imported bias ${one.b[0]}`);
    }
    // A disconnected effective weight must survive the same explicit inspection transfer.
    await page.getByRole('button',{name:'← Back to matching socks',exact:true}).click();
    if(await page.locator('.nb-full-builder').getAttribute('open')!==null)await page.locator('.nb-full-builder>summary').click();
    await page.getByRole('button',{name:"Disconnect neuron 1's outgoing route",exact:true}).click();
    const disconnected=networkWithDisconnectedRoutes(cornerNetwork(),[0]);
    await inspect(page,disconnected,0);
    assert.ok(Math.abs(Number(await page.locator('.nb-workbench').getAttribute('data-output'))-forward(disconnected,-1,1).p)<1e-12,'Builder receives the actual disconnected network output');
    checks.push(`${width}px: sock-first optional-map flow, all actual model cases, causal disconnects and reduced-motion baskets, line controls, exact pair/weight imports including disconnected routes and ±6 bias, preserved builder edits, focus, no overflow`);
    await context.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  await writeFile(`${out}/report.json`,JSON.stringify({base,checks,errors,writes,paidCalls:0},null,2));
  console.log(JSON.stringify({checks,errors,writes,out},null,2));
}finally{await browser.close();}
