// Manual, local-only checks for the self-contained 720p interlude player.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {existsSync,readFileSync} from 'node:fs';
import {launch} from '../../../render/browser.ts';

const folder=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('.',import.meta.url));
const url=pathToFileURL(join(folder,'index.html')).href;
const browser=await launch();
try {
  const {films,stills}=JSON.parse(readFileSync(join(folder,'chapters.js'),'utf8').split('const programme=')[1].trim().slice(0,-1));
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
        const prop=await at('propRoom').evaluate(async a=>{
          const image=a.querySelector('img');
          await image.decode();
          return [a.hash,image.getAttribute('src'),image.naturalWidth,image.naturalHeight];
        });
        assert.deepEqual(prop.slice(1),['sets/props/'+prop[0].slice(1).replace('/','-')+'.avif',672,672]);
        for(const [key,dir] of [['interior','rooms'],['exterior','outside']]){
          const shot=await at(key).evaluate(a=>[a.hash,a.querySelector('img').getAttribute('src')]);
          assert.equal(shot[1],'sets/'+dir+'/'+shot[0].slice(1).replace('/','-')+'.avif');
          assert(existsSync(join(folder,shot[1])));
        }
        assert.equal(await at('captions').isVisible(),!!part.chapters.some(ch=>ch.cues.en?.length));
        assert.equal(await at('chapters').locator('[aria-current=true] strong').textContent(),c.title);
        assert.equal(await at('branch').isVisible(),c.id.includes('~')||films.questions.chapters.some(q=>q.id.startsWith(c.id+'~')));
        assert(!(await at(view).isDisabled()));
        assert.equal(await at('performer').isVisible(),part===films.studio);
        if(part===films.studio){
          const actor=c.actor;
          assert.equal(await at('gesture').textContent(),c.performance);
          assert.equal(await at('rigFile').getAttribute('href'),'actors/'+actor+'.blend');
          assert.equal(await at('portraitLink').getAttribute('href'),'sets/cast/'+actor+'.avif');
          assert.equal(await at('portraitFile').getAttribute('href'),await at('portraitLink').getAttribute('href'));
          const dims=await at('headshot').evaluate(async p=>{
            await p.decode();
            return [p.naturalWidth,p.naturalHeight];
          });
          assert.deepEqual(dims,[2880,3600]);
          for(const file of await at('performer').locator('a').evaluateAll(as=>as.map(a=>a.href))){
            assert(existsSync(fileURLToPath(file)),file);
          }
        }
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
  const examples=[[back,'act-one.mp4'],['#20/portrait/1890','curtain-portrait.mp4'],['#06~learn-values/landscape/32','questions.mp4']];
  if(films.studio)examples.push(['#june/landscape/52','studio.mp4']);
  for(const [hash,file] of examples){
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
  // Inspect the contact frames on either side of a cut or a turn.
  // Check the browser's clock as well as the linked photograph.
  for(const [id,n,front,back] of [
    ['00',221,'overture','overture/2'],
    ['01',338,'offer-letter','reverse-of-the-offer/1'],
    ['03',690,'sandwich','sandwich/2'],
    ['03',701,'sandwich/2','sandwich/1'],
    ['05',3,'teaspoon','teaspoon/1'],
    ['05',689,'teaspoon/1','teaspoon'],
    ['05',724,'teaspoon','teaspoon/1'],
    ['17',1091,'reverse-of-the-offer/1','offer-letter/1'],
    ['19',1094,'offer-letter/1','reverse-of-the-offer']
  ]){
    const part=Object.values(films).find(p=>p.chapters.some(c=>c.id===id));
    const c=part.chapters.find(c=>c.id===id);
    for(const [view,file] of Object.entries(part.files)){
      const hash='#'+id+'/'+view+'/';
      await page.goto(url+hash+n);
      async function checkFrame(frame,prop){
        await ready(file);
        assert.equal(await f(),c.start+frame);
        assert.equal(new URL(page.url()).hash,hash+frame);
        assert(await main.evaluate(v=>v.paused));
        if(prop)assert.equal(await at('propRoom').evaluate(a=>a.hash),'#'+prop);
      }
      await checkFrame(n,front);
      await page.keyboard.press('.');
      await checkFrame(n+1,back);
      await at('frameBack').click();
      await checkFrame(n,front);
      await at('frameAhead').click();
      await checkFrame(n+1,back);
      await page.keyboard.press(',');
      await checkFrame(n,front);
      for(const [key,frame] of [[',',0],['.',c.frames-1]]){
        await page.goto(url+hash+frame);
        await checkFrame(frame);
        await page.keyboard.press(key);
        await checkFrame(frame);
      }
    }
  }
  console.log('Single frames, chapter limits, bites, paper turns and both cameras passed.');
  const cut='13/landscape/1857';
  await page.goto(url+'#'+cut);
  await ready('act-two.mp4');
  const original=await f();
  await at('propRoom').click();
  const ice=page.locator('figure#ice-water[aria-current] .photo');
  await ice.waitFor();
  assert.equal(await ice.getAttribute('href'),'sets/props/ice-water-1.avif');
  assert.equal(await page.locator('figure#ice-water [aria-pressed=true]').innerText(),'Tilt');
  assert.equal(new URL(page.url()).searchParams.get('cut'),cut);
  await page.waitForFunction(()=>{
    const box=document.querySelector('figure[aria-current] .photo').getBoundingClientRect();
    return box.top>=0&&box.top<innerHeight&&box.bottom>0;
  });
  assert.equal(await page.locator('.return').getAttribute('href'),url+'#'+cut);
  await page.locator('.return').click();
  await ready('act-two.mp4');
  assert.equal(await f(),original);
  assert(await main.evaluate(v=>v.paused));
  console.log('Glass from The Engineer and return to the paused frame passed.');
  await at('interior').click();
  await at('main').waitFor();
  assert.equal(await at('main').getAttribute('src'),'sets/rooms/01-lamplight.avif');
  await at('list').click();
  await at('main').waitFor();
  assert(new URL(page.url()).searchParams.has('outside'));
  assert.equal(new URL(page.url()).searchParams.get('cut'),cut);
  await at('backToFilm').click();
  await ready('act-two.mp4');
  assert.equal(await f(),original);
  assert(await main.evaluate(v=>v.paused));
  console.log('Set galleries and return to the same frame passed.');
  let count4k=0;
  for(const [view,photos] of Object.entries(stills??{})){
    if(!photos.length) continue;
    // Decode serially so the browser need only keep one full plate in
    // memory. Check the original pixel size in addition to the toolbar.
    for(const photo of photos){
      const dims=await page.evaluate(async file=>{
        const pic=new Image();
        pic.src=file;
        await pic.decode();
        return [pic.naturalWidth,pic.naturalHeight];
      },photo.file);
      assert.deepEqual(dims,view==='landscape'?[3840,2160]:[2160,3840]);
      count4k++;
    }
    const index=Math.max(0,photos.findIndex(p=>p.id==='01'));
    const shot=photos[index];
    const reel=Object.values(films).find(f=>f.chapters.some(c=>c.id===shot.id));
    const entry=reel.chapters.find(c=>c.id===shot.id);
    const film=reel.files[view];
    const hash=p=>'#'+p.id+'/'+view+'/'+p.frame;
    const h=hash(shot);
    await page.goto(url+h);
    await ready(film);
    const first=await f();
    assert.equal(first,entry.start+shot.frame);
    const loadPhoto=async p=>{
      await page.waitForFunction(file=>{
        const pic=document.getElementById('exposure');
        return document.getElementById('lightbox').open&&pic.complete&&pic.naturalWidth&&pic.getAttribute('src')===file;
      },p.file);
      assert.equal(new URL(page.url()).hash,hash(p)+'/still');
      assert.equal(await at('saveStill').getAttribute('href'),p.file);
      assert(await at('lensError').isHidden());
    };
    await at('stills').click();
    await loadPhoto(shot);
    for(const width of [320,353,386,520,620,655,656,720,900,1280,1400]){
      await page.setViewportSize({width,height:width===720?360:width<520?824:880});
      const visible=await page.evaluate(()=>['plateWatch','plateZoom','saveStill','plateExit','later','earlier'].every(key=>{
        const b=document.getElementById(key).getBoundingClientRect();
        return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1;
      }));
      assert(visible,'4K controls outside '+width+' '+view);
      if(process.env.REVIEW_SAMPLES&&[386,1400].includes(width)){
        await page.screenshot({path:join(process.env.REVIEW_SAMPLES,'still-'+view+'-'+width+'.jpg'),quality:95});
      }
    }
    await page.keyboard.press('z');
    assert(await at('plateScroll').evaluate(b=>b.scrollWidth>b.clientWidth&&b.scrollHeight>b.clientHeight&&b.scrollTop>0));
    await page.keyboard.press('z');
    const next=photos[index+1];
    if(next){
      await page.keyboard.press('ArrowRight');
      await loadPhoto(next);
      await page.keyboard.press('ArrowLeft');
      await loadPhoto(shot);
    }
    await page.keyboard.press('Escape');
    assert(await at('lightbox').isHidden());
    assert.equal(await f(),first);
    assert.equal(new URL(page.url()).hash,h);
    await page.goto(url+h+'/still');
    await ready(film);
    await loadPhoto(shot);
    await page.reload();
    await ready(film);
    await loadPhoto(shot);
    // Sample the request synchronously. The queued play event may fire
    // after the first frame has advanced when the decoder is busy.
    await main.evaluate(v=>{
      const play=v.play.bind(v);
      v.play=()=>{
        delete v.play;
        v.dataset.started=String(Math.floor(v.currentTime*30+1e-5));
        return play();
      };
    });
    await at('plateWatch').click();
    await page.waitForFunction(()=>{
      const v=document.querySelector('video');
      return v.dataset.started&&!v.paused&&v.readyState>=2;
    });
    assert.equal(Number(await main.getAttribute('data-started')),first);
    await main.evaluate(v=>v.pause());
  }
  if(count4k) console.log(count4k,'full-size stills, zoom, bookmark and return to the matched video frame checked.');
  assert.deepEqual(errors,[]);
  console.log(examples.length,'layouts across 20 widths, all media local.');
}finally{
  await browser.close();
}
