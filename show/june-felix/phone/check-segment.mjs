// A real native stream starts, then the first segment after the phone
// pickup doesn't arrive. Run against the local Show and a phone build.
// To test the screening room, serve the phone folder locally and pass
// its URL instead of the Show URL, with --room after the folder path.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {dirname, join} from 'node:path'
import {webkit} from 'playwright-core'
import {sceneFilm} from '../../../src/show/scene-films.ts'

const [site, folder, target] = process.argv.slice(2)
const room = target === '--room'
if(!site || new URL(site).hostname !== '127.0.0.1' || !folder)
  throw Error('Pass the local Show URL on 127.0.0.1 and the phone build folder.')
const film = sceneFilm('book-11')
const variant = join(folder, dirname(new URL(film.portrait).pathname), 'v480')
const backup = join(folder, new URL(film.fallback.portrait).pathname)
const streamURL = room ? new URL(new URL(film.portrait).pathname, site).href : film.portrait
const fileURL = room ? new URL(new URL(film.fallback.portrait).pathname, site).href : film.fallback.portrait
const browser = await webkit.launch({executablePath:process.env.WEBKIT_PATH, headless:true})

async function exercise(mode){
  let held = 0
  const server = createServer((req, res) => {
    const file = req.url.slice(1)
    if(!/^(index\.m3u8|init_\d+\.mp4|seg_\d+\.m4s)$/.test(file)){
      res.writeHead(404).end()
      return
    }
    let bytes
    try { bytes = readFileSync(join(variant, file)) }
    catch { res.writeHead(404).end(); return }
    const send = () => {
      if(res.destroyed) return
      res.writeHead(200, {
        'Content-Type':file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp4',
        'Content-Length':bytes.length, 'Cache-Control':'no-store',
        'Access-Control-Allow-Origin':'*'
      }).end(bytes)
    }
    // 4 second segments. The browser has enough data to reach 0:44.
    if(/^seg_01[1-3]\.m4s$/.test(file)){
      held++
      if(mode === 'refill') setTimeout(send, 5600).unref()
    } else send()
  })
  const page = await browser.newPage({isMobile:true, hasTouch:true, deviceScaleFactor:2,
    viewport:{width:393, height:852}})
  try {
    await new Promise((resolve, reject) =>
      server.once('error', reject).listen(0, '127.0.0.1', resolve))
    const local = 'http://127.0.0.1:' + server.address().port + '/index.m3u8'
    // WebKit's native player issues requests outside Playwright routing.
    await page.addInitScript(({url, replacement}) => {
      const p = HTMLMediaElement.prototype
      const attr = Object.getOwnPropertyDescriptor(p, 'src')
      Object.defineProperty(p, 'src', {...attr, set(value){
        attr.set.call(this, new URL(value, location.href).href === url ? replacement : value)
      }})
    }, {url:streamURL, replacement:local})
    const errors = []
    let downloads = 0
    page.on('pageerror', e => errors.push(e.message))
    await page.route(fileURL, r => {
      downloads++
      return r.fulfill({path:backup, contentType:'video/mp4', headers:{'Access-Control-Allow-Origin':'*'}})
    })
    const response = await page.goto(new URL(room ? '/#11' : '/show/book-11?lang=en', site).href,
      {waitUntil:'domcontentloaded', timeout:35000})
    assert(response.ok())
    const selector = room ? '#player' : '.show-slot.on video'
    const prompt = room ? '#play' : 'button.ov.tap'
    const video = page.locator(selector)
    if(room) await page.locator(prompt).tap()
    await page.waitForFunction(([selector,prompt]) => {
      const v = document.querySelector(selector)
      return v?.videoWidth && v.readyState >= 2 &&
        ((!v.paused && v.currentTime > .1) || document.querySelector(prompt)?.offsetWidth > 0)
    }, [selector,prompt])
    if(!room && await page.locator(prompt).isVisible()) await page.locator(prompt).tap()
    await video.evaluate(v => { v.currentTime = 42.3 })
    const stuck = await page.waitForFunction(selector => {
      const v = document.querySelector(selector)
      return v && !v.paused && !v.seeking && v.readyState < 3 &&
        v.currentTime > 43.4 && v.currentTime < 44.2 && v.currentTime
    }, selector, {timeout:12000})
    const at = await stuck.jsonValue()
    assert(held > 0)
    if(mode === 'pause'){
      await video.evaluate(v => v.pause())
      await page.waitForTimeout(18000)
    } else {
      await page.waitForFunction(selector => {
        const v = document.querySelector(selector)
        return v && !v.seeking && !v.paused && v.readyState >= 2 && v.currentTime > 44.2
      }, selector, {timeout:30000})
    }
    const state = await video.evaluate(v => ({
      time:v.currentTime, audible:!v.muted && v.volume > 0, error:v.error?.code,
      file:v.currentSrc.startsWith('blob:'), paused:v.paused, stream:v.dataset.stream
    }))
    assert.equal(state.error, undefined)
    assert.equal(state.paused, mode === 'pause')
    assert(state.audible)
    assert.equal(state.file, mode === 'stall')
    if(room) assert.equal(await page.locator('#quality').inputValue(), mode === 'stall' ? 'file' : '')
    else assert.equal(state.stream, mode === 'stall' ? fileURL : streamURL)
    assert.equal(downloads, mode === 'stall' ? 1 : 0)
    assert(mode === 'pause' ? Math.abs(state.time-at) < .1 : state.time < at+2)
    assert.deepEqual(errors, [])
    console.log(mode, at.toFixed(3), state.time.toFixed(3), 'MP4 downloads', downloads)
  } finally {
    server.close()
    server.closeAllConnections()
    await page.close()
  }
}
try {
  for(const mode of ['refill','pause','stall']) await exercise(mode)
} finally {
  await browser.close()
}
