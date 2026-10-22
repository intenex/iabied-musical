/** Manual local check: progressive questions and distinct saved history, with no provider calls. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {NO_APP_COPY} from '../../render/browser.ts';
import {NEURAL_CONCEPT_CHECKS} from '../../src/observatory/neural-concept-checks.ts';
import {LEARNING_KEY} from '../../src/observatory/learning-model.ts';

const base=process.env.OBSERVATORY_QA_URL??'http://127.0.0.1:5195/explore/';
const output=process.env.OBSERVATORY_QA_OUT??'out/observatory-qa/neural-concepts';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chromium',headless:true,args:[NO_APP_COPY]});
const checks:string[]=[],errors:string[]=[],unexpectedRequests:string[]=[];
try{
  for(const width of [1440,320]){
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
    await context.route('**/api/**',route=>{
      if(route.request().method()==='GET'&&new URL(route.request().url()).pathname==='/api/observatory')return route.fulfill({contentType:'application/json',body:'{"enabled":false}'});
      unexpectedRequests.push(route.request().url());return route.abort('blockedbyclient');
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    try{
      for(const [chapter,check] of Object.entries(NEURAL_CONCEPT_CHECKS)){
        await page.goto(`${base}#/learn/${chapter}`);
        await page.getByRole('heading',{name:'Check the idea',exact:true}).waitFor();
        const beginner=page.locator('.nw-chapter > .ob-checkpoint'),deeper=page.locator('.nw-deeper-checkpoint');
        assert.equal(await deeper.getAttribute('open'),null,'Technical challenge starts closed');
        assert.equal(await beginner.getByRole('radio').count(),6,'Only the three choices and confidence choices are exposed here');
        await beginner.getByRole('radio',{name:check.choices.find(c=>c.id===check.correctId)!.text,exact:true}).check();
        await beginner.getByRole('button',{name:/Check my prediction/}).click();
        await beginner.getByText('Your prediction holds.',{exact:true}).waitFor();
        const sizes=await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.scrollWidth]);
        assert.ok(sizes.every(size=>size<=width+1),`${chapter} fits ${width}px`);
        await deeper.locator('summary').click();
        await deeper.getByRole('heading',{name:'A deeper challenge',exact:true}).waitFor();
        assert.equal(await deeper.getByRole('radio').count(),6,'Original challenge remains available');
        if(chapter==='network'){
          await deeper.getByRole('radio',{name:'No. The layers collapse to one affine score and its straight boundary.',exact:true}).check();
          await deeper.getByRole('button',{name:/Check my prediction/}).click();
          await deeper.getByText('Your prediction holds.',{exact:true}).waitFor();
          await beginner.screenshot({path:`${output}/concept-${width}.png`});
        }
        // An in-app chapter change must close the optional detail and reset the visible question.
        await page.locator('#nw-chapter-picker').selectOption(chapter==='neuron'?'network':'neuron');
        await page.waitForURL(`**/#/learn/${chapter==='neuron'?'network':'neuron'}`);
        assert.equal(await page.locator('.nw-deeper-checkpoint').getAttribute('open'),null);
        assert.equal(await page.locator('.nw-chapter > .ob-checkpoint .ob-checkpoint-result').count(),0);
      }
      checks.push(`${width}px: all ten concepts and optional original challenges open, answers work, page fits, chapter changes close depth and clear feedback`);
      await page.goto(`${base}#/progress`);await page.reload();await page.locator('.pc-network-stage').waitFor();
      const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}'),LEARNING_KEY);
      assert.equal(saved.records.length,11,'Ten concept answers and one separate original challenge survive cold start');
      for(const check of Object.values(NEURAL_CONCEPT_CHECKS))assert.equal(saved.records.find((r:{id:string})=>r.id===check.id)?.attempts,1);
      assert.equal(saved.records.find((r:{id:string})=>r.id==='neural-network')?.attempts,1);
      await page.locator('.pc-history > summary').click();
      assert.equal(await page.locator('.ob-learning-xp strong').innerText(),'110');
      for(const trail of ['first-steps','inside-networks']){
        await page.goto(`${base}#/journey/${trail}`);await page.reload();
        await page.locator('.jy-count').waitFor();
        assert.equal(await page.locator('.jy-count').innerText(),'4 / 5 with local activity',`${trail}: beginner answers count on cold trail entry`);
        assert.equal(await page.locator('.jy-stop.answered').count(),4,`${trail}: one answered marker per related stop`);
        assert.equal(await page.locator('.jy-stop.unrecorded').count(),1,`${trail}: unrelated room or research stop stays unrecorded`);
      }
      const afterTrails=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}'),LEARNING_KEY);
      assert.deepEqual(afterTrails,saved,'Opening trails adds no record or duplicate credit');
      checks.push(`${width}px: both neural trails recognize beginner checks after reload; original and beginner network answers make one stop; visits leave saved history unchanged`);
      await page.goto(`${base}#/learn/network`);
      const beginner=page.locator('.nw-chapter > .ob-checkpoint');
      await beginner.getByRole('radio',{name:NEURAL_CONCEPT_CHECKS.network.choices[0].text,exact:true}).check();
      await beginner.getByRole('button',{name:/Check my prediction/}).click();
      const retry=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'{}'),LEARNING_KEY);
      assert.equal(retry.records.find((r:{id:string})=>r.id==='neural-concept-network')?.attempts,2);
      assert.equal(retry.records.find((r:{id:string})=>r.id==='neural-network')?.attempts,1);
      checks.push(`${width}px: cold progress restores 110 unique XP; concept retry leaves original question history untouched`);
    }finally{await context.close();}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(unexpectedRequests,[]);
  console.log(JSON.stringify({status:'passed',checks,errors,unexpectedRequests}));
}finally{
  await writeFile(`${output}/result.json`,JSON.stringify({checks,errors,unexpectedRequests},null,2));
  await browser.close();
}
