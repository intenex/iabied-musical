/** Manual local regression for the editable activation → readout → softmax trace. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page,type Locator} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {createTextTraining,trainTextUpdates,textEncode,textArgmax,type TextContext} from '../../src/observatory/neural/text-loop-model.ts';
import {patchTextActivations,patchLogitContributions,type ActivationPatchMode} from '../../src/observatory/neural/activation-patch-model.ts';
const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/';
const out=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/thirtyseventh-neural-audit/repair';
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const model=trainTextUpdates(createTextTraining(),80).model;
const receipt:{base:string;runs:unknown[];errors:string[];blocked:string[]}={base,runs:[],errors:[],blocked:[]};
await mkdir(out,{recursive:true});
const signed=(value:number)=>`${value<0?'−':'+'}${Math.abs(value).toFixed(3)}`;
const percent=(value:number)=>`${(value*100).toFixed(1)}%`;
const amount=(value:number)=>value>0&&value<.001?value.toExponential(2):value.toFixed(4);
const close=(a:number,b:number)=>assert(Math.abs(a-b)<1e-10,`${a} differs from ${b}`);
async function frame(p:Page,control:Locator){
 const lens=p.locator('.ap-causal-lens');await lens.waitFor();await p.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 const a=await control.evaluate(e=>e.getBoundingClientRect().toJSON()),b=await lens.evaluate(e=>e.getBoundingClientRect().toJSON());
 assert(a.top>=-1&&a.bottom<=p.viewportSize()!.height+1,`Control outside viewport: ${JSON.stringify(a)}`);
 assert(b.top>=-1&&b.bottom<=p.viewportSize()!.height+1,`Causal trace outside viewport: ${JSON.stringify(b)}`);
 const clipped=await lens.locator('output,select').evaluateAll(es=>es.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>({tag:e.tagName,text:e.textContent,width:e.clientWidth,scroll:e.scrollWidth})));
 assert.deepEqual(clipped,[],'Numerical trace must remain readable');return {control:a,lens:b};
}
async function verify(p:Page,units:number[],mode:ActivationPatchMode='replace',strength=1,donor='blue bird',recipient='red key'){
 const lens=p.locator('.ap-causal-lens'),candidate=Number(await lens.getAttribute('data-candidate'));
 const t=patchTextActivations(model,textEncode(donor) as TextContext,textEncode(recipient) as TextContext,units,strength,mode);
 close(Number(await lens.getAttribute('data-score-change')),patchLogitContributions(model,t.delta,candidate).total);
 close(Number(await lens.getAttribute('data-probability-change')),t.intervened.probabilities[candidate]-t.recipient.probabilities[candidate]);
 for(const row of await lens.locator('[data-score-token]').all()){
  const token=Number(await row.getAttribute('data-score-token')),scores=row.locator('[data-original-score]');
  close(Number(await scores.getAttribute('data-original-score')),t.recipient.logits[token]);close(Number(await scores.getAttribute('data-edited-score')),t.intervened.logits[token]);
  assert.equal(((await scores.textContent())??'').replace(/\s+/g,' ').trim(),`${signed(t.recipient.logits[token])} → ${signed(t.intervened.logits[token])}`);
  assert.equal(((await row.locator('output').last().textContent())??'').replace(/\s+/g,' ').trim(),`${percent(t.recipient.probabilities[token])} → ${percent(t.intervened.probabilities[token])}`);
 }
 const route=lens.locator('[data-route-delta]');if(await route.count()){
  const unit=Number(await lens.getAttribute('data-unit'));close(Number(await route.getAttribute('data-route-delta')),t.delta[unit]);assert.equal(await route.innerText(),signed(t.delta[unit]));close(Number(await lens.locator('[data-route-weight]').getAttribute('data-route-weight')),model.output[candidate][unit]);close(Number(await lens.locator('[data-route-product]').getAttribute('data-route-product')),t.delta[unit]*model.output[candidate][unit]);assert.equal(await lens.locator('[data-route-weight]').innerText(),signed(model.output[candidate][unit]));assert.equal(await lens.locator('[data-route-product]').innerText(),signed(t.delta[unit]*model.output[candidate][unit]));
 }
 const normalization=JSON.parse((await lens.getAttribute('data-normalization'))!);
 for(let i=0;i<2;i++){const run=i?t.intervened:t.recipient;close(normalization.amounts[i].candidate,Math.exp(run.logits[candidate]-normalization.offset));close(normalization.amounts[i].total,run.logits.reduce((sum,l)=>sum+Math.exp(l-normalization.offset),0));close(normalization.amounts[i].candidate/normalization.amounts[i].total,run.probabilities[candidate]);assert.equal(((await lens.locator('.ap-lens-normalize>div').nth(i).locator('output').textContent())??'').replace(/\s+/g,' ').trim(),`${amount(normalization.amounts[i].candidate)} ÷ ${amount(normalization.amounts[i].total)} ≈ ${percent(run.probabilities[candidate])}`);}
 for(let i=0;i<2;i++){const bar=lens.locator('.ap-pool-total').nth(i),values=normalization.amounts[i],scale=Math.max(...normalization.amounts.map((a:{total:number})=>a.total));close(Number(await bar.getAttribute('data-amount')),values.total);close(Number(await bar.getAttribute('data-scale')),scale);assert(Math.abs(await bar.evaluate(e=>parseFloat((e as HTMLElement).style.width))-values.total/scale*100)<1e-4);const selected=bar.locator('.ap-pool-candidate');close(Number(await selected.getAttribute('data-amount')),values.candidate);assert(Math.abs(await selected.evaluate(e=>parseFloat((e as HTMLElement).style.width))-values.candidate/values.total*100)<1e-4);assert.equal(await lens.locator('.ap-pool-run').nth(i).locator('output').innerText(),percent((i?t.intervened:t.recipient).probabilities[candidate]));}
 assert.equal(await lens.locator('.ap-lens-answer strong').innerText(),['<start>','end','the','red','blue','key','bird','opens','door','visits','garden','sings','.'][textArgmax(t.intervened.probabilities)]);
 return {candidate,scoreChange:await lens.getAttribute('data-score-change'),probabilityChange:await lens.getAttribute('data-probability-change')};
}
try{
 for(const [width,height,motion] of ([[390,844,'reduce'],[390,844,'no-preference'],[1440,1000,'reduce'],[1440,1000,'no-preference'],[390,600,'reduce'],[320,600,'reduce']] as const).filter(([width,height])=>(process.env.ACTIVATION_CAUSAL_QA_SHORT_ONLY!=='1'||height===600)&&(!process.env.ACTIVATION_CAUSAL_QA_WIDTH||width===Number(process.env.ACTIVATION_CAUSAL_QA_WIDTH)))){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:motion});
  try{
   await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(u.origin!==new URL(base).origin||/^\/api(?:\/|$)/.test(u.pathname)||!['GET','HEAD'].includes(q.method())){receipt.blocked.push(q.url());return r.abort();}return r.continue();});
   const p=await context.newPage();p.on('pageerror',e=>receipt.errors.push(e.message));await p.goto(`${base}#/learn/text-loop`);await p.getByRole('button',{name:'Train 80 updates'}).click();await p.locator('.tl-patch-lab>summary').click();await p.locator('.ap-demo').waitFor();await p.evaluate(()=>document.fonts.ready);
   const states:any[]=[];
   const unit=p.locator('.ap-unit').first();await unit.focus();await p.keyboard.press('Enter');assert.equal(await unit.evaluate(e=>e===document.activeElement),true);
   states.push({control:'h1',...await verify(p,[0]),frame:await frame(p,unit)});
   assert.match(await p.locator('.ap-lens-explanation').innerText(),/score fell.*alternatives shrank more/);
   await p.screenshot({path:`${out}/h1-${width}-${height}-${motion}.png`});
   if(width===390&&height===844&&motion==='reduce'){const math=p.locator('.ap-lens-math>summary');await math.click();assert(await p.locator('.ap-lens-scores').isVisible());await verify(p,[0]);await math.click();await unit.focus();await p.keyboard.press('Enter');await p.keyboard.press('Enter');await frame(p,unit);}
   const candidate=p.getByRole('combobox',{name:'Follow a next token'});await candidate.selectOption('7');states.push({control:'candidate',...await verify(p,[0]),frame:await frame(p,candidate)});
   await candidate.selectOption('donor');
   const strength=p.getByRole('slider',{name:'Intervention strength'});await strength.focus();await p.keyboard.press('Home');assert.equal(await strength.inputValue(),'0');states.push({control:'zero-strength',...await verify(p,[0],'replace',0),frame:await frame(p,strength)});const scroll=await p.evaluate(()=>scrollY);await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>scrollY),scroll,'Native ticks keep the working frame');assert.equal(await strength.evaluate(e=>e===document.activeElement),true);await verify(p,[0],'replace',.05);await p.keyboard.press('End');states.push({control:'full-strength',...await verify(p,[0]),frame:await frame(p,strength)});
   const erase=p.getByRole('button',{name:'Erase to zero',exact:true});await erase.click();states.push({control:'erase',...await verify(p,[0],'erase'),frame:await frame(p,erase)});
   const all=p.getByRole('button',{name:'Erase all 8'});await all.click();states.push({control:'all',...await verify(p,[0,1,2,3,4,5,6,7],'erase'),frame:await frame(p,all)});
   const copy=p.getByRole('button',{name:'Copy donor values',exact:true});await copy.click();await verify(p,[0,1,2,3,4,5,6,7]);
   const last=p.locator('.ap-unit').last();await last.focus();await p.keyboard.press('Space');states.push({control:'h8-removed-from-full-copy',...await verify(p,[0,1,2,3,4,5,6]),frame:await frame(p,last)});await p.keyboard.press('Space');states.push({control:'h8-restored',...await verify(p,[0,1,2,3,4,5,6,7]),frame:await frame(p,last)});
   const clear=p.getByRole('button',{name:'Clear selection',exact:true});await clear.click();states.push({control:'clear',...await verify(p,[]),frame:await frame(p,clear)});
   const recipient=p.locator('.ap-recipient>select');await recipient.selectOption('blue key');states.push({control:'recipient',...await verify(p,[],'replace',1,'blue bird','blue key'),frame:await frame(p,recipient)});
   const donor=p.locator('.ap-donor>select');await donor.selectOption('red bird');states.push({control:'donor',...await verify(p,[],'replace',1,'red bird','blue key'),frame:await frame(p,donor)});
   const reset=p.getByRole('button',{name:'Reset ↺',exact:true});await reset.click();states.push({control:'reset',...await verify(p,[]),frame:await frame(p,reset)});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);receipt.runs.push({width,height,motion,states});console.log(`Activation causal trace ${width}×${height} ${motion}: actual readout, normalization, keyboard and working frames passed.`);
  }finally{await context.close();}
 }
 assert.deepEqual(receipt.errors,[]);assert.deepEqual(receipt.blocked,[]);
}finally{await browser.close();await writeFile(`${out}/results.json`,JSON.stringify(receipt,null,2));}
