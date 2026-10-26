import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
const base=process.env.OBSERVATORY_BASE_URL??'http://localhost:5188';
const out=process.env.OBSERVATORY_QA_DIR??'out/observatory-qa/forty-ninth-neural';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const results:unknown[]=[];
try{
 for(const width of [320,390,1440])for(const reducedMotion of ['no-preference','reduce'] as const){
  const ctx=await browser.newContext({viewport:{width,height:1000},reducedMotion});const blocked:string[]=[],errors:string[]=[];
  await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(u.origin===new URL(base).origin&&r.method()==='GET'&&!u.pathname.startsWith('/api/'))return route.continue();blocked.push(`${r.method()} ${r.url()}`);return route.abort();});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(`${base}/explore/#/learn/transformer`);
  await p.locator('.tf-exact > summary').click();
  const lab=p.locator('.ln-lab');await lab.waitFor();const storage=await p.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));
  assert.equal(await lab.getAttribute('open'),null);assert.equal(await lab.locator('.ln-body').count(),0);
  const mainProbabilities=await p.locator('.tf-distribution').innerHTML();
  await lab.locator(':scope>summary').focus();await p.keyboard.press('Enter');await lab.locator('.ln-body').waitFor();await p.evaluate(()=>document.fonts.ready);assert.equal(await lab.getAttribute('data-playing'),'false');assert.equal(await lab.getAttribute('data-stage'),'0');
  await lab.evaluate(e=>e.scrollIntoView({block:'start'}));
  const first=await lab.locator('.ln-actions').boundingBox();assert.ok(first&&first.y+first.height<844,'first action and response fit phone height');
  const read=async()=>JSON.parse((await lab.getAttribute('data-trace'))!);
  const initial=await read();assert.deepEqual(initial.input,[-1,1,3,5]);assert.equal(initial.mean,2);assert.equal(initial.variance,5);
  initial.normalized.forEach((v:number,i:number)=>assert.ok(Math.abs(v-[-3,-1,1,3][i]/Math.sqrt(5.00001))<1e-12));
  await lab.getByRole('button',{name:'Subtract mean',exact:false}).click();assert.equal(await lab.getAttribute('data-stage'),'1');
  await lab.getByRole('button',{name:'Divide by spread',exact:false}).click();assert.equal(await lab.getAttribute('data-stage'),'2');
  const shift=lab.getByRole('slider',{name:'Shared offset',exact:true});await shift.focus();await shift.press('ArrowRight');assert.equal(await shift.evaluate(e=>e===document.activeElement),true);
  const shifted=await read();assert.deepEqual(shifted.input,[0,2,4,6]);assert.deepEqual(shifted.normalized,initial.normalized);
  const geometry=await lab.evaluate(e=>({overflow:document.documentElement.scrollWidth>innerWidth,svgFonts:[...e.querySelectorAll('svg text')].map(t=>parseFloat(getComputedStyle(t).fontSize)*e.querySelector('svg')!.getBoundingClientRect().width/320),controls:[...e.querySelectorAll('button,input,summary')].filter(n=>n.getBoundingClientRect().height>0).map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})),transitions:[...e.querySelectorAll('.ln-dot')].map(n=>getComputedStyle(n).transitionDuration)}));
  assert.equal(geometry.overflow,false);assert.ok(geometry.svgFonts.every(n=>n>=12));assert.ok(geometry.controls.every(n=>n.w>=44&&n.h>=44));if(reducedMotion==='reduce')assert.ok(geometry.transitions.every(v=>v==='0s'));
  await lab.evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(550);await p.screenshot({path:`${out}/normalized-${width}-${reducedMotion}.jpg`});
  await lab.getByRole('button',{name:'Make all four equal'}).click();const flat=await read();assert.deepEqual(flat.input,[3,3,3,3]);assert.deepEqual(flat.normalized,[0,0,0,0]);assert.ok(Number.isFinite(flat.divisor));
  await lab.getByRole('checkbox',{name:'Try per-coordinate scale'}).check();assert.equal(await lab.getAttribute('data-stage'),'3');assert.deepEqual((await read()).output,[0,.5,-.5,0]);
  await lab.getByRole('button',{name:'Try a shared shift'}).click();const affine=await read();affine.output.forEach((v:number,i:number)=>assert.ok(Math.abs(v-(affine.normalized[i]*[1,.5,1.5,-1][i]+[0,.5,-.5,0][i]))<1e-12));
  await lab.locator('.ln-math>summary').click();const source=lab.getByRole('link',{name:'Ba, Kiros'});assert.equal(await source.getAttribute('href'),'https://arxiv.org/abs/1607.06450');assert.equal(await source.getAttribute('target'),'_blank');
  // The external destination stays blocked in this local-only test. The native new-tab contract preserves our exact run.
  const sourceState=await lab.getAttribute('data-trace');const popupPromise=p.waitForEvent('popup');await source.click();const popup=await popupPromise;await popup.close();assert.equal(await lab.getAttribute('data-trace'),sourceState);assert.equal(new URL(p.url()).hash,'#/learn/transformer');await lab.locator('.ln-math>summary').click();
  if(width===390&&reducedMotion==='no-preference'){await lab.getByRole('button',{name:'Play normalization',exact:true}).click();await p.waitForFunction(()=>document.querySelector('.ln-lab')?.getAttribute('data-stage')==='3');assert.equal(await lab.getAttribute('data-playing'),'false');}
  await lab.getByRole('button',{name:'Replay',exact:true}).click();await lab.getByRole('button',{name:'Play normalization',exact:true}).click();assert.equal(await lab.getAttribute('data-playing'),'true');await lab.getByRole('button',{name:'Pause normalization',exact:true}).click();const paused=await lab.getAttribute('data-stage');await p.waitForTimeout(2800);assert.equal(await lab.getAttribute('data-stage'),paused);
  await lab.getByRole('button',{name:'Play normalization',exact:true}).click();await lab.locator(':scope>summary').click();assert.equal(await lab.getAttribute('data-playing'),'false');await lab.locator(':scope>summary').click();assert.equal(await lab.getAttribute('data-trace'),sourceState);
  await lab.getByRole('button',{name:'Play normalization',exact:true}).click();await p.locator('h1').first().scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('.ln-lab')?.getAttribute('data-playing')==='false',undefined,{timeout:2000});
  assert.equal(await p.locator('.tf-distribution').innerHTML(),mainProbabilities);assert.deepEqual(await p.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}})),storage);assert.deepEqual(errors,[]);assert.ok(blocked.every(u=>u==='GET https://arxiv.org/abs/1607.06450'));
  results.push({width,reducedMotion,geometry,arithmetic:true,offsetInvariance:true,flatAndAffine:true,keyboard:true,newTabStatePreserved:true,disclosurePause:true,offscreenPause:true,storageUnchanged:true});await ctx.close();
 }
 await writeFile(`${out}/result.json`,JSON.stringify({passed:true,results},null,2));console.log(JSON.stringify({passed:true,cases:results.length}));
}finally{await browser.close();}
