/** Manual local QA. Fresh browser storage; only local GETs are allowed, with /api blocked. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type BrowserContext,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {LEARNING_DRILLS,LEARNING_KEY} from '../../src/observatory/learning-model.ts';
import {getPracticePath} from '../../src/observatory/practice-paths.ts';
const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5188/explore/').split('#')[0];
const out=process.env.PRACTICE_RETURN_QA_OUT??process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/practice-return';
const receipts:{name:string;width:number;evidence?:unknown}[]=[];
const blocked:string[]=[];const errors:string[]=[];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY,'--force-color-profile=srgb']});
async function ready(p:Page,section:string){
  await p.waitForFunction(s=>document.querySelector('.ob-app')?.getAttribute('data-route')===s&&!document.querySelector('.ob-loading'),section);
  await p.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  assert.equal(await p.locator('main .ob-error').count(),0,'Room failed to open');
}
async function go(p:Page,hash:string){await p.goto(base+hash);await ready(p,hash.slice(2).split(/[/?]/)[0]);}
const log=(p:Page)=>p.evaluate(key=>localStorage.getItem(key),LEARNING_KEY);
async function context(width:number):Promise<BrowserContext>{
  const c=await browser.newContext({viewport:{width,height:width===1440?1000:844},reducedMotion:'reduce'});
  await c.route('**/*',async r=>{const request=r.request(),url=new URL(request.url());if(url.origin!==new URL(base).origin||/^\/api(?:\/|$)/.test(url.pathname)||request.method()!=='GET'){blocked.push(request.method()+' '+url.origin+url.pathname);await r.abort();}else await r.continue();});
  c.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));return c;
}
let active:Page|undefined;
try{
  const c=await context(1440),p=await c.newPage();active=p;
  for(const drill of LEARNING_DRILLS){
    await go(p,`#/progress/${drill.id}`);
    await p.getByRole('heading',{name:drill.title,exact:true}).waitFor();
    assert.equal(await p.locator('.ob-checkpoint-result').count(),0,'A direct practice link must not reveal the answer');
    const before=await log(p);
    await p.getByRole('radio',{name:drill.choices.find(choice=>choice.id!==drill.correctId)!.text,exact:true}).check();
    await p.getByRole('radio',{name:'A guess',exact:true}).check();
    assert(await p.getByRole('radio',{name:drill.choices.find(choice=>choice.id!==drill.correctId)!.text,exact:true}).isChecked(),'The selected prediction must remain selected');
    await p.getByRole('button',{name:/Check my prediction/}).click();
    const recorded=await log(p);assert.notEqual(recorded,before);
    const activity=getPracticePath(drill.id)!;
    assert.equal(await p.locator('.ob-practice-next>p:not(.ob-kicker)').innerText(),activity.action);
    const link=p.locator('.ob-practice-next a');
    assert.equal(await link.getAttribute('href'),`${activity.href}?practice=${drill.id}`);
    if(drill.id==='drill-signal'){await link.scrollIntoViewIfNeeded();await p.screenshot({path:out+'/feedback-1440.png'});}
    await link.focus();await link.press('Enter');await ready(p,activity.href.slice(2).split('/')[0]);
    await p.getByRole('complementary',{name:'Return to your practice question'}).waitFor();
    assert.equal(await log(p),recorded,'Entering an activity must not change learning evidence');
    assert.equal(await p.locator('.ob-practice-return strong').innerText(),activity.label);
    await p.getByRole('link',{name:/Return to your prediction/}).click();await ready(p,'progress');
    await p.getByRole('heading',{name:drill.title,exact:true}).waitFor();
    assert.equal(await p.locator('.ob-checkpoint-result').count(),0,'Return must ask for a fresh prediction');
    assert.equal(await log(p),recorded,'Returning must not change learning evidence');
    receipts.push({name:'authored-detour-'+drill.id,width:1440,evidence:{href:activity.href,returned:drill.id}});
  }
  for(const area of ['header','footer'] as const){
    await go(p,'#/progress/drill-signal');
    await p.getByRole('radio',{name:'Add more wolf photos on snow.',exact:true}).check();
    await p.getByRole('button',{name:/Check my prediction/}).click();
    const recorded=await log(p);
    await p.locator('.ob-practice-next a').click();await ready(p,'learn');
    const activityUrl=p.url();
    await p.locator(area).getByRole('link',{name:area==='header'?'Research':'Research collection',exact:true}).click();await ready(p,'research');
    assert(p.url().endsWith('#/research?practice=drill-signal'),`${area} navigation must retain the exact practice question`);
    assert.equal(await p.locator('.ob-practice-return').count(),1);
    assert.equal(await log(p),recorded,`${area} navigation must not change learning evidence`);
    await p.reload();await ready(p,'research');
    assert.equal(await p.locator('.ob-practice-return').count(),1,'The return must survive reloading another room');
    assert.equal(await log(p),recorded);
    await p.goBack();await ready(p,'learn');
    assert.equal(p.url(),activityUrl,'Back must restore the authored activity with its practice context');
    await p.getByRole('link',{name:/Return to your prediction/}).click();await ready(p,'progress');
    await p.getByRole('heading',{name:'Signal or shortcut?',exact:true}).waitFor();
    assert.equal(await p.locator('.ob-checkpoint-result').count(),0);
    assert.equal(await log(p),recorded);
    assert(await p.locator('#learning-drills-title').evaluate(el=>el===document.activeElement));
    await p.getByText('Returned after studying. This answer is practice; it won’t count as a delayed retest.').waitFor();
    receipts.push({name:`${area}-room-navigation-reload-back-and-exact-return`,width:1440});
  }
  await c.close();
  for(const width of [390,320]){
    const c=await context(width),p=await c.newPage();active=p;
    await go(p,'#/progress/drill-signal?journey=first-steps&stop=generalization');
    await p.getByRole('heading',{name:'Signal or shortcut?',exact:true}).waitFor();
    await p.getByRole('radio',{name:'Add more wolf photos on snow.',exact:true}).check();
    await p.getByRole('button',{name:/Check my prediction/}).click();
    const recorded=await log(p);
    const repair=p.locator('.ob-practice-next a');await repair.focus();await repair.press('Enter');await ready(p,'learn');
    assert(p.url().includes('practice=drill-signal')&&p.url().includes('journey=first-steps')&&p.url().includes('stop=generalization'));
    await p.reload();await ready(p,'learn');
    assert.equal(await p.locator('.ob-practice-return').count(),1,'The return must survive a reload');
    await p.getByRole('combobox',{name:'Your experiment'}).selectOption('attention');await ready(p,'learn');
    await p.getByRole('heading',{name:'Ask for a color. Find its shape.',exact:true}).waitFor();
    assert(p.url().includes('practice=drill-signal'),'Changing a destination must retain practice context');
    await p.goBack();await ready(p,'learn');
    await p.getByRole('heading',{name:'Does it work on examples it never learned from?',exact:true}).waitFor();
    await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:`${out}/activity-${width}.png`});
    const back=p.getByRole('link',{name:/Return to your prediction/});
    const bounds=await back.boundingBox();assert(bounds&&bounds.width<=width&&bounds.height>=44);
    await back.focus();await back.press('Enter');await ready(p,'progress');
    await p.getByRole('heading',{name:'Signal or shortcut?',exact:true}).waitFor();
    assert.equal(await p.locator('.ob-checkpoint-result').count(),0);
    assert.equal(await log(p),recorded);
    assert(await p.locator('#learning-drills-title').evaluate(el=>el===document.activeElement),'Returning must focus the practice heading');
    assert.equal(await p.locator('.ob-practice-return').count(),0);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
    await p.screenshot({path:`${out}/return-${width}.png`});
    const unknownBefore=await log(p);
    await go(p,'#/learn/neuron?practice=drill-retired&return=https%3A%2F%2Fexample.com');
    assert.equal(await p.locator('.ob-practice-return').count(),0,'Unknown IDs must not create a return');
    await go(p,'#/progress/drill-retired');
    await p.getByText('That practice question isn’t in this edition. Here is a fresh prediction.').waitFor();
    await p.getByRole('heading',{name:'Signal or shortcut?',exact:true}).waitFor();
    assert.equal(await log(p),unknownBefore);
    receipts.push({name:'phone-reload-destination-back-keyboard-return-and-stale-id',width,evidence:{bounds}});
    await c.close();
  }
  for(const afterStudy of [true,false]){
    const c=await context(390),p=await c.newPage();active=p;
    const old=Date.now()-3*24*60*60*1000;
    await c.addInitScript(({key,old})=>localStorage.setItem(key,JSON.stringify({version:1,records:[{id:'drill-signal',topic:'signals',attempts:1,firstCorrect:true,firstConfidence:'unsure',solvedAt:old,lastAttemptAt:old}]})),{key:LEARNING_KEY,old});
    await go(p,afterStudy?'#/learn/generalization?practice=drill-signal':'#/progress/drill-signal');
    if(afterStudy){const before=await log(p);await p.getByRole('link',{name:/Return to your prediction/}).click();await ready(p,'progress');assert.equal(await log(p),before);await p.getByText('Returned after studying. This answer is practice; it won’t count as a delayed retest.').waitFor();}
    await p.getByRole('radio',{name:'Test wolves on grass and dogs on snow.',exact:true}).check();
    await p.getByRole('button',{name:/Check my prediction/}).click();
    const saved=JSON.parse((await log(p))!);
    assert.equal(saved.records[0].attempts,2);
    assert.equal(saved.records[0].solvedAt,old);
    assert.equal(saved.records[0].retestedAt===undefined,afterStudy,'Studying must not earn a delayed-retest marker; an ordinary delayed answer still can');
    receipts.push({name:afterStudy?'studied-return-is-practice-after-three-days':'ordinary-delayed-retest-preserved',width:390});
    await c.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await writeFile(out+'/report.json',JSON.stringify({base,receipts,errors,blocked},null,2));
  console.log(JSON.stringify({passed:receipts.length,errors,blocked,out}));
}catch(error){
  if(active&&!active.isClosed())await active.screenshot({path:out+'/failure.png'}).catch(()=>{});
  await writeFile(out+'/report.json',JSON.stringify({base,receipts,errors,blocked,error:String(error)},null,2));throw error;
}finally{await browser.close();}
