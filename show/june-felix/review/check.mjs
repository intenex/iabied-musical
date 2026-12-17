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
async function checkPlates(page,folder){
  const file=pathToFileURL(join(folder,'stage/Plates.html')).href;
  const at=sel=>page.locator('#'+sel);
  async function loaded(){
    await page.waitForFunction(()=>document.getElementById('wait').hidden);
    await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
  }
  await page.goto(file+'#20/portrait/4');
  await loaded();
  assert.equal(await at('chapter').inputValue(),'20');
  assert.equal(await at('scene').locator('button').count(),7);
  assert.equal(await at('frame').innerText(),'1231');
  assert.equal(await at('still').innerText(),'1230');
  assert.equal(await at('save').getAttribute('href'),'plates/portrait/book-20/04.png');
  assert.equal(await at('project').getAttribute('href'),'Send-off.blend');
  assert.equal(await at('play').getAttribute('href'),'../index.html#20/portrait/4k/1230');
  const tiles=at('scene').locator('img');
  assert.equal(await tiles.count(),7);
  assert.equal(await tiles.first().getAttribute('src'),'plates/portrait/book-20/shots.jpg');
  assert.deepEqual(await tiles.first().evaluate(img=>[img.naturalWidth,img.naturalHeight]),[7*180,320]);
  await at('zoom').click();
  const area=await at('picture').boundingBox();
  const {x,y,width,height}=area;
  const aligned=async factor=>{
    const a=await at('take').boundingBox(),b=await at('clean').boundingBox();
    assert.deepEqual(a,b);
    assert(Math.abs(a.width-width*factor)<1&&Math.abs(a.height-height*factor)<1);
    return a;
  };
  const before=await aligned(2);
  async function drag(x1,y1,x2,y2){
    await page.mouse.move(x1,y1);
    await page.mouse.down();
    await page.mouse.move(x2,y2,{steps:3});
    await page.mouse.up();
  }
  await drag(x+width*.23,y+height*.3,x+width*.37,y+height*.44);
  const shifted=await aligned(2);
  assert(shifted.x>before.x+width*.11&&shifted.y>before.y+height*.11);
  await drag(x+width*.5,y+height*.5,x+width*.75,y+height*.5);
  assert(Math.abs(Number(await at('handle').inputValue())-75)<=1);
  assert.deepEqual(await aligned(2),shifted);
  await page.keyboard.press('z');
  await aligned(4);
  await page.keyboard.press('Escape');
  await aligned(1);
  await at('handle').focus();
  await page.keyboard.press('End');
  assert.equal(await at('handle').inputValue(),'100');
  await page.locator('[data-mode=clean]').click();
  assert(await at('handle').isHidden());
  await page.locator('[data-mode=wipe]').click();
  assert.equal(await at('handle').inputValue(),'50');
  await page.locator('[data-aspect=landscape]').click();
  await loaded();
  assert.equal(await at('take').getAttribute('src'),'plates/landscape/book-20/04.jpg');
  await page.keyboard.press('ArrowRight');
  await loaded();
  assert.equal(new URL(page.url()).hash,'#20/landscape/5');
  await at('back').click();
  await loaded();
  assert.equal(await at('scene').locator('[aria-current=true]').count(),1);
  assert.equal(await at('frame').innerText(),'1231');
  await at('scene').locator('button').last().click();
  await loaded();
  await at('next').click();
  await loaded();
  assert.equal(await at('project').getAttribute('href'),'Apartment.blend');
  assert.equal(await at('save').getAttribute('href'),'plates/landscape/book-00/01.png');
  await at('chapter').selectOption('20');
  await loaded();
  assert.equal(new URL(page.url()).hash,'#20/landscape/1');
  if(await at('chapter').locator('option[value="09b"]').count()){
    await at('chapter').selectOption('09b');
    await loaded();
    if(await at('path').isVisible())
      assert.equal(await at('path').getAttribute('href'),'tracks/landscape/book-09b.csv');
    if(await at('motion').isVisible()){
      await at('motion').click();
      const running=()=>page.waitForFunction(()=>{
        const m=document.getElementById('moving');
        return !m.paused&&!m.seeking&&m.readyState>=2&&m.currentTime>0;
      });
      await running();
      await at('toggle').click();
      await page.waitForFunction(()=>document.getElementById('moving').paused);
      assert(await at('moving').isVisible());
      await at('scrub').focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(()=>{
        const m=document.getElementById('moving');
        return !m.seeking&&Math.floor(m.currentTime*30)===1;
      });
      assert.equal(await at('still').innerText(),'1');
      assert.equal(await at('play').getAttribute('href'),'../index.html#09b/landscape/4k/1');
      await page.keyboard.press('End');
      await at('toggle').click();
      await running();
      await page.waitForFunction(()=>document.getElementById('moving').currentTime<.9);
      await page.locator('[data-mode=wipe]').click();
      assert(await at('moving').evaluate(m=>m.paused&&m.hidden));
      assert.equal(await at('still').innerText(),'19');
      assert(await at('handle').isVisible());
      console.log('Moving set, shot loop, seek and return to the still passed.');
    }
  }
  console.log('Registered camera switch, film cue, comparison, chapter selection and both project links passed.');
}

