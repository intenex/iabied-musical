/**
 * Manual offline smoke test for a screening folder. Requires the two
 * silent camera prints and at least the first dialogue film.
 */
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {existsSync,readFileSync} from 'node:fs';
import {launch} from '../../../render/browser.ts';
import {curtainEdit} from '../curtain/picture.mts';

const complete=process.argv.includes('--complete');
const folder=resolve(process.argv.slice(2).find(arg=>arg!=='--complete')??'out/june-felix');
const url=pathToFileURL(join(folder,'index.html'));
const show=JSON.parse(readFileSync(join(folder,'programme.json'),'utf8'));
const edit=curtainEdit(JSON.parse(readFileSync('public/show/timing/book-20.json','utf8')));
assert.equal(show.items.length,36);
assert(!show.items.some((m)=>m.id==='20'));
assert.equal(show.curtain?.frames,edit.frames);
async function checkRooms(page,folder){
  const stage=join(folder,'stage');
  const {angles,width,height}=JSON.parse(readFileSync(join(stage,'Rooms.json'),'utf8'));
  const start=pathToFileURL(join(stage,'Rooms.html')).href;
  await page.goto(start);
  const shots=page.locator('#angles button'),lights=page.locator('#lights button');
  const main=page.locator('#main');
  assert.equal(await shots.count(),13);
  assert.equal(await lights.count(),3);
  assert.equal(await page.locator('nav [download]').getAttribute('href'),'Rooms.blend');
  for(const [i,angle] of angles.entries()){
    await shots.nth(i).click();
    assert.equal(await page.locator('#title').innerText(),angle.title);
    assert.equal(await shots.nth(i).getAttribute('aria-current'),'true');
    for(const [j,view] of angle.images.entries()){
      await lights.nth(j).click();
      assert.equal(await main.getAttribute('src'),view.image);
      assert.equal(await page.locator('#save').getAttribute('href'),view.image);
      assert.deepEqual(await main.evaluate(async img=>{
        await img.decode();
        return [img.naturalWidth,img.naturalHeight];
      }),[width,height]);
      assert.equal(await page.locator('#frame').innerText(),view.light+' · '+view.frame);
    }
  }
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('2');
  await page.keyboard.press('c');
  const compare=page.locator('#other');
  await compare.evaluate(img=>img.decode());
  assert.equal(await compare.getAttribute('src'),angles[0].images[2].image);
  assert.equal(page.url(),start+'#01/night/morning');
  await page.reload();
  assert(await compare.isVisible());
  const bar=page.locator('#wipe');
  await bar.focus();
  await bar.press('Home');
  assert.equal(await bar.inputValue(),'0');
  assert.equal(await page.locator('#before').isVisible(),false);
  await bar.press('End');
  assert.equal(await bar.inputValue(),'100');
  await bar.press('Escape');
  assert(await compare.isHidden());
  await page.keyboard.press('c');
  assert.equal(await bar.inputValue(),'50');
  assert(await page.locator('#before').isVisible());
  assert(await page.locator('#after').isVisible());
  await page.goto(start+'#12/lamplight');
  assert.equal(await page.locator('#door').innerText(),'Freezer');
  await page.locator('#prev').click();
  assert.equal(await page.locator('#title').innerText(),angles[10].title);
  const tour=page.locator('#tour');
  if(await tour.isVisible()){
    const files=JSON.parse(readFileSync(join(folder,'checks','home.json'),'utf8')).files;
    const links=tour.locator('a');
    assert.equal(await links.count(),6);
    for(const [i,link] of (await links.all()).entries()){
      const name=await link.getAttribute('href');
      const path=(name.startsWith('../')?name.slice(3):'stage/'+name);
      assert.equal(await link.evaluate(a=>a.href),pathToFileURL(join(folder,path)).href);
      assert(files[path]?.bytes>0);
      if(i<4){
        const shape=await link.evaluate(async a=>{
          const video=document.createElement('video');
          return await new Promise((resolve,reject)=>{
            video.preload='metadata';
            video.onerror=()=>reject(new Error('Cannot play '+a.href));
            video.onloadedmetadata=()=>{
              const dimensions=[video.videoWidth,video.videoHeight,Math.round(video.duration*30)];
              video.onloadedmetadata=video.onerror=null;
              video.removeAttribute('src');
              video.load();
              resolve(dimensions);
            };
            video.src=a.href;
          });
        });
        const {width,height,frames}=files[path];
        assert.deepEqual(shape,[width,height,frames]);
      }
    }
    console.log('Both cuts of the silent tour opened at both sizes.');
  }
  console.log('13 cameras, 39 full-size plates, the light comparison and bookmarks passed.');
}
async function checkProps(page,folder){
  const folderStage=join(folder,'stage');
  const data=JSON.parse(readFileSync(join(folderStage,'Props.json'),'utf8'));
  await page.goto(pathToFileURL(join(folderStage,'Props.html')).href);
  const cards=page.locator('figure');
  assert.equal(data.items.length,25);
  assert.equal(await cards.count(),data.items.length);
  assert.equal(await page.locator('.main').getAttribute('href'),'Props.blend');
  await page.locator('.cover img').evaluate(img=>img.decode());
  let tested=0;
  for(const [index,prop] of data.items.entries()){
    const row=cards.nth(index),image=row.locator('img'),buttons=row.locator('button');
    assert.equal(await row.locator('h3').innerText(),prop.title);
    assert.equal(await row.locator('dt').count(),prop.controls.length);
    if(prop.views.length){
      assert.equal(await buttons.count(),1+prop.views.length);
      await row.locator('summary').click();
    }else assert.equal(await buttons.count(),0);
    for(const [i,version] of [prop,...prop.views].entries()){
      if(i) await buttons.nth(i).click();
      if(prop.views.length)assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true');
      const path=new URL(version.image,page.url()).href;
      assert.equal(await row.locator('a.photo').evaluate(a=>a.href),path);
      const result=await image.evaluate(async img=>{
        img.loading='eager';
        await img.decode();
        return [img.src,img.naturalWidth,img.naturalHeight];
      });
      assert.deepEqual(result,[path,data.size,data.size]);
      tested++;
    }
  }
  console.log(tested,'prop pictures checked including alternate poses.');
}

