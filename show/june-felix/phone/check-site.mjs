// Manual recovery check for the Show's own player. Only exercise Just a Tool.
// WebKit loads the real stream, loses it at the phone pickup, then loses
// the retry before metadata. Chromium gets a missing manifest at startup.
import assert from 'node:assert/strict'
import {webkit} from 'playwright-core'
import {launch} from '../../../render/browser.ts'
import {sceneFilm} from '../../../src/show/scene-films.ts'

const [site, option] = process.argv.slice(2)
const native = process.env.WEBKIT_PATH
const hung = option === '--stall'
if(!site || !/^https?:\/\//.test(site) || (option && !(native && hung)))
  throw Error('Provide the main site URL. WebKit also accepts --stall.')
const film = sceneFilm('book-11')
assert(film.portrait && film.fallback?.portrait)
const browser = native ? await webkit.launch({executablePath:native, headless:true}) : await launch()
try {
  const page = await browser.newPage({isMobile:true, hasTouch:true, deviceScaleFactor:2,
    viewport:{width:393, height:852}})
  const selector = '.show-slot.on video'
  const video = page.locator(selector)
  const errors = [], files = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {
    if(Object.values(film.fallback).includes(r.url())) files.push([r.url(),r.status()])
  })
  if(native){
    // The native player's media requests can bypass Playwright routing.
    // Fail just this one manifest, leaving both actual MP4 requests alone.
    await page.addInitScript(({url, hung}) => {
      const p = HTMLMediaElement.prototype
      const attr = Object.getOwnPropertyDescriptor(p, 'src')
      let started = false
      Object.defineProperty(p,'src',{...attr, set(value){
        if(value === url){
          if(hung) return
          if(started){
            setTimeout(() => this.dispatchEvent(new Event('error')), 120)
            return
          }
          started = true
        }
        attr.set.call(this, value)
      }})
    }, {url:film.portrait, hung})
  } else {
    await page.route(film.portrait, r => r.fulfill({status:404, headers:{'Access-Control-Allow-Origin':'*'}}))
  }
  const playing = async (url, from) => {
    await page.waitForFunction(([selector,url,from]) => {
      const v = document.querySelector(selector)
      return v?.dataset.stream === url && v.readyState >= 2 && !v.error &&
        !v.seeking && !v.paused && v.videoWidth && v.currentTime > from
    }, [selector,url,from], {timeout:45000})
    return video.evaluate(v => ({
      local:v.currentSrc.startsWith('blob:'), time:v.currentTime,
      wide:v.videoWidth > v.videoHeight, sound:!v.muted && v.volume > 0
    }))
  }
  const result = await page.goto(new URL('/show/book-11?lang=en', site).href,
    {waitUntil:'domcontentloaded', timeout:40000})
  assert(result.ok())
  const interrupt = native && !hung
  const first = interrupt ? film.portrait : film.fallback.portrait
  // WebKit may require a tap for audible playback after a slow load.
  // Only press the actual Show overlay. A missing frame still fails.
  const prompt = 'button.ov.tap'
  await page.waitForFunction(([selector,url,prompt]) => {
    const v = document.querySelector(selector)
    return v?.dataset.stream === url && v.readyState >= 2 && v.videoWidth > 0 &&
      ((!v.paused && v.currentTime > .1) || document.querySelector(prompt)?.offsetWidth > 0)
  }, [selector,first,prompt], {timeout:45000})
  if(await page.locator(prompt).isVisible()){
    await page.locator(prompt).tap({timeout:5000})
    console.log('WebKit or Chromium requested a tap to play')
  }
  await playing(first, .1)
  await video.evaluate(v => { v.currentTime = 43.2 })
  await playing(first, 43.32)
  const at = await video.evaluate((v, interrupt) => {
    if(interrupt) v.dispatchEvent(new Event('error'))
    return v.currentTime
  }, !!interrupt)
  const upright = await playing(film.fallback.portrait, at+.1)
  assert(upright.local && upright.sound && !upright.wide && upright.time < at+2)
  await page.setViewportSize({width:852, height:393})
  const wide = await playing(film.fallback.landscape, upright.time+.1)
  assert(wide.local && wide.sound && wide.wide && wide.time < upright.time+2)
  assert.deepEqual(files, [[film.fallback.portrait,200],[film.fallback.landscape,200]])
  assert.deepEqual(errors, [])
  console.log('Just a Tool', interrupt ? 'interrupted' : hung ? 'stalled' : 'missing manifest',
    'pickup',at.toFixed(3),'backup',upright.time.toFixed(3),'rotated',wide.time.toFixed(3))
} finally {
  await browser.close()
}
