// Manual playback test. Use a comparison containing at least 00, 01 and 20.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {launch} from '../../../render/browser.ts'

const url=pathToFileURL(resolve(process.argv[2]??'out/june-felix-comparison','index.html')).href
const dir=process.argv[3]
if(dir)mkdirSync(dir,{recursive:true})
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:1360,height:895}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(35000)
  const at=id=>page.locator('#'+id)
  const click=(id,value)=>page.locator('#'+id+' [data-value="'+value+'"]').click()
  const pressed=async id=>assert.equal(await at(id).getAttribute('aria-pressed'),'true',id)
  async function check(frame,name){
    await page.waitForFunction(f=>{
      if(document.querySelector('#alert')?.textContent)return true
      const films=[...document.querySelectorAll('video')]
      return !document.body.classList.contains('loading')&&films.length===2&&
        films.every(v=>v.readyState>=2&&!v.seeking&&v.paused&&Math.floor(v.currentTime*30+.0001)===f)
    },frame)
    assert.equal(await at('alert').textContent(),'')
    assert.equal(await at('seek').inputValue(),String(frame))
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
    if(name&&dir)await page.screenshot({path:resolve(dir,name+'.jpg'),quality:90,fullPage:true})
    if(name)console.log('Matched both prints',name,frame)
  }
  async function cycle(id,first,stop){
    await pressed(id)
    await page.waitForFunction(f=>document.querySelector('#b').currentTime>f/30,stop-6)
    await page.waitForFunction(f=>document.querySelector('#b').currentTime<f/30,first+8)
    await at('start').click()
    const frame=Number(await at('seek').inputValue())
    assert(frame>=first&&frame<stop)
    await check(frame)
    await pressed(id)
    return frame
  }
  async function jump(label){
    const value=await at('moment').evaluate((s,match)=>[...s.options].find(item=>item.textContent.includes(match))?.value,label)
    assert(value)
    await at('moment').selectOption(value)
  }

  await page.goto(url+'#01/661/mouth/1/w/hd/timing')
  await check(661,'closure')
  assert.equal(await at('valB').textContent(),'0.0 mm')
  await at('previous').click()
  await check(660,'approach')
  assert.notEqual(await at('valA').textContent(),await at('valB').textContent())
  await at('word').click()
  const frame=await cycle('word',648,672)
  assert.equal(await page.locator('#words .repeating').textContent(),'a.m.')
  assert(page.url().endsWith('/timing/line-2-34'))
  await page.reload()
  await check(frame,'word')
  await pressed('word')
  assert.deepEqual(await at('scrub').evaluate(e=>[e.min,e.max]),['648','671'])
  await click('aspect','p')
  await check(frame,'portrait')
  await pressed('word')
  await at('word').click()
  await at('jump').selectOption('1')
  await check(164,'june')
  assert.equal(await at('subject').inputValue(),'-1')
  await at('repeat').click()
  await cycle('repeat',160,276)
  await click('aspect','w')
  await jump('Reading the letter')
  await check(307,'offer')
  await at('action').click()
  const moment=await cycle('action',256,431)
  assert(page.url().endsWith('/gesture-256'))
  await page.reload()
  await check(moment)
  await pressed('action')
  await jump('grips the page')
  await check(205,'grip')
  await click('quality','4k')
  await check(205,'detail')
  await jump('Holding the door')
  await check(166,'door')
  await click('quality','hd')
  await check(166)
  const installed=await at('scene').evaluate(s=>[...s.options].map(x=>x.value))
  const choices=await at('moment').evaluate(s=>[...s.options].map(x=>x.textContent))
  assert.equal(new Set(choices).size,choices.length)
  for(const [id,label,f,lens,first,stop] of [
    ['02','People building',653,'mouth',635,675],
    ['03~look-inside','Give them time',329,'mouth',317,360],
    ['04','Something',816,'mouth',786,836],
    ['05','thought experiment',1688,'mouth',1654,1714],
    ['06','Prime?',447,'mouth',408,465],
    ['06','Somebody might',1124,'face',1098,1160],
    ['07','Have to be nice',613,'mouth',593,650],
    ['07','rests his chin',1237,'R',1216,1267],
    ['07~a-little-care','Some smart people',465,'mouth',432,503],
    ['08','points across the table',560,'shot',543,589],
    ['08','more men',1039,'mouth',1009,1055],
    ['10','Lights out',1343,'R',1308,1374],
    ['10','Problem in math',1754,'mouth',1732,1785],
    ['10','Remember training',1942,'mouth',1927,1966],
    ['12','draws his hand away',1402,'shot',1384,1436],
    ['13','Turning on the light',124,'R',90,156],
    ['14','releases the kettle',42,'L',0,69],
    ['14','five in the morning',348,'face',309,384],
    ['15','false start',137,'face',119,158],
    ['15','Safe as a teakettle',168,'mouth',158,201],
    ['16','warms both hands',154,'L',148,211],
    ['16','counting her',1028,'face',982,1064],
    ['16','Maybe it’s more',1192,'face',1150,1249],
    ['16','being alarmist',1364,'face',1336,1389],
    ['17','Even if I say no',40,'face',11,96],
    ['17','Picking up the letter',1036,'R',1002,1166],
    ['18','Part of the book',1443,'mouth',1398,1468],
    ['19','If nobody',1368,'mouth',1350,1409],
    ['01~why-quit','Isn’t a plan',640,'mouth',626,662],
    ['04~real-case','It wanted the prize',435,'mouth',414,451],
    ['05~retrain','Stopped writing it down',417,'mouth',404,454],
    ['06~learn-values','What we want',254,'mouth',241,273],
    ['08~air-gap','Somebody careful',338,'mouth',329,366],
    ['09~speed-limits','So, no magic',553,'mouth',539,575],
    ['11~balance','The whole problem',227,'mouth',208,245],
    ['13~ai-checks-ai','The first place',395,'mouth',380,413],
    ['14~warning','Barely paused',315,'mouth',283,342],
    ['15~the-cures','Stop building minds',374,'mouth',354,404],
    ['16~the-number','Board a plane',609,'mouth',589,624],
    ['17~china','The hardest part',545,'mouth',518,569],
    ['18~enforce','It should be hard to say',543,'mouth',529,579]
  ]){
    if(!installed.includes(id))continue
    await at('moment').focus()
    await jump(label)
    await check(f,'beat-'+id+'-'+f)
    assert.equal(await at('scene').inputValue(),id)
    assert.equal(await page.locator('#focus [aria-pressed=true]').getAttribute('data-value'),lens)
    assert.equal(await at('start').evaluate(el=>document.activeElement===el),true)
    await page.keyboard.press('g')
    await cycle('action',first,stop)
    assert(page.url().endsWith('/gesture-'+first))
  }
  await page.setViewportSize({width:375,height:812})
  await jump('By nine')
  await check(661,'phone')
  await click('aspect','p')
  await check(661,'phone-portrait')
  await page.setViewportSize({width:320,height:640})
  await check(661,'small')
  assert.deepEqual(errors,[])
  console.log('Playback, loops, bookmarks, lenses, resolutions and small screens passed.')
}finally{
  await browser.close()
}