const browser=await launch();
try{
  const page=await browser.newPage({viewport:{width:1410,height:860}});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{
    if(!/^(file:|blob:|data:)/.test(r.url()))errors.push(r.url());
  });
  const el=(id)=>page.locator('#'+id);
  const wait=async(file)=>{
    await page.waitForFunction(file=>{
      const v=document.querySelector('video');
      return v.readyState>=2&&!v.seeking&&v.currentSrc===new URL(file,location.href).href;
    },file);
    assert.equal(await el('file').getAttribute('href'),file);
    assert(await el('problem').isHidden());
  };
  const at=()=>page.evaluate(()=>Math.floor(document.querySelector('video').currentTime*30+.00001));
  async function fit(){
    for(const width of [320,350,360,375,412,621,701,805,811,915,1024,1410]){
      await page.setViewportSize({width,height:860});
      const overflow=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth)-innerWidth);
      assert(overflow<=1,'Horizontal overflow of '+overflow+' at '+width);
    }
  }
  await page.goto(url.href+'#20');
  const clip='curtain-call/landscape/book-20.mp4',tall=clip.replace('landscape','portrait');
  await wait('uhd/'+clip);
  assert.equal(await el('curtain').getAttribute('aria-pressed'),'true');
  for(const id of ['listing','mute','volumeBox','captionChoice','autoLabel','reel'])
    assert(await el(id).isHidden(),id);
  assert.equal(await el('dialogue').innerText(),'Moments');
  assert.equal(await el('cuts').locator('button').count(),7);
  if(show.sendOff){
    assert.equal(await el('apartment').getAttribute('href'),'stage/Send-off.blend');
    assert.equal(await el('editGuide').getAttribute('href'),'stage/SEND-OFF.md');
  }else assert(await el('apartment').isHidden());
  await fit();
  for(const [i,shot] of edit.shots.entries()){
    await el('cuts').locator('button').nth(i).click();
    await wait('uhd/'+clip);
    assert.equal(await at(),shot.in);
    assert.equal(await el('frameNumber').innerText(),String(shot.in+(show.sendOff?1:0)));
    assert.equal(await el('cuts').locator('button').nth(i).getAttribute('aria-current'),'true');
  }
  assert(await el('next').isDisabled());
  await el('prev').click();
  await wait('uhd/'+clip);
  assert.equal(await at(),edit.shots[5].in);
  await el('portrait').click();await wait('uhd/'+tall);
  await el('uhd').click();await wait(tall);
  assert.equal(await at(),edit.shots[5].in);
  await page.keyboard.press(']');
  await wait(tall);
  assert.equal(await at(),edit.shots[6].in);
  // A bookmarked picture must reopen paused with the chosen camera
  // and size, even when the file is opened in a fresh page.
  await page.keyboard.press('.');
  await wait(tall);
  const middle=edit.shots[6].in+1;
  assert.equal(await at(),middle);
  const mark='#20/portrait/hd/'+middle;
  assert.equal(await el('time').getAttribute('href'),mark);
  await el('time').click();
  assert.equal(new URL(page.url()).hash,mark);
  await page.reload();
  await wait(tall);
  assert.equal(await at(),middle);
  assert(await el('film').evaluate(v=>v.paused));
  await page.goto(url.href+'#20/portrait/hd/1433');
  await page.waitForFunction(()=>Math.floor(document.querySelector('video').currentTime*30)===1433);
  await wait(tall);
  assert.equal(await at(),1433);
  await page.keyboard.press('.');
  await wait(tall);
  await page.keyboard.press('b');
  assert.equal(new URL(page.url()).hash,'#20/portrait/hd/1434');
  await el('filter').click();
  await el('query').fill('ferry');
  const matches=el('lines').locator('button');
  assert.equal(await matches.count(),1);
  await matches.first().click();
  const river=edit.lines.find(m=>m.text.includes('ferry'));
  await page.waitForFunction(s=>document.querySelector('video').currentTime>s,river.a);
  await page.evaluate(()=>document.querySelector('video').pause());
  assert(Math.abs((await at())/30-river.a)<1.5);
  await el('clear').click();
  await el('story').click();
  await el('landscape').click();
  await page.goto(url.href+'#01');
  await wait('landscape/book-01.mp4');
  assert.equal(await el('dialogue').innerText(),'Dialogue');
  assert(await el('mute').isVisible());
  await el('shots').click();
  assert.equal(await el('apartment').getAttribute('href'),'stage/Apartment.blend');
  if(show.props){
    assert.equal(await el('propRoom').getAttribute('href'),show.props.catalogue);
    assert(await el('propRoom').isVisible());
  }else assert(await el('propRoom').isHidden());
  if(show.rooms){
    assert.equal(await el('roomSet').getAttribute('href'),show.rooms.catalogue);
    assert(await el('roomSet').isVisible());
  }else assert(await el('roomSet').isHidden());
  await el('studio').click();
  await wait('studio/landscape/June.mp4');
  assert(await el('dialogue').isHidden());
  await el('uhd').click();
  await wait('uhd/studio/landscape/June.mp4');
  await fit();
  await el('curtain').click();
  await wait('uhd/'+clip);
  assert(await el('cuts').isVisible());
  if(complete){
    assert(show.apartment && show.sendOff);
    assert.equal(show.extras.length,4);
    assert.equal(show.reels.length,8);
    let visited=0;
    // Traverse the same links a viewer sees, including the last picture
    // of every print. A file can have a poster yet still fail to seek.
    for(const m of [...show.items,...show.extras,show.curtain]){
      await page.goto(url.href+'#'+m.id);
      await page.waitForFunction(id=>document.body.dataset.id===id,m.id);
      for(const aspect of ['landscape','portrait']){
        if(await el(aspect).getAttribute('aria-pressed')!=='true')await el(aspect).click();
        const movie=m.media[aspect];
        assert(movie?.uhd,m.id+' '+aspect);
        for(const uhd of [true,false]){
          if(await el('uhd').getAttribute('aria-pressed')!==String(uhd))await el('uhd').click();
          const print=uhd?movie.uhd:movie;
          if(movie.board){
            const base=uhd?'uhd/':'';
            const scan=join(folder,base,'checks',print.file.slice(base.length,-4)+'.picture.json');
            if(existsSync(scan)){
              const result=JSON.parse(readFileSync(scan,'utf8'));
              assert.equal(result.sha,print.sha,print.file);
              assert.deepEqual(result.shots,movie.board.shots.map(s=>s.in),print.file);
            }
          }
          await wait(print.file);
          const dims=await el('film').evaluate(v=>[v.videoWidth,v.videoHeight]);
          assert.deepEqual(dims,[print.width,print.height]);
          if(uhd && movie.stills){
            const buttons=el('context').locator('.still button');
            assert.equal(await buttons.count(),movie.stills.length);
            for(const [i,still] of movie.stills.entries()){
              const button=buttons.nth(i);
              assert.equal(await el('context').locator('.still a').nth(i).getAttribute('href'),still.file);
              await button.click();
              await wait(print.file);
              assert(await button.locator('img').evaluate(img=>img.naturalWidth>0),still.thumb);
              assert(await el('film').evaluate(v=>v.paused));
              assert.equal(await at(),still.frame,still.file);
            }
          }
          await el('film').evaluate((v,n)=>{v.currentTime=(n-.5)/30},m.frames);
          await wait(print.file);
          assert.equal(await at(),m.frames-1,print.file);
          const link='#'+[m.id,aspect,uhd?'4k':'hd',m.frames-1].join('/');
          await page.waitForFunction(h=>document.getElementById('time').getAttribute('href')===h,link);
          if(m.key){
            const reel=(uhd?'uhd/':'')+'reels/'+(m.side?'questions':'interludes')+'-'+aspect+'.mp4';
            assert(await el('reel').isVisible());
            assert.equal(await el('reel').getAttribute('href'),reel);
            if(m.id==='01')await fit();
          }else assert(await el('reel').isHidden());
          visited++;
        }
      }
    }
    console.log(visited,'prints opened at full dimensions and sought to the last frame, eight chaptered reels linked.');
  }
  if(show.rooms){
    await checkRooms(page,folder);
    await fit();
  }
  if(show.props){
    await checkProps(page,folder);
    await fit();
  }
  assert.deepEqual(errors,[]);
  console.log('Seven cuts, moment search, both formats, both sizes, studio, links and 12 widths passed.');
}finally{await browser.close()}
