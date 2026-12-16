// Manual phone check for a screening server. The test only plays the selected scenes.
import {webkit} from 'playwright-core'
import {launch} from '../../../render/browser.ts'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'

const [site, snapshots] = process.argv.slice(2)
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
async function subtitles(code){
  await at('language').selectOption(code)
  await page.waitForFunction(code => Array.from(document.querySelector('video').textTracks)
    .some(x => x.language === code && x.mode === 'showing' && x.cues?.length), code)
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
  for(const which of ['forward','back']){
    const start = await video(v => Math.floor(30*v.currentTime+.001))
    await at(which).tap()
    await page.waitForFunction(frame => {
      const v = document.querySelector('video')
      return v.paused && !v.seeking && Math.floor(30*v.currentTime+.001) === frame
    }, start + (which === 'forward' ? 1 : -1))
  }
  await at('copy').tap()
  assert(page.url().includes('#01/'))
  const time = await video(v => v.currentTime)
  await page.reload({waitUntil:'domcontentloaded'})
  await at('play').tap()
  await moving(false,time-.05)
  await page.locator('#moments button').nth(1).tap()
  await moving(false,11.6)
  await page.locator('#moments button').nth(0).tap()
  await page.waitForFunction(() => Math.abs(document.querySelector('video').currentTime-8.85) < .5)
  const films = await page.evaluate(() => JSON.parse(document.querySelector('#catalogue').textContent))
  const ids = new Set([...films.films,...films.studies].map(f => f.id))
  assert.equal(ids.size,await page.locator('.item').count())
  for(const id of ['dialogue','offer','07','09','09b','19','20','07~a-little-care','performance','00']){
    if(!ids.has(id)) continue
    await page.locator('[data-key="'+id+'"]').tap()
    const wide = films.studies.some(f => f.id === id && f.fixed)
    await moving(wide)
    await fits()
    await shot(id)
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
  assert.deepEqual(errors,[])
  console.log(ids.size,'films and studies. Camera, quality, captions, moments, frame steps and mobile playback passed.')
} catch(e){
  console.log(errors.slice(-8),await video(v => [v.currentTime,v.readyState,v.error?.message]).catch(() => null))
  await shot('error').catch(() => {})
  throw e
} finally {
  await browser.close()
}
