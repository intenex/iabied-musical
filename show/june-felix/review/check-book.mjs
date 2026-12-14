// Manual, local-only checks for the self-contained 720p interlude player.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {launch} from '../../../render/browser.ts';

const folder=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('.',import.meta.url));
const url=pathToFileURL(join(folder,'index.html')).href;
const browser=await launch();
try {
  const {films}=JSON.parse(readFileSync(join(folder,'chapters.js'),'utf8').split('const programme=')[1].trim().slice(0,-1));
  const page=await browser.newPage({viewport:{width:1400,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
  page.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))errors.push(r.url())});
  const at=id=>page.locator('#'+id);
  const main=page.locator('video');
  async function ready(file){
    await page.waitForFunction(src=>{
      const v=document.querySelector('video');
      return v.readyState>=2&&!v.seeking&&v.getAttribute('src')===src;
    },file);
    assert(await at('warning').isHidden());
  }
  const f=()=>main.evaluate(v=>Math.floor(v.currentTime*30+1e-5));
  const question=films.questions.chapters[0];
  const scene=films['act-one'].chapters[1];
  const back='#'+scene.id+'/landscape/47';
  await page.goto(url+back);
  await ready('act-one.mp4');
  assert.equal(await f(),scene.start+47);
  assert.equal(await at('title').innerText(),scene.title);
  const count=await page.locator('#parts button').count();
  assert.equal(count,Object.keys(films).length);
  await page.evaluate(async()=>{
    const img=new Image();
    img.src='chapters.jpg';
    await img.decode();
    if(img.width!==programme.cols*288||img.height!==programme.rows*162)throw Error('Bad sheet');
  });
  for(const lang of ['en','ja','zh-Hans']){
    await at('captions').selectOption(lang);
    const expected=scene.cues[lang].find(([a,b])=>a<=47/30&&b>47/30);
    assert(expected);
    await page.waitForFunction(([lang,text])=>{
      const t=[...document.querySelector('video').textTracks].find(t=>t.mode==='showing');
      return t?.language===lang&&t.activeCues?.[0]?.text===text;
    },[lang,expected[2]]);
  }
  await at('branch').click();
  await ready('questions.mp4');
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.15);
  assert.equal(await at('title').innerText(),question.title);
  assert.equal(await at('captions').inputValue(),'zh-Hans');
  await at('branch').click();
  await ready('act-one.mp4');
  assert.equal(await f(),scene.start+47);
  assert(await main.evaluate(v=>v.paused));
  await at('branch').click();
  await ready('questions.mp4');
  await main.evaluate((v,n)=>{v.currentTime=(n-5)/30},question.frames);
  await ready('act-one.mp4');
  assert.equal(await f(),scene.start+47);
  await at('chapters').locator('button').last().click();
  await page.waitForFunction(()=>!document.querySelector('video').paused);
  await main.evaluate(v=>{v.currentTime=v.duration-.25});
  await ready('act-two.mp4');
  assert.equal(await at('title').innerText(),films['act-two'].chapters[0].title);
  await main.evaluate(v=>v.pause());
  console.log('Three active subtitle tracks, both returns from a question, Act I to Act II passed.');
  let chapters=0,copies=0;
  for(const part of Object.values(films)){
    for(const [view,file] of Object.entries(part.files)){
      for(const [i,c] of part.chapters.entries()){
        const n=Math.min(c.frames-1,Math.floor(c.frames*.61));
        const h='#'+[c.id,view,n].join('/');
        await page.goto(url+h);
        await page.waitForFunction(t=>document.getElementById('title').textContent===t,c.title);
        await ready(file);
        assert.equal(await f(),c.start+n,h);
        assert.equal(await at('download').getAttribute('href'),file);
        assert.equal(await at('captions').isVisible(),!!part.chapters.some(ch=>ch.cues.en?.length));
        assert.equal(await at('chapters').locator('[aria-current=true] strong').textContent(),c.title);
        assert.equal(await at('branch').isVisible(),c.id.includes('~')||films.questions.chapters.some(q=>q.id.startsWith(c.id+'~')));
        assert(!(await at(view).isDisabled()));
        const dims=await main.evaluate(v=>[v.videoWidth,v.videoHeight]);
        assert.deepEqual(dims,view==='portrait'?[720,1280]:[1280,720]);
        assert.equal(await at('chapters').locator('button').count(),part.chapters.length);
        if(part.files.portrait&&i===0){
          const other=view==='landscape'?'portrait':'landscape';
          await at(other).click();
          await ready(part.files[other]);
          assert.equal(await f(),c.start+n);
          await page.keyboard.press('p');
          await ready(file);
          assert.equal(await f(),c.start+n);
          await page.keyboard.press('b');
          assert.equal(new URL(page.url()).hash,h);
        }
        chapters++;
      }
      copies++;
    }
  }
  console.log(copies,'MP4s and',chapters,'chapter links, frame numbers, camera and subtitle controls checked.');
  for(const [hash,file] of [[back,'act-one.mp4'],['#20/portrait/1890','curtain-portrait.mp4'],['#06~learn-values/landscape/32','questions.mp4']]){
    await page.goto(url+hash);
    await ready(file);
    for(const width of [320,353,375,386,412,436,590,620,621,701,780,915,920,940,941,1024,1131,1181,1310,1410]){
      await page.setViewportSize({width,height:width<450?814:940});
      const overflow=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth);
      assert(overflow<=1,width+' px overflow '+overflow);
      if(process.env.REVIEW_SAMPLES&&[386,920,1310].includes(width)){
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:join(process.env.REVIEW_SAMPLES,file+'-'+width+'.jpg'),quality:94});
      }
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Three layouts across 20 widths, all media local.');
}finally{
  await browser.close();
}
