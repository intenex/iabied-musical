// Manual phone check for a screening server. The test only plays the selected scenes.
import {webkit} from 'playwright-core'
import {launch} from '../../../render/browser.ts'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {checkFiles} from './check-files.mjs'
import {checkPictures} from './check-pictures.mjs'

const [site, snapshots, folder] = process.argv.slice(2)
if(!site || !/^https?:\/\//.test(site)) throw Error('Provide a screening URL')
if(snapshots) mkdirSync(snapshots, {recursive:true})
const browser = process.env.WEBKIT_PATH
  ? await webkit.launch({executablePath:process.env.WEBKIT_PATH, headless:true})
  : await launch()
const device = {width:393, height:852}
const page = await browser.newPage({isMobile:true, hasTouch:true, viewport:device, deviceScaleFactor:1})
const at = key => page.locator('#'+key)
const video = fn => at('player').evaluate(fn)
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.on('response', r => { if(r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })

async function shot(name){
  if(snapshots) await page.screenshot({path:join(snapshots, name+'.jpg'), quality:86, type:'jpeg'})
}
async function moving(landscape=false, from=.3, size=0){
  await page.waitForFunction(([wide,t,n]) => {
    const v = document.querySelector('video')
    return v.videoWidth && (v.videoWidth > v.videoHeight) === wide && v.currentTime >= t &&
      !v.paused && v.readyState >= 2 && (!n || Math.min(v.videoWidth,v.videoHeight) === n)
  }, [landscape,from,size], {timeout:45000})
  assert.equal(await video(v => v.error?.message), undefined)
  console.log(await at('titles').inputValue(), await video(v => [v.videoWidth,v.videoHeight,v.currentTime]))
}
async function subtitles(code, below=false){
  await at('language').selectOption(code)
  await page.waitForFunction(([code,mode]) => Array.from(document.querySelector('video').textTracks)
    .some(x => x.language === code && x.mode === mode && x.cues?.length), [code,below?'hidden':'showing'])
  assert.equal(await at('words').isVisible(),below)
}
function frame(){
  return at('stamp').evaluate(output => {
    const [m,s,f] = output.value.match(/\d+/g).map(Number)
    return 30 * (60*m+s) + f
  })
}
async function fits(){
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('#moments button')].every(b => b.scrollWidth <= b.clientWidth+1)))
}
try {
  await page.goto(new URL('#01/8.8',site).href, {waitUntil:'domcontentloaded', timeout:50000})
  assert.equal(await at('titles').inputValue(), '01')
  await at('play').tap()
  await moving(false,9.2)
  await subtitles('en')
  await fits()
  await shot('letter')
  await at('speed').selectOption('.5')
  const now = await video(v => v.currentTime)
  await at('angle').selectOption('landscape')
  await moving(true,now-.4)
  assert(await video(v => v.currentTime) < now+7)
  await page.waitForFunction(() => document.querySelector('video').playbackRate === .5)
  await shot('wide')
  await at('angle').selectOption('auto')
  await moving(false,now-.5)
  await subtitles('ja')
  await subtitles('zh-Hans')
  await at('quality').selectOption('1080')
  await moving(false,now-.5,1080)
  await at('play').tap()
  await page.locator('summary').tap()
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v.paused && !v.seeking
  })
  const startFrame = await frame()
  assert.equal(+await at('scrub').inputValue(),startFrame)
  await at('scrub').press('ArrowRight')
  await page.waitForFunction(() => !document.querySelector('video').seeking)
  assert.equal(+await at('scrub').inputValue(),startFrame+1)
  assert.equal(await frame(),startFrame+1)
  for(const which of ['forward','back']){
    const start = await frame()
    await at(which).tap()
    await page.waitForFunction(() => {
      const v = document.querySelector('video')
      return v.paused && !v.seeking && v.readyState >= 2
    })
    assert.equal(await frame(),start + (which === 'forward' ? 1 : -1))
  }
  await page.waitForFunction(() => !document.querySelector('video').controls)
  await shot('stepping')
  await at('copy').tap()
  assert(page.url().includes('#01/'))
  const time = Number(new URL(page.url()).hash.split('/')[1])
  assert.equal(Math.floor(time*30),await frame())
  // The phrase should repeat even at half speed. Check the actual
  // playback position on both sides of the return to the first word.
  assert.match(await at('phrase').locator('option[value="8"]').textContent(),/Stock options/)
  await at('phrase').selectOption('8')
  await moving(false,18.95)
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return !v.paused && !v.seeking && v.currentTime > 17.95 && v.currentTime < 18.7
  })
  await shot('phrase')
  await at('angle').selectOption('landscape')
  await moving(true,18.06)
  assert.equal(await at('phrase').inputValue(),'8')
  await at('endLoop').tap()
  assert(!await at('endLoop').isVisible())
  await moving(true,19.6)
  await page.reload({waitUntil:'domcontentloaded'})
  await at('play').tap()
  await moving(false,time-.05)
  assert(await video(v => v.controls))
  await page.locator('#moments button').nth(1).tap()
  await moving(false,11.6)
  await page.locator('#moments button').nth(0).tap()
  await page.waitForFunction(() => Math.abs(document.querySelector('video').currentTime-8.85) < .5)
  const films = await page.evaluate(() => JSON.parse(document.querySelector('#catalogue').textContent))
  const ids = new Set([...films.films,...films.studies].map(f => f.id))
  assert.equal(ids.size,await page.locator('.item').count())
  const questions = new Map(films.films.filter(f => f.side).map(f => [f.id,f]))
  for(const id of ['dialogue','offer','07','09','09b','16','19','20',...questions.keys(),'performance','00']){
    if(!ids.has(id)) continue
    await page.locator('[data-key="'+id+'"]').tap()
    const compare = films.studies.some(f => f.id === id && f.comparison)
    await moving(false,.3,compare ? 936 : 0)
    await fits()
    await shot(id)
    if(questions.has(id)){
      // Check the jump against the dialogue in this cut, including quotes
      // such as “Isn’t a plan” that start in the middle of a caption.
      const cue = page.locator('#moments button').first()
      const label = await cue.evaluate(el => el.lastChild.textContent)
      const time = await cue.locator('time').textContent()
      const target = time.split(':').reduce((n,t) => 60*n + Number(t), 0)
      const nearby = questions.get(id).phrases
        .filter(([start,end]) => start < target+1.5 && end > target-.5)
        .map(([, ,line]) => line).join(' ')
      const plain = s => s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
      assert(plain(label) && plain(nearby).includes(plain(label)), id+' '+label)
      await cue.tap()
      await moving(false,target-.51)
      assert(await video(v => v.currentTime) < target+2)
    }
    if(id === '16'){
      for(const [label,t] of [['The mug',4.9], ['I’m counting her',34.1]]){
        await page.locator('#moments button').filter({hasText:label}).tap()
        await moving(false,t)
        assert(await video(v => v.currentTime) < t + 1.65)
      }
    }
    if(id === 'offer' || id === '00'){
      assert(await at('more').evaluate(a => a.hasAttribute('download') && a.href.endsWith('.mp4')))
      await page.locator('#moments button').first().tap()
      await moving(false,id === '00' ? 3.9 : 6.4)
    }
    if(compare){
      const reel = films.studies.find(f => f.id === id)
      const jumps = page.locator('#moments button')
      assert.equal(await jumps.count(),reel.moments.length)
      assert(reel.moments.length >= (id === 'performance' ? 10 : 4))
      assert.equal(reel.moments[0][0],0)
      if(id === 'performance') assert(reel.moments.some(([,label]) => label === '“I’m counting her”'))
      for(const [t] of reel.moments) assert(t >= 0 && t < reel.frames/30)
      // Establish a speaking frame even if a long browser load hold
      // allowed the clip to reach the end before this check.
      await video(v => { v.pause(); v.currentTime=1 })
      await subtitles('en',true)
      if(id==='dialogue') await page.waitForFunction(() => document.querySelector('#words').textContent.includes('building'))
      if(!await at('forward').isVisible()) await page.locator('summary').tap()
      await at('forward').tap()
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return v.paused && !v.seeking && !v.controls
      })
      const player = await at('player').boundingBox(), words = await at('words').boundingBox()
      assert(words.y >= player.y+player.height-.1)
      await shot(id+'-detail')
      if(id==='dialogue'){
        await subtitles('ja',true)
        await page.waitForFunction(() => /[^\x00-\x7f]/.test(document.querySelector('#words').textContent))
        await at('language').selectOption('')
        assert(!await at('words').isVisible())
        await subtitles('en',true)
      }
      await at('player').tap()
      await moving(false,.3,936)
      assert(!await video(v => v.controls))
      await at('angle').selectOption('landscape')
      await moving(true)
      await shot(id+'-wide')
      await page.setViewportSize({width:852,height:393})
      await fits()
      const buttons = await at('steps').boundingBox()
      const screen = await at('player').boundingBox()
      assert(buttons.y+buttons.height<=393 && screen.x+screen.width<=buttons.x)
      await shot(id+'-rotated')
      await page.setViewportSize(device)
      assert((await at('detail').textContent()).includes('left'))
      await at('angle').selectOption('auto')
      await moving(false,.3,936)
      assert((await at('detail').textContent()).includes('above'))
      assert.equal(await at('phrase').locator('option').count(),reel.phrases.length+1)
      await at('phrase').selectOption('0')
      await moving(false,.4,936)
      assert(await at('endLoop').isVisible())
      await jumps.last().scrollIntoViewIfNeeded()
      await jumps.last().tap()
      const cue = reel.moments.at(-1)[0]
      await moving(false,cue-.04,936)
      assert(await video(v=>v.currentTime)<cue+5)
      assert(!await at('endLoop').isVisible())
      assert(await video(v => v.getBoundingClientRect().top >= 0))
    }
  }
  if(ids.has('00')){
    await video(v => { v.currentTime = 10.2 })
    await page.waitForFunction(() => location.hash === '#01' && document.querySelector('h1').textContent === 'Prologue')
    await moving()
  }
  for(const [width,height] of [[320,640],[375,812],[430,932],[852,393]]){
    await page.setViewportSize({width,height})
    await fits()
  }
  await moving(true)
  await at('angle').selectOption('landscape')
  if(!await at('copy').isVisible()) await page.locator('summary').tap()
  await at('copy').tap()
  assert(page.url().endsWith('/landscape'))
  await page.setViewportSize(device)
  await page.reload({waitUntil:'domcontentloaded'})
  assert.equal(await at('angle').inputValue(),'landscape')
  await at('play').tap()
  await moving(true)
  if(folder) await checkPictures(page,site,folder)
  await checkFiles(page,site,ids,shot)
  assert.deepEqual(errors,[])
  console.log(ids.size,'films and studies. Camera, quality, captions, moments, frame steps and mobile playback passed.')
} catch(e){
  console.log(errors.slice(-8),await video(v => [v.currentTime,v.readyState,v.error?.message]).catch(() => null))
  await shot('error').catch(() => {})
  throw e
} finally {
  await browser.close()
}
