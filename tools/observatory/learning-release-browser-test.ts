/** Manual release-preview checks. Uses isolated browser storage and blocks every API endpoint. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type BrowserContext,type Page} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {LEARNING_DRILLS,LEARNING_KEY,LEARNING_TOPICS,MAX_LEARNING_ATTEMPTS} from '../../src/observatory/learning-model.ts';
import {LEARNING_QUESTIONS} from '../../src/observatory/learning-questions.ts';

const base=(process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/explore/').replace(/#.*$/,'').replace(/\/?$/,'/');
const output=process.env.OBSERVATORY_QA_OUT??new URL('../../out/observatory-qa/learning-release/',import.meta.url).pathname;
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[];
const errors:string[]=[];
const assetFailures:string[]=[];
const builtAssets=new Set<string>();
const developmentAssets=new Set<string>();
const apiRequests:{method:string;path:string}[]=[];
const origin=new URL(base).origin;

async function isolated(seed?:string):Promise<{context:BrowserContext;page:Page}> {
  const context=await browser.newContext({viewport:{width:320,height:1000},reducedMotion:'reduce'});
  if(seed)await context.addInitScript(({key,raw})=>{
    if(localStorage.getItem(key)===null)localStorage.setItem(key,raw);
  },{key:LEARNING_KEY,raw:seed});
  await context.route('**/api/**',route=>{
    const request=route.request();const path=new URL(request.url()).pathname;
    apiRequests.push({method:request.method(),path});
    return request.method()==='GET'&&path==='/api/observatory'
      ?route.fulfill({contentType:'application/json',body:'{"enabled":false}'})
      :route.abort('blockedbyclient');
  });
  const page=await context.newPage();page.setDefaultTimeout(15_000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{
    const url=new URL(response.url());
    if(url.origin!==origin||!['script','stylesheet'].includes(response.request().resourceType()))return;
    if(response.status()>=400)assetFailures.push(`${response.status()} ${url.pathname}`);
    if(/\/assets\/[^/]+\.(?:js|css)$/.test(url.pathname))builtAssets.add(url.pathname);
    if(/^\/(?:@vite\/|@react-refresh|src\/)/.test(url.pathname))developmentAssets.add(url.pathname);
  });
  page.on('requestfailed',request=>{
    const url=new URL(request.url());
    if(url.origin===origin&&['script','stylesheet'].includes(request.resourceType()))assetFailures.push(`${request.failure()?.errorText} ${url.pathname}`);
  });
  return {context,page};
}
async function room(page:Page,route:string){
  await page.goto(`${base}#/${route}`);
  await page.locator('.ob-loading').waitFor({state:'hidden'});
  assert.equal(await page.locator('.ob-error').count(),0,`${route} opens without the room error boundary`);
}
async function fits(page:Page,width:number){
  const bounds=await page.evaluate(()=>({body:document.body.scrollWidth,document:document.documentElement.scrollWidth}));
  assert.ok(bounds.body<=width+1&&bounds.document<=width+1,`${width}px document overflow: ${JSON.stringify(bounds)}`);
}
async function question(page:Page,index:number,total=LEARNING_DRILLS.length){
  assert.equal(await page.locator('.ob-learning-question-nav p strong').innerText(),`Question ${index+1} of ${total}`);
  assert.equal(await page.locator('.ob-learning-current .ob-checkpoint').count(),1,'Exactly one question is rendered');
}

try {
  const {context,page}=await isolated();
  try {
    for(const width of [320,768]){
      await page.setViewportSize({width,height:1000});
      await room(page,'progress');await page.locator('.pc-network-stage').waitFor();
      await fits(page,width);
      assert.equal(await page.locator('.pc-receipt-empty').count(),0,'Fresh practice does not lead with an empty history panel');
      const firstChoice=await page.locator('.ob-checkpoint-options>label').first().boundingBox();
      assert(firstChoice&&firstChoice.y+firstChoice.height<900,'A new visitor can see an answer choice in the first phone viewport');
      const navigation=await page.locator('.ob-learning-question-nav').boundingBox();
      const prompt=await page.locator('.ob-checkpoint-options').boundingBox();
      assert(navigation&&prompt&&navigation.y>prompt.y+prompt.height,'The question comes before browsing controls');
      assert.equal(await page.locator('.pc-next-invitation').count(),0,'Fresh practice leads directly to the question');
      await page.locator('#learning-drills-title').focus();await page.keyboard.press('Tab');
      assert.equal(await page.locator('#practice-topic').evaluate(element=>element===document.activeElement),true,'Tab reaches the visible question controls before the optional atlas');
      assert.equal(await page.locator('.ob-map-topic').count(),LEARNING_TOPICS.length);
      for(const node of await page.locator('.ob-map-topic').all()){
        const bounds=await node.boundingBox();assert.ok(bounds&&bounds.width>=44&&bounds.height>=44,'Every topic has a usable native target');
      }
      await page.locator('.ob-constellation-panel').screenshot({path:`${output}/constellation-${width}.png`});
      for(const topic of LEARNING_TOPICS){
        for(const key of ['Space','Enter']){
          const star=page.getByRole('button',{name:new RegExp(`^Practice ${topic.label};`)});
          await star.focus();await page.keyboard.press(key);
          await page.waitForFunction(()=>document.activeElement?.id==='learning-drills-title');
          assert.equal(new URL(page.url()).hash,'#/progress',`${key} must preserve the application route`);
          assert.equal(await star.getAttribute('aria-current'),'true');
          const filter=page.locator('.ob-learning-topic-filter button').filter({hasText:new RegExp(`^${topic.label}`)});
          assert.equal(await filter.getAttribute('aria-pressed'),'true');
          const topicDrills=LEARNING_DRILLS.filter(item=>item.topic===topic.id);
          await question(page,0,topicDrills.length);
          assert.equal(await page.locator('.ob-checkpoint-options legend').innerText(),topicDrills[0].question);
        }
      }
      await fits(page,width);
      await page.locator('.ob-learning-drills').screenshot({path:`${output}/question-reader-${width}.png`});
      checks.push(`${width}px map and reader fit; all ten native topic controls support Space and Enter, retain the route, select the topic, and focus the practice heading`);
    }

    await page.getByRole('button',{name:'All topics',exact:true}).click();
    const seen=new Set<string>();
    for(let index=0;index<LEARNING_DRILLS.length;index++){
      await question(page,index);
      const expected=LEARNING_DRILLS[index];
      assert.equal(await page.locator('.ob-learning-question-nav p span').innerText(),expected.title);
      assert.equal(await page.locator('.ob-checkpoint-options legend').innerText(),expected.question);
      assert.equal(await page.locator('.ob-checkpoint-feedback').innerText(),'','Explanations remain hidden before an answer');
      assert.equal(await page.locator('.ob-checkpoint-options input:checked').count(),0,'Question changes clear the previous choice');
      seen.add(expected.id);
      assert.equal(await page.getByRole('button',{name:'← Previous',exact:true}).isDisabled(),index===0);
      assert.equal(await page.getByRole('button',{name:'Next →',exact:true}).isDisabled(),index===LEARNING_DRILLS.length-1);
      if(index<LEARNING_DRILLS.length-1){
        await page.locator('.ob-checkpoint-options input').first().check();
        await page.getByRole('button',{name:'Next →',exact:true}).click();
      }
    }
    assert.equal(seen.size,18,'Every authored transfer question is reachable');
    for(let index=LEARNING_DRILLS.length-2;index>=0;index--){
      await page.getByRole('button',{name:'← Previous',exact:true}).click();await question(page,index);
      assert.equal(await page.locator('.ob-checkpoint-options legend').innerText(),LEARNING_DRILLS[index].question);
    }
    checks.push('The one-question reader reaches all 18 questions forward and backward, disables its endpoints, clears choices, and withholds explanations');
    await page.locator('#practice-topic').selectOption('signals');
    const wrong=LEARNING_DRILLS[0].choices.find(choice=>choice.id!==LEARNING_DRILLS[0].correctId)!;
    await page.getByRole('radio',{name:wrong.text,exact:true}).check();
    await page.getByRole('button',{name:'Check my prediction',exact:false}).click();
    await page.getByRole('button',{name:'Find another question →',exact:true}).click();
    await page.waitForFunction(()=>document.activeElement?.id==='learning-drills-title');
    await question(page,1);
    assert.equal(await page.locator('.ob-checkpoint-feedback').innerText(),'','The final topic-question continuation does not strand a missed answer on the same question');
    checks.push('A missed final question in a topic continues to a different unanswered question, with fresh feedback and correct focus');

    await room(page,'learn/training');
    await page.getByRole('link',{name:'Explore this chapter with the guide',exact:false}).click();
    const guide=page.getByLabel('Your question or objection');await guide.waitFor();
    assert.equal(new URL(page.url()).hash,'#/guide/neural-training');
    assert.equal(await guide.inputValue(),LEARNING_QUESTIONS['neural-training']);
    await guide.fill('Synthetic edited workshop question.');
    assert.equal(await guide.inputValue(),'Synthetic edited workshop question.');
    assert.equal(await page.getByRole('button',{name:'Send to the guide',exact:false}).isDisabled(),true);
    assert.equal(apiRequests.filter(request=>request.method==='POST').length,0);
    checks.push('Training opens the correct editable manual guide prefill; no question is sent automatically');
  }finally{await context.close();}

  const now=Date.now()-1000;
  const poisoned=JSON.stringify({version:1,records:[{id:'unregistered-imported-question',topic:'signals',attempts:MAX_LEARNING_ATTEMPTS,firstCorrect:true,solvedAt:now,lastAttemptAt:now}]});
  const {context:poisonContext,page:poisonPage}=await isolated(poisoned);
  try {
    await room(poisonPage,'progress');await poisonPage.locator('.pc-history>summary').click();await poisonPage.locator('.ob-learning-xp strong').waitFor();
    assert.equal(await poisonPage.locator('.ob-learning-xp strong').innerText(),'0');
    assert.equal(await poisonPage.locator('.ob-learning-log-status').innerText(),'');
    assert.match(await poisonPage.locator('.ob-learning-storage').innerText(),/unreadable or partially invalid learning log was recovered/);
    const first=LEARNING_DRILLS[0],correct=first.choices.find(choice=>choice.id===first.correctId)!;
    await poisonPage.getByRole('radio',{name:correct.text,exact:true}).check();
    await poisonPage.getByRole('button',{name:'Check my prediction',exact:false}).click();
    assert.equal(await poisonPage.locator('.ob-learning-xp strong').innerText(),'10','Unknown IDs cannot consume the cap and prevent new correct answers');
    assert.equal(await poisonPage.getByRole('link',{name:'View my learning map →',exact:true}).count(),0,'The practice view has a real continuation instead of a self-link');
    await poisonPage.getByRole('button',{name:'Try the next question →',exact:true}).click();
    await poisonPage.waitForFunction(()=>document.activeElement?.id==='learning-drills-title');
    await question(poisonPage,1);
    assert.equal(await poisonPage.locator('.ob-checkpoint-feedback').innerText(),'','Continuing starts a fresh prediction');
    const saved=await poisonPage.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}'),LEARNING_KEY);
    assert.equal(saved.records.length,1);assert.equal(saved.records[0].id,first.id);assert.equal(saved.records[0].attempts,1);assert.ok(saved.records[0].solvedAt);
    await poisonPage.reload();await poisonPage.locator('.pc-history>summary').click();await poisonPage.locator('.ob-learning-xp strong').waitFor();
    assert.equal(await poisonPage.locator('.ob-learning-xp strong').innerText(),'10');
    checks.push('An unknown-ID record at the attempt cap is recovered without blocking a new correct answer; the valid record and XP survive reload');
  }finally{await poisonContext.close();}

  assert.deepEqual(errors,[]);assert.deepEqual(assetFailures,[]);
  assert.equal(apiRequests.filter(request=>request.method==='POST').length,0);
  assert.ok(builtAssets.size>0,`The preview must serve built JavaScript/CSS assets; development modules observed: ${[...developmentAssets].slice(0,5).join(', ')||'none'}`);
  assert.equal(developmentAssets.size,0,'A release preview must not serve development modules');
  checks.push('Built assets load without failures, no page errors occur, and every API endpoint is blocked or stubbed');
  await writeFile(`${output}/report.json`,JSON.stringify({base,status:'passed',checks,errors,assetFailures,builtAssetCount:builtAssets.size,apiRequests,paidCalls:0},null,2));
  console.log(JSON.stringify({passed:checks.length,checks,errors,output},null,2));
}catch(error){
  await writeFile(`${output}/report.json`,JSON.stringify({base,status:'failed',failure:error instanceof Error?error.message:String(error),checks,errors,assetFailures,builtAssetCount:builtAssets.size,developmentAssets:[...developmentAssets],apiRequests,paidCalls:0},null,2));
  throw error;
}finally{await browser.close();}