async function checkRooms(page,folder,exterior=false){
  const stage=join(folder,'stage');
  const name=exterior?'Outside':'Rooms';
  const {angles,width,height}=JSON.parse(readFileSync(join(stage,name+'.json'),'utf8'));
  const start=pathToFileURL(join(stage,name+'.html')).href;
  await page.goto(start);
  const shots=page.locator('#angles button'),lights=page.locator('#lights button');
  const main=page.locator('#main');
  assert.equal(await shots.count(),exterior?16:13);
  assert.equal(await lights.count(),exterior?2:3);
  assert.equal(await page.locator('#list').getAttribute('href'),name+'.json');
  assert.equal(await page.locator('#setGuide').getAttribute('href'),name.toUpperCase()+'.md');
  for(const [i,angle] of angles.entries()){
    await shots.nth(i).click();
    assert.equal(await page.locator('#title').innerText(),angle.title);
    const studio=exterior?(i<8?'Avenue':'Harbour'):'Rooms';
    assert.equal(await page.locator('nav [download]').getAttribute('href'),studio+'.blend');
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
  assert.equal(await compare.getAttribute('src'),angles[0].images[exterior?0:2].image);
  assert.equal(page.url(),start+(exterior?'#01/soft/dawn':'#01/night/morning'));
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
  await page.keyboard.press('z');
  const zoom=page.locator('#zoom');
  const panel=page.locator('#picture');
  const area=await panel.boundingBox();
  async function match(){
    const a=await main.boundingBox(), b=await compare.boundingBox();
    assert.deepEqual([a.width,a.height],[width,height]);
    assert.deepEqual(a,b);
    return a;
  }
  const basePhoto=await match();
  assert.equal(await zoom.getAttribute('aria-pressed'),'true');
  async function drag(start,end,down){
    const y=area.y+area.height*.54;
    await page.mouse.move(area.x+area.width*start,y);
    await page.mouse.down();
    await page.mouse.move(area.x+area.width*end,y+down,{steps:5});
    await page.mouse.up();
  }
  await drag(.21,.29,19);
  const moved=await match();
  assert(moved.x>basePhoto.x && moved.y>basePhoto.y);
  assert.equal(await bar.inputValue(),'50');
  await drag(.50,.75,0);
  assert.equal(await bar.inputValue(),'75');
  assert.deepEqual(await match(),moved);
  await page.keyboard.press('Escape');
  assert.equal(await zoom.getAttribute('aria-pressed'),'false');
  assert(await compare.isVisible());
  assert((await main.boundingBox()).width<=area.width+1);
  await bar.fill('50');
  if(exterior){
    await page.goto(start+'#09/dawn');
    await page.waitForFunction(()=>document.getElementById('setProject').getAttribute('href')==='Harbour.blend');
    assert(await page.locator('#tour').isHidden());
    assert(await page.locator('#door').isHidden());
    await page.locator('#prev').click();
    assert.equal(await page.locator('#setProject').getAttribute('href'),'Avenue.blend');
    console.log('16 exterior cameras, 32 plates, lighting and both location files passed.');
    return;
  }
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
    },file).catch(async error=>{
      const state=await el('film').evaluate(v=>({
        file: v.currentSrc, time: v.currentTime, duration: v.duration, ready: v.readyState,
        seeking: v.seeking, error: v.error?.message
      }));
      throw new Error('Could not load or seek '+file+' '+JSON.stringify(state),{cause:error});
    });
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
  if(show.curtain.score){
    const score=show.curtain.score;
    assert(await el('score').isVisible());
    await el('cuts').locator('button').nth(3).click();
    await wait('uhd/'+clip);
    const cue=edit.shots[3].in;
    assert.equal(await at(),cue);
    await el('score').click();
    await wait(score.landscape.uhd.file);
    assert.equal(await el('score').getAttribute('aria-pressed'),'true');
    assert(await el('mute').isVisible());
    for(const id of ['autoLabel','reel','captionChoice'])assert(await el(id).isHidden());
    for(const view of ['landscape','portrait']){
      await el(view).click();
      await wait(score[view].uhd.file);
      assert.equal(await at(),cue);
      await el('uhd').click();
      await wait(score[view].hd.file);
      assert.equal(await at(),cue);
      await el('uhd').click();
      await wait(score[view].uhd.file);
    }
    await page.keyboard.press('b');
    const mark='#20/portrait/4k/'+cue+'/score';
    assert.equal(new URL(page.url()).hash,mark);
    await page.reload();
    await wait(score.portrait.uhd.file);
    assert.equal(await at(),cue);
    assert.equal(await el('score').getAttribute('aria-pressed'),'true');
    await fit();
    await el('score').click();
    await wait('uhd/'+tall);
    assert.equal(await at(),cue);
    assert(await el('mute').isHidden());
    await el('landscape').click();
    await wait('uhd/'+clip);
    console.log('Existing finale cue matched across camera, resolution and saved frame.');
  }else assert(await el('score').isHidden());
  await fit();
  for(const [i,shot] of edit.shots.entries()){
    await el('cuts').locator('button').nth(i).click();
    await wait('uhd/'+clip);
    assert.equal(await at(),shot.in);
    assert.equal(await el('frameNumber').innerText(),String(shot.in+(show.sendOff?1:0)));
    if(show.outside){
      const location=['01','05','08','02','05','02','11'][i];
      assert.equal(await el('locations').getAttribute('href'),show.outside+'#'+location+'/dawn');
      assert(await el('locations').isVisible());
    }else assert(await el('locations').isHidden());
    if(show.plates)assert.equal(await el('plate').getAttribute('href'),show.plates+'#20/landscape/'+(i+1));
    else assert(await el('plate').isHidden());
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
  assert(await el('locations').isHidden());
  if(show.plates)assert.equal(await el('plate').getAttribute('href'),show.plates+'#01/landscape/1');
  if(show.props){
    assert.equal(await el('propRoom').getAttribute('href'),show.props.catalogue+'#office-box');
    assert(await el('propRoom').isVisible());
  }else assert(await el('propRoom').isHidden());
  if(show.rooms){
    assert.equal(await el('roomSet').getAttribute('href'),show.rooms.catalogue+'#01/lamplight');
    assert(await el('roomSet').isVisible());
  }else assert(await el('roomSet').isHidden());
  await el('studio').click();
  await wait('studio/landscape/June.mp4');
  async function assets(item){
    const links=el('context').locator('[role=group]:not(.stills) a');
    assert.deepEqual(await links.evaluateAll(list=>list.map(a=>a.getAttribute('href'))),
                     item.downloads.map(d=>d.file));
    for(const d of item.downloads)assert(existsSync(join(folder,d.file)),d.file);
  }
  await assets(show.extras.find(m=>m.id==='june'));
  assert(await el('dialogue').isHidden());
  await el('uhd').click();
  await wait('uhd/studio/landscape/June.mp4');
  await fit();
  await el('curtain').click();
  await wait('uhd/'+clip);
  assert(await el('cuts').isVisible());
  const offer=show.items.find(m=>m.id==='01');
  const question=show.items.find(m=>m.id==='01~why-quit');
  if(offer?.media.landscape?.uhd && question?.media.landscape?.uhd &&
     offer.media.portrait && question.media.portrait){
    const anchor=416;
    const enter=async()=>{
      await page.goto(url.href+'#01/landscape/4k/'+anchor);
      await wait(offer.media.landscape.uhd.file);
      assert.equal(await at(),anchor);
      assert((await el('related').innerText()).includes(question.title));
      await el('related').click();
      await wait(question.media.landscape.uhd.file);
      assert((await el('related').innerText()).includes(offer.title));
    };
    await enter();
    await fit();
    await el('portrait').click();
    if(await el('uhd').getAttribute('aria-pressed')==='true') await el('uhd').click();
    await wait(question.media.portrait.file);
    // Let the question finish naturally. The next chapter must not open.
    await el('film').evaluate(async v=>{v.currentTime=v.duration-.25;await v.play();});
    await wait(offer.media.portrait.file);
    assert.equal(await at(),anchor);
    assert(await el('film').evaluate(v=>v.paused));
    assert.equal(new URL(page.url()).hash,'#01/portrait/hd/'+anchor);
    await enter();
    await el('related').click();
    await wait(offer.media.landscape.uhd.file);
    assert.equal(await at(),anchor);
    await el('play').click();
    await page.waitForFunction(()=>!document.querySelector('video').paused);
    await el('related').click();
    await wait(question.media.landscape.uhd.file);
    await el('related').click();
    await wait(offer.media.landscape.uhd.file);
    assert(await el('film').evaluate(v=>!v.paused));
    assert(await at()>=anchor);
    await el('film').evaluate(v=>v.pause());
    console.log('Side question returned to the bookmarked frame and respected play and pause.');
  }
  if(complete){
    assert(show.apartment && show.sendOff);
    assert.equal(show.extras.length,4);
    assert.equal(show.reels.length,8);
    // The original audio of scene 06 finishes only 3 ms into its
    // last frame. A paused bookmark or camera change must stay there.
    const film=show.items.find(m=>m.id==='06'),last=film.frames-1;
    await page.goto(url.href+'#06/landscape/hd/'+last);
    for(const [button,print] of [[null,film.media.landscape],
                                ['portrait',film.media.portrait],
                                ['uhd',film.media.portrait.uhd]]){
      if(button)await el(button).click();
      await wait(print.file);
      assert.equal(await at(),last);
      assert(await el('film').evaluate(v=>v.paused && !v.ended),print.file);
    }
    await el('rewind').click();
    await wait(film.media.portrait.uhd.file);
    assert.equal(await at(),last-1);
    await el('forward').click();
    await wait(film.media.portrait.uhd.file);
    assert.equal(await at(),last);
    await el('play').click();
    await wait(show.items.find(m=>m.id==='07').media.portrait.uhd.file);
    assert(await el('film').evaluate(v=>!v.paused));
    await el('film').evaluate(v=>v.pause());
    console.log('Final picture held while paused and advanced on play.');
    if(show.rooms && show.props){
      await el('shots').click();
      for(const [id,frame,detail,object] of [
        ['00',222,'08/lamplight','overture/2'],
        ['01',338,'01/lamplight','offer-letter'],['01',339,'01/lamplight','reverse-of-the-offer/1'],
        ['01',840,'08/lamplight','office-box/1'],['01',2781,'01/lamplight','ice-water/1'],
        ['01',2909,'01/lamplight','ice-water'],
        ['03',690,'03/lamplight','sandwich'],['03',691,'03/lamplight','sandwich/2'],
        ['03',701,'03/lamplight','sandwich/2'],['03',702,'03/lamplight','sandwich/1'],
        ['03~look-inside',0,'03/lamplight','sandwich/1'],['04',912,'01/lamplight','sandwich/1'],
        ['05',3,'12/lamplight','teaspoon'],['05',4,'12/lamplight','teaspoon/1'],
        ['05',689,'02/lamplight','teaspoon/1'],['05',690,'02/lamplight','teaspoon'],
        ['05',724,'02/lamplight','teaspoon'],['05',725,'02/lamplight','teaspoon/1'],
        ['05~retrain',8,'02/lamplight','vanilla/1'],
        ['17',1091,'13/lamplight','reverse-of-the-offer/1'],['17',1092,'13/lamplight','offer-letter/1'],
        ['19',1094,'01/morning','offer-letter/1'],['19',1095,'01/morning','reverse-of-the-offer'],
        ['19',1101,'01/morning','reverse-of-the-offer/1'],
        ['10',1342,'08/lamplight','pendant'],['10',1343,'08/night','pendant/1'],
        ['13',123,'08/night','pendant/1'],['13',124,'08/lamplight','pendant'],
        ['13',1857,'01/lamplight','ice-water/1'],['16',0,'10/lamplight','teal-mug/2'],
        ['06~learn-values',27,'03/lamplight','coral-mug']
      ]){
        await page.goto(url.href+'#'+id+'/portrait/hd/'+frame);
        await wait(show.items.find(m=>m.id===id).media.portrait.file);
        await page.waitForFunction(f=>document.getElementById('time').hash.endsWith('/'+f),frame);
        assert.equal(await el('roomSet').getAttribute('href'),show.rooms.catalogue+'#'+detail);
        assert.equal(await el('propRoom').getAttribute('href'),show.props.catalogue+'#'+object);
      }
      console.log('The page turns, meals, glass, lights and window all matched the gallery.');
    }
    // Use the presentation timestamp of the picture sent to the
    // compositor. In a silent movie Chromium may report "ended"
    // and round currentTime to duration when showing its last frame.
    await el('film').evaluate(v=>{
      const remember=(_,info)=>{
        v.dataset.shownFile=v.currentSrc;
        v.dataset.shownFrame=String(Math.round(info.mediaTime*30));
        v.requestVideoFrameCallback(remember);
      };
      v.requestVideoFrameCallback(remember);
    });
    let visited=0;
    // Traverse the same links a viewer sees, including the last picture
    // of every print. A file can have a poster yet still fail to seek.
    for(const m of [...show.items,...show.extras,show.curtain]){
      await page.goto(url.href+'#'+m.id);
      await page.waitForFunction(id=>document.body.dataset.id===id,m.id);
      const other=show.items.find(x=>m.side?x.id===m.id.split('~')[0]:x.id.startsWith(m.id+'~'));
      if(other) assert((await el('related').innerText()).includes(other.title));
      else assert.equal(await el('related').count(),0);
      if(m.downloads)await assets(m);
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
          // Exercise the same path as a viewer dragging to the last
          // picture. Some original audio streams end inside that frame.
          await el('seek').fill(String(m.frames-1));
          await wait(print.file);
          await page.waitForFunction(([file,n])=>{
            const v=document.getElementById('film');
            return v.dataset.shownFile===new URL(file,location.href).href &&
                   Number(v.dataset.shownFrame)===n;
          },[print.file,m.frames-1]);
          assert(await el('film').evaluate(v=>v.paused),print.file);
          if(m.key){
            assert(!await el('film').evaluate(v=>v.ended),print.file);
            assert.equal(await at(),m.frames-1,print.file);
          }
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
  if(show.plates){
    await checkPlates(page,folder);
    await fit();
  }
  if(show.outside){
    await checkRooms(page,folder,true);
    await fit();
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
