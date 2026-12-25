// Test a real Show tab across several releases, including a stale response.
// This only runs on a loopback Show. It uses Just a Tool's local phone MP4s
// and makes all the fictional revision URLs unavailable outside this tab.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {webkit} from 'playwright-core'
import {launch} from '../../../render/browser.ts'
import {sceneFilm, SCENE_FILMS} from '../../../src/show/scene-films.ts'

const [site, folder] = process.argv.slice(2)
if(!site || new URL(site).hostname !== '127.0.0.1' || !folder)
  throw Error('Pass the local Show URL on 127.0.0.1 and the matching phone build folder.')
const native = process.env.WEBKIT_PATH
const browser = native ? await webkit.launch({executablePath:native, headless:true}) : await launch()
const portrait = {width:393, height:852}
const id = 'book-11'
const host = 'https://iabied-interludes-2.pages.dev'
const home = new URL('/show/'+id+'?lang=en', site).href
const rev = i => 'jf-cafe0000000'+i
const selector = '.show-slot.on video'
const opts = {isMobile:true, hasTouch:true, deviceScaleFactor:2, viewport:portrait}
try {
  const page = await browser.newPage(opts)
  const video = page.locator(selector)
  let release = 1
  let delayed
  let signalStart
  const started = new Promise(resolve => { signalStart = resolve })
  const issues = [], copies = [], lookups = []
  page.on('pageerror', e => issues.push(e.message))
  await page.addInitScript(() => {
    // WebKit's native HLS fetches do not pass through route().
    const p = HTMLMediaElement.prototype
    const attr = Object.getOwnPropertyDescriptor(p, 'src')
    Object.defineProperty(p, 'src', {...attr, set(value){
      if(value?.includes('/book-11/') && value.endsWith('.m3u8')){
        setTimeout(() => this.dispatchEvent(new Event('error')), 90)
      } else attr.set.call(this, value)
    }})
  })
  const headers = {'Access-Control-Allow-Origin':'*', 'Cache-Control':'no-store'}
  await page.route(host+'/**', r => {
    const path = new URL(r.request().url()).pathname
    if(path === '/current.json'){
      lookups.push(release)
      const films = {}
      for(const key of [...Object.keys(SCENE_FILMS), 'book-20']){
        const previous = sceneFilm(key).portrait.split('/').at(-3)
        films[key] = {revision:key === id ? rev(release) : previous, backup:true,
          replaces:[previous, ...Array.from({length:release-1}, (_, i) => rev(i+1))]}
      }
      const respond = () => r.fulfill({headers, json:{version:1,films}})
      if(release !== 7 || delayed) return respond()
      // Allow pause to land while the response from pressing Play is in flight.
      signalStart()
      return new Promise(resolve => { delayed = () => resolve(respond()) })
    }
    const match = /^\/play\/book-11-jf-([0-9a-f]{12})-(landscape|portrait)\.mp4$/.exec(path)
    if(!match) return r.fulfill({status:404,headers})
    copies.push(path)
    const source = sceneFilm(id).fallback[match[2]]
    return r.fulfill({path:join(folder, new URL(source).pathname), headers, contentType:'video/mp4'})
  })
  const settle = async (n, view, paused, from) => {
    await page.waitForFunction(([selector, tail, stopped, min]) => {
      const v = document.querySelector(selector)
      return v?.dataset.stream?.endsWith(tail) && !v.error && v.readyState >= 2 &&
        !v.seeking && v.videoWidth && v.paused === stopped && v.currentTime > min
    }, [selector, rev(n)+'-'+view+'.mp4', paused, from], {timeout:15000})
    const t = await video.evaluate(v => {
      if(!v.currentSrc.startsWith('blob:') || v.muted || v.volume <= 0) throw Error('Missing audible backup')
      return v.currentTime
    })
    assert(t < from+2.5)
    console.log(n, view, paused?'paused':'playing', t.toFixed(3))
    return t
  }
  const signal = async event => {
    const previous = lookups.length
    await page.evaluate(ev => window.dispatchEvent(new Event(ev)), event)
    await page.waitForTimeout(250)
    assert(lookups.length > previous)
  }
  try{
    assert((await page.goto(home,{waitUntil:'domcontentloaded'})).ok())
    await page.waitForFunction(s => {
      const v = document.querySelector(s)
      return v?.videoWidth && v.readyState >= 2 && (!v.paused || document.querySelector('button.ov.tap')?.offsetWidth)
    }, selector)
    if(await page.locator('button.ov.tap').isVisible()) await page.locator('button.ov.tap').tap()
    await settle(1, 'portrait', false, .05)
    assert.equal(copies.length, 1)
    await video.evaluate(v => { v.currentTime = 18 })
    await settle(1, 'portrait', false, 18.1)
    await page.keyboard.press('k')
    const t = await settle(1, 'portrait', true, 17.99)
    release = 2
    await signal('pageshow')
    assert(Math.abs(await settle(2,'portrait',true,t-.2)-t)<.2)
    await page.setViewportSize({width:852,height:393})
    assert(Math.abs(await settle(2,'landscape',true,t-.2)-t)<.2)
    release = 1
    await signal('online')
    assert.equal(copies.length, 3)
    await settle(2,'landscape',true,t-.2)
    release = 3
    await page.keyboard.press('k')
    const playing = await settle(3,'landscape',false,t+.15)
    release = 4
    await signal('pageshow')
    await settle(4,'landscape',false,playing+.1)
    await signal('pageshow')
    await page.waitForTimeout(300)
    assert.equal(copies.length,5)
    // A phone may discard this tab between visits. A lagging mirror
    // after a full navigation cannot replace the release it has seen.
    release = 1
    const prior = copies.length
    await page.reload({waitUntil:'domcontentloaded'})
    await page.waitForFunction(s => document.querySelector(s)?.videoWidth > 0, selector)
    const src = await video.getAttribute('data-stream')
    assert(src?.includes(rev(4)), 'Reload went backwards to ' + src)
    assert(copies.slice(prior).every(name => name.includes(rev(4))))
    console.log('Reopened on the latest copy after a stale response.')
    // If both video sources go down, the recorded dialogue continues.
    // On a newer release the film must follow any seek made in audio.
    const audio = '.show-slot.on .slot-radio :is(audio, video)'
    await page.waitForFunction(s => document.querySelector(s)?.readyState >= 2, selector)
    if(await page.locator('button.ov.tap').isVisible()) await page.locator('button.ov.tap').tap()
    else if(await video.evaluate(v => v.paused)) await page.keyboard.press('k')
    await page.waitForFunction(s => !document.querySelector(s)?.paused, selector)
    await video.evaluate(v => { v.currentTime = 18 })
    await settle(4,'landscape',false,18.1)
    const drop = async () => {
      const failAt = await video.evaluate(v => {
        v.dispatchEvent(new Event('error'))
        return v.currentTime
      })
      await page.waitForFunction(s => {
        const a = document.querySelector(s)
        return a?.readyState >= 2 && !a.paused && !a.seeking
      }, audio, {timeout:15000})
      const line = await page.locator(audio).evaluate(a => a.currentTime)
      console.log('Switched to audio', failAt.toFixed(3), line.toFixed(3))
      assert(line >= failAt-.35 && line <= failAt+2)
      await signal('online')
      assert.equal(await page.locator(audio).count(),1)
    }
    const move = async t => {
      await page.locator(audio).evaluate((a,t) => { a.currentTime = t }, t)
      await page.waitForFunction(([s,t]) => document.querySelector(s)?.currentTime > t+.25, [audio,t])
    }
    await drop()
    await move(24)
    const at = () => page.locator(audio).evaluate(a => a.currentTime)
    const resume = await at()
    release = 5
    await signal('pageshow')
    await settle(5,'landscape',false,resume-.2)
    await drop()
    await move(32)
    await page.keyboard.press('k')
    await page.waitForFunction(s => document.querySelector(s)?.paused, audio)
    const paused = await at()
    release = 6
    await signal('online')
    assert(Math.abs(await settle(6,'landscape',true,paused-.2)-paused)<.2)
    assert.equal(await page.locator(audio).count(),0)
    assert.equal(copies.length,prior+3)
    const playButton = label => page.locator('button.ib.play[aria-label^="'+label+'"]').waitFor({state:'attached'})
    await playButton('Play')
    release = 7
    await page.keyboard.press('k')
    await Promise.race([started, page.waitForTimeout(2500).then(() => { throw Error('Missing lookup on play') })])
    // The media element can start before the controls show Pause.
    await playButton('Pause')
    await page.keyboard.press('k')
    await playButton('Play')
    await page.waitForFunction(s => document.querySelector(s)?.paused, selector)
    const atPause = await video.evaluate(v => v.currentTime)
    delayed()
    const changed = await settle(7,'landscape',true,atPause-.2)
    assert(Math.abs(changed-atPause)<1/30, 'Moved from '+atPause+' to '+changed)
    assert.equal(copies.length,prior+4)
    assert.equal(lookups.filter(n => n === 7).length,1)
    console.log('A delayed release survived a pause and kept the exact frame.')
    assert.deepEqual(issues, [])
    console.log('No duplicate or stale film requests.', lookups, copies)
  } catch(e) {
    console.log(issues, lookups, copies, await page.locator('video').evaluateAll(vv =>
      vv.map(v => [v.dataset.stream, v.currentTime, v.paused, v.readyState, v.error?.message])))
    throw e
  }
} finally {
  await browser.close()
}
