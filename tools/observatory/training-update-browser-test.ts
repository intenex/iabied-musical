/** Exact local model continuity, undo and stale-trace regression. No external/API writes. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createNetwork,dataset,forward,metrics,trainStep} from '../../src/observatory/neural/model.ts';
import {trainingUpdate,nearestTrainingExample} from '../../src/observatory/neural/training-update-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.TRAINING_UPDATE_QA_OUT??'out/observatory-qa/thirtyninth-neural-audit';
const errors:string[]=[],blocked:string[]=[],results:unknown[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
async function number(p:Page,selector:string,attribute:string){return Number(await p.locator(selector).getAttribute(attribute));}
async function verifyMaps(p:Page,network:ReturnType<typeof createNetwork>){
  const maps=await p.locator('.nt-piece-grid .nt-piece').evaluateAll(pieces=>pieces.map(piece=>[...piece.querySelectorAll('rect[data-value]')].map(rect=>Number(rect.getAttribute('data-value')))));
  assert.equal(maps.length,network.w.length);
  for(let j=0;j<maps.length;j++)for(let i=0;i<18*18;i++){const x=((i%18)+.5)/9-1,y=1-(Math.floor(i/18)+.5)/9,f=forward(network,x,y);assert.ok(Math.abs(maps[j][i]-f.h[j]*network.v[j])<1e-12,`Actual piece ${j+1}, cell ${i}`);}
}
let failure:string|undefined;
try {
  for(const viewport of [{width:1440,height:960},{width:390,height:640},{width:320,height:568}].filter(v=>!process.env.TRAINING_UPDATE_WIDTH||v.width===Number(process.env.TRAINING_UPDATE_WIDTH))){
    const context=await browser.newContext({viewport,serviceWorkers:'block'});
    await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET'||u.origin!==new URL(base).origin||u.pathname.startsWith('/api/')){blocked.push(u.pathname);return route.abort();}return route.continue();});
    const p=await context.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
    await p.goto(`${base}#/learn/training`);await p.locator('.nt-training').waitFor();await p.evaluate(()=>document.fonts.ready);
    await p.getByRole('button',{name:'100 updates',exact:true}).click();
    await p.locator('.nt-job-inspection>summary').click();
    await p.locator('.nt-full-view-toggle').click();
    await p.locator('.nt-current-update>summary').click();await p.locator('.nt-update').waitFor();
    const data=dataset('xor','train',64);let expected=createNetwork(6);for(let i=0;i<100;i++)expected=trainStep(expected,data,.6);
    const point:[number,number]=[data[0].x,data[0].y],r=trainingUpdate(expected,data,.6,0,nearestTrainingExample(data,point),point);
    assert.equal(await number(p,'.nt-update','data-before-step'),100);
    for(const [attribute,value] of Object.entries({'data-old-weight':r.oldWeight,'data-new-weight':r.newWeight,'data-gradient':r.slope,'data-before-score':r.beforePrediction,'data-after-score':r.afterPrediction}))assert.ok(Math.abs(await number(p,'.nt-update',attribute)-value)<1e-12,attribute);
    await p.getByRole('button',{name:'Follow this error backward',exact:false}).click();
    const graph=p.locator(viewport.width>650?'.nt-update-network-wide':'.nt-update-network-tall');assert(await graph.isVisible());
    assert(!(await p.locator(viewport.width>650?'.nt-update-network-tall':'.nt-update-network-wide').isVisible()));
    await p.locator('.nt-update-route-stage').evaluate(el=>{el.scrollIntoView({block:'start'});scrollBy(0,-(innerHeight-110));});
    const pointerStart=await p.getByRole('button',{name:'Play backward trace',exact:true}).boundingBox();assert(pointerStart&&pointerStart.y>=viewport.height/2&&pointerStart.y+pointerStart.height<=viewport.height);
    await p.getByRole('button',{name:'Play backward trace',exact:true}).click();
    const visibleTransport=await p.locator('.nt-update-route-controls').boundingBox(),outputNode=await graph.locator('[data-node=out]').boundingBox();
    assert(visibleTransport&&visibleTransport.y>=0&&visibleTransport.y+visibleTransport.height<=viewport.height);assert(outputNode&&outputNode.y>=0&&outputNode.y+outputNode.height<=viewport.height);
    await p.screenshot({path:`${out}/verified-${viewport.width}-pointer-play.png`});
    await p.waitForFunction(()=>document.querySelectorAll('.nt-route-error[data-lit=true]').length>=2);
    await p.getByRole('button',{name:'Pause backward trace',exact:true}).click();
    await p.getByRole('button',{name:'Play backward trace',exact:true}).waitFor();await p.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));const paused=await p.locator('.nt-update-route-caption>span').innerText();await p.waitForTimeout(1200);assert.equal(await p.locator('.nt-update-route-caption>span').innerText(),paused);
    await p.getByRole('button',{name:'Play backward trace',exact:true}).click();await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.getByRole('button',{name:'Play backward trace',exact:true}).waitFor();await p.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));const offscreenPaused=await p.locator('.nt-update-route-caption>span').innerText();await p.waitForTimeout(1200);assert.equal(await p.locator('.nt-update-route-caption>span').innerText(),offscreenPaused);
    while(await p.getByRole('button',{name:'Step backward →',exact:true}).getAttribute('aria-disabled')!=='true')await p.getByRole('button',{name:'Step backward →',exact:true}).click();
    assert.equal(await graph.locator('.nt-route-error[data-lit=true]').count(),3);await p.screenshot({path:`${out}/verified-${viewport.width}-pointer-step.png`});
    await graph.screenshot({path:`${out}/verified-${viewport.width}-route.png`});
    await p.getByRole('button',{name:'Combine all 64 examples',exact:false}).focus();await p.getByRole('button',{name:'Combine all 64 examples',exact:false}).press('Enter');
    assert(await p.locator('.nt-update-scene>h4').evaluate(e=>document.activeElement===e));
    assert.match(await p.locator('.nt-update-average').innerText(),/Sum ÷ 64/);
    await p.locator('.nt-update-scene').screenshot({path:`${out}/verified-${viewport.width}-average.png`});
    const apply=p.getByRole('button',{name:'Apply one real update to this network',exact:false});await apply.focus();await apply.press('Enter');
    await p.waitForFunction(()=>document.querySelector('.nt-update')?.getAttribute('data-applied')==='true');
    assert.equal(await number(p,'.nt-training','data-step'),101);await verifyMaps(p,r.after);
    assert.ok(Math.abs(await number(p,'.nt-probe','data-probability')-forward(r.after,...point).p)<1e-12);
    assert(await p.locator('.nt-update-receipt>h4').evaluate(e=>document.activeElement===e));
    const afterText=await p.locator('.nt-update-score>strong').innerText();
    await p.getByRole('button',{name:'Before update',exact:true}).click();assert.notEqual(await p.locator('.nt-update-score>strong').innerText(),afterText);
    assert.equal(await number(p,'.nt-training','data-step'),101,'Replay must not rewind the live model');
    await p.getByRole('button',{name:'After update',exact:true}).click();
    await p.locator('.nt-update-receipt').screenshot({path:`${out}/verified-${viewport.width}-receipt.png`});
    await p.locator('.nt-current-update>summary').click();
    assert.equal(await number(p,'.nt-training','data-step'),101,'Collapsing the trace does not rewind the model');
    await p.locator('.nt-job-inspection>summary').click();
    await p.locator('.nt-job-inspection>summary').click();
    await p.locator('.nt-current-update>summary').click();
    assert.equal(await p.locator('.nt-update').getAttribute('data-applied'),'true','Both disclosure levels preserve the applied receipt');
    assert.equal(await p.locator('.nt-update-score>strong').innerText(),afterText);
    await p.getByRole('button',{name:'Undo this update',exact:true}).click();
    assert.equal(await number(p,'.nt-training','data-step'),100);await verifyMaps(p,expected);assert.ok(Math.abs(await number(p,'.nt-probe','data-probability')-forward(expected,...point).p)<1e-12);
    assert(await apply.evaluate(e=>document.activeElement===e));
    await apply.click();await p.getByRole('button',{name:'Trace the next update',exact:false}).click();
    assert.equal(await number(p,'.nt-update','data-before-step'),101);assert.equal(await number(p,'.nt-training','data-step'),101);
    assert.ok(Math.abs(await number(p,'.nt-update','data-old-weight')-r.newWeight)<1e-12);
    await p.getByRole('button',{name:'One update',exact:true}).click();assert.equal(await p.locator('.nt-update').getAttribute('data-stale'),'true');
    assert.equal(await p.getByRole('button',{name:'Apply one real update to this network',exact:false}).count(),0);
    await p.getByRole('button',{name:'Trace the current model',exact:true}).click();assert.equal(await number(p,'.nt-update','data-before-step'),102);
    await p.locator('.nt-setup>summary').click();await p.locator('.nw-choice-group').filter({hasText:'Hidden layer size'}).getByRole('button',{name:'2',exact:true}).click();
    assert.equal(await p.locator('.nt-update').getAttribute('data-stale'),'true');await p.getByRole('button',{name:'Trace the current model',exact:true}).click();
    assert.equal(await number(p,'.nt-update','data-before-step'),0);assert.match(await p.locator('.nt-update-context').innerText(),/2 hidden neurons/);
    await p.getByRole('button',{name:'Parcel weight · straight boundary',exact:true}).click();assert.equal(await p.locator('.nt-update').getAttribute('data-stale'),'true');await p.getByRole('button',{name:'Trace the current model',exact:true}).click();
    await p.locator('.nt-training-measurement>summary').click();await p.getByRole('slider',{name:'Learning rate · size of each adjustment',exact:true}).fill('0.75');
    assert.equal(await p.locator('.nt-update').getAttribute('data-stale'),'true');await p.getByRole('button',{name:'Trace the current model',exact:true}).click();assert.equal(await number(p,'.nt-update','data-rate'),.75);
    await p.emulateMedia({reducedMotion:'reduce'});await p.locator('.nt-update-stages button').nth(1).click();await p.getByRole('button',{name:'Show complete route',exact:true}).click();
    assert.equal(await graph.locator('.nt-route-error[data-lit=true]').count(),3);assert.equal(await graph.locator('.nt-route-error[data-flow=true]').count(),0);
    const animation=await graph.locator('.nt-route-error').first().evaluate(e=>getComputedStyle(e).animationName);assert.equal(animation,'none');
    const overflow=await p.evaluate(()=>({body:document.body.scrollWidth,doc:document.documentElement.scrollWidth,viewport:innerWidth}));assert(overflow.body<=viewport.width+1&&overflow.doc<=viewport.width+1,JSON.stringify(overflow));
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    if(viewport.width===320){for(let i=0;i<10;i++)await p.getByRole('button',{name:'100 updates',exact:true}).click();assert.equal(await number(p,'.nt-training','data-step'),1000);await p.getByRole('button',{name:'Trace the current model',exact:true}).click();await p.locator('.nt-update-stages button').nth(2).click();assert(await p.getByRole('button',{name:'Apply one real update to this network',exact:false}).isDisabled());}

    results.push({viewport,exactUpdate:true,exactUndo:true,staleNetworkDataWidthRate:true,reducedMotion:true,pointerStart,offscreenPaused:true,overflow,loss:[metrics(expected,data).loss,metrics(r.after,data).loss]});
    await context.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
}catch(error){failure=String(error);throw error;}finally{await writeFile(`${out}/training-update-receipt.json`,JSON.stringify({base,passed:!failure,failure,results,errors,blocked},null,2));await browser.close();}
console.log(JSON.stringify({passed:!failure,results,errors,blocked}));
