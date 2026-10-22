/** Manual local regression: isolated storage, no API or external writes, no hosted job. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {forward} from '../../src/observatory/neural/model.ts';
import {cornerNetwork,SHAPE_CORNERS} from '../../src/observatory/neural/network-shape-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??process.env.NETWORK_SHAPE_QA_OUT??'out/observatory-qa/twentyseventh-neural-audit';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],writes:string[]=[];
async function challenge(page:Page){
  for(let i=0;i<4;i++)await page.getByRole('button',{name:'Next step →',exact:true}).click();
  await page.getByRole('button',{name:'Try the four-corner challenge →',exact:true}).click();
  await page.locator('.nshape-story').waitFor();
}
try{
  for(const width of [1440,768,390,320]){
    const context=await browser.newContext({viewport:{width,height:950},reducedMotion:'reduce'});
    await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());if(url.pathname.startsWith('/api/'))return request.method()==='GET'&&url.pathname==='/api/observatory'?route.fulfill({contentType:'application/json',body:'{"enabled":false}'}):route.abort();if(request.method()!=='GET'){writes.push(request.method()+' '+url.pathname);return route.abort();}return url.origin===new URL(base).origin?route.continue():route.abort();});
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${base}#/learn/network`);await page.locator('.ns-story[data-step="0"]').waitFor();
    assert.equal(await page.locator('.nshape-story').count(),0,'Second act does not add first-screen controls');
    await page.locator('.nb-full-builder > summary').click();await page.getByRole('slider',{name:'h1 · weight from x',exact:true}).press('End');const edited=await page.locator('.nb-workbench').getAttribute('data-network');await page.locator('.nb-full-builder > summary').click();
    await challenge(page);assert.equal(await page.locator('.nb-workbench').getAttribute('data-network'),edited);
    assert.equal(await page.locator('.nshape-story').getAttribute('data-matches'),'3');
    assert.equal(await page.locator('.nshape-heading h2').evaluate(element=>document.activeElement===element),true,'Opening the second act focuses its heading');
    await page.getByRole('slider',{name:'Turn the line',exact:true}).press('End');await page.getByRole('slider',{name:'Slide the line',exact:true}).press('Home');
    const one=JSON.parse((await page.locator('.nshape-story').getAttribute('data-network'))!);
    for(const corner of SHAPE_CORNERS){const expected=(forward(one,corner.x,corner.y).p*100).toFixed(1);assert.equal(await page.getByRole('button',{name:new RegExp(`^${corner.name}: target .*model ${expected} percent teal`)}).count(),1);}
    const sizes=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.scrollWidth]);assert.ok(sizes.every(size=>size<=width+1),`one calculation at ${width}px: ${sizes}`);
    await page.locator('.nshape-story').screenshot({path:`${out}/one-${width}.png`});
    await page.getByRole('button',{name:'Use two calculations →',exact:true}).click();assert.equal(await page.locator('.nshape-story').getAttribute('data-matches'),'4');assert.deepEqual(JSON.parse((await page.locator('.nshape-story').getAttribute('data-network'))!),cornerNetwork());
    for(let i=0;i<SHAPE_CORNERS.length;i++){
      await page.getByRole('button',{name:SHAPE_CORNERS[i].name,exact:true}).click();
      assert.equal(await page.locator('.nshape-story').getAttribute('data-corner'),String(i));
      const run=forward(cornerNetwork(),SHAPE_CORNERS[i].x,SHAPE_CORNERS[i].y);
      assert.ok((await page.locator('.nshape-probe>p').innerText()).includes((run.p*100).toFixed(1)+'% teal'));
      assert.equal(await page.locator('.nshape-pieces figure').count(),2);
    }
    await page.getByRole('button',{name:'Upper right',exact:true}).click();
    await page.locator('.nshape-story').screenshot({path:`${out}/two-${width}.png`});
    await page.getByRole('button',{name:'Remove bends',exact:true}).click();assert.equal(await page.locator('.nshape-story').getAttribute('data-matches'),'2');assert.deepEqual(JSON.parse((await page.locator('.nshape-story').getAttribute('data-network'))!),cornerNetwork(true));
    assert.ok((await page.locator('.nshape-sum').innerText()).includes('−15.00'));
    assert.ok((await page.locator('.nshape-footer').innerText()).includes('2 of these four targets match'));
    await page.locator('.nshape-story').screenshot({path:`${out}/straight-${width}.png`});
    const twoSizes=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.scrollWidth]);assert.ok(twoSizes.every(size=>size<=width+1),`two calculations at ${width}px: ${twoSizes}`);
    await page.getByRole('button',{name:'Bends on',exact:true}).click();assert.equal(await page.locator('.nshape-story').getAttribute('data-matches'),'4');
    assert.equal(await page.locator('.nb-workbench').getAttribute('data-network'),edited,'The original builder remains edited throughout comparison');
    const inspectLinear=width===768||width===320;
    if(inspectLinear)await page.getByRole('button',{name:'Remove bends',exact:true}).click();
    await page.getByRole('button',{name:'Lower left',exact:true}).click();
    await page.getByRole('button',{name:'Inspect this example in the full builder ↗',exact:true}).click();
    assert.deepEqual(JSON.parse((await page.locator('.nb-workbench').getAttribute('data-network'))!),cornerNetwork(inspectLinear),'Inspect retains displayed bends and weights');
    assert.deepEqual(JSON.parse((await page.locator('.nb-workbench').getAttribute('data-point'))!),[-1,-1],'Inspect retains selected corner');
    assert.equal(await page.locator('.nb-full-builder').getAttribute('open'),'');assert.equal(await page.locator('.nshape-story').count(),0);
    await page.getByRole('button',{name:'Off · straight',exact:true}).click();const builder=JSON.parse((await page.locator('.nb-workbench').getAttribute('data-network'))!);assert.equal(builder.linear,true);assert.ok(Math.abs(Number(await page.locator('.nb-workbench').getAttribute('data-logit'))+15)<1e-12);assert.ok((await page.locator('.nb-example-note').innerText()).includes('2 of four target corners match'));
    if(width===390){await page.goto(`${base}#/learn/training`);await page.getByRole('button',{name:'100 updates',exact:true}).click();assert.match(await page.locator('.nw-status').innerText(),/100 updates/);}
    checks.push(`${width}px: first path, line controls, exact 4-corner math, all coordinated corners, bends, reversible builder preservation, explicit inspect, no overflow`);
    await context.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  await writeFile(`${out}/report.json`,JSON.stringify({base,checks,errors,writes,paidCalls:0,reference:{url:'https://playground.tensorflow.org/',operated:'Tanh training and Linear activation comparison; coordinated hidden response fields and combined output inspected in Chrome.'}},null,2));
  console.log(JSON.stringify({checks,errors,writes,out},null,2));
}finally{await browser.close();}
