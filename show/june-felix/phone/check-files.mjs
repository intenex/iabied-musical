// Exercise the independent MP4 path and the actual media error handler on a mobile viewport.
import assert from 'node:assert/strict'

export async function checkFiles(page, site, ids, shot){
  const get = key => page.locator('#'+key)
  const key = ids.has('11') ? '11' : '01'
  const time = key === '11' ? 43 : 8.8
  const ready = async (wide, t, playing) => {
    await page.waitForFunction(([wide,t,playing]) => {
      const v = document.querySelector('video')
      return document.querySelector('#quality').value === 'file' && v.currentSrc.startsWith('blob:') &&
        !v.error && !v.seeking && v.readyState >= 2 && v.paused !== playing &&
        (v.videoWidth > v.videoHeight) === wide && v.currentTime >= t
    }, [wide,t,playing], {timeout:60000})
    assert(await get('player').evaluate(v => v.currentTime) < t + 4)
  }
  const url = new URL('?mp4=1#'+key+'/'+time, site)
  const streams = []
  const trace = r => { if(/\.m3u8($|\?)/.test(r.url())) streams.push(r.url()) }
  page.on('request', trace)
  await page.goto(url.href, {waitUntil:'domcontentloaded'})
  await get('play').tap()
  await ready(false, time+.2, true)
  await get('language').selectOption('en')
  await page.waitForFunction(() => Array.from(document.querySelector('video').textTracks)
    .some(t => t.language === 'en' && t.mode === 'showing' && t.cues?.length))
  await shot('mp4')
  const t = await get('player').evaluate(v => v.currentTime)
  await get('angle').selectOption('landscape')
  await ready(true, t, true)
  await get('play').tap()
  // A simulated tap can return before WebKit has finished pausing.
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v.paused && !v.seeking && v.readyState >= 2
  })
  const at = await get('player').evaluate(v => v.currentTime)
  await get('angle').selectOption('auto')
  await ready(false, at-.035, false)
  assert(Math.abs(await get('player').evaluate(v => v.currentTime) - at) < .035)
  await page.locator('summary').tap()
  const frame = Number(await get('scrub').inputValue())
  await get('forward').tap()
  await page.waitForFunction(() => !document.querySelector('video').seeking)
  assert.equal(Number(await get('scrub').inputValue()), frame+1)
  assert(await get('more').evaluate(a => a.hasAttribute('download') && a.href.endsWith('.mp4')))
  page.off('request', trace)
  assert.deepEqual(streams, [])
  // Start a second visit on the ordinary stream. A malformed master
  // exercises the hls.js fatal callback. For WebKit's native HLS,
  // interrupt the running picture with undecodable video instead.
  const native = await page.evaluate(() => /^Apple/.test(navigator.vendor) &&
    !!document.querySelector('video').canPlayType('application/vnd.apple.mpegurl'))
  const requests = []
  const count = r => { if(r.url().includes('/play/book-')) requests.push(r.url()) }
  page.on('request', count)
  const manifest = '**/book-'+key+'/*/portrait/master.m3u8'
  const corrupt = route => route.fulfill({contentType:'application/vnd.apple.mpegurl',body:'Bad stream'})
  if(!native) await page.route(manifest,corrupt)
  url.search = ''
  await page.goto(url.href, {waitUntil:'domcontentloaded'})
  await get('play').tap()
  let before = time
  if(native){
    await page.waitForFunction(t => {
      const v = document.querySelector('video')
      return !v.paused && v.readyState >= 2 && !v.seeking && v.currentTime > t+.35
    }, time)
    assert.equal(await get('quality').inputValue(), '')
    before = await get('player').evaluate(v => {
      const t = v.currentTime
      v.src = 'data:video/mp4;base64,AA=='
      v.load()
      return t
    })
  }
  await ready(false, native ? before-.16 : time+.25, true)
  if(!native) await page.unroute(manifest,corrupt)
  assert.equal(requests.length, 1)
  assert(requests[0].includes('/play/book-'+key+'-'))
  page.off('request', count)
  await shot('recovered')
  console.log('Direct MP4, camera change, step and stream recovery',key,before,
    await get('player').evaluate(v => v.currentTime))
  if(new URL(site).hostname !== '127.0.0.1') return
  // A mobile network can answer a file request with an HTML page and
  // status 200. The viewer must offer Retry at the original bookmark.
  const direct = '**/play/book-'+key+'-*-portrait.mp4'
  let rejected = 0
  const portal = route => {
    rejected++
    return route.fulfill({status:200, contentType:'text/html', body:'<p>Connection interrupted</p>'})
  }
  await page.route(direct, portal)
  url.search = '?mp4=1'
  await page.goto(url.href, {waitUntil:'domcontentloaded'})
  await get('play').filter({hasText:'Retry'}).waitFor({state:'visible'})
  assert.equal(rejected, 1)
  assert.match(await get('notice').innerText(), /Retry/)
  await page.unroute(direct, portal)
  await get('play').tap()
  await ready(false, time+.2, true)
  console.log('Retried the original bookmark after an HTML response', key, time)
  // Model a return to a saved tab. Substitute only the revision in the
  // catalogue. The fictional new MP4 is the checked local file.
  await get('play').tap()
  const bookmark = await get('player').evaluate(v => v.currentTime)
  const catalogue = await page.evaluate(() => JSON.parse(document.querySelector('#catalogue').textContent))
  const row = catalogue.films.find(f => f.id === key)
  const latest = 'jf-0000cafe0001'
  const original = row.backup
  const earlier = row.base.split('/').at(-1)
  const newer = structuredClone(catalogue)
  const changed = newer.films.find(f => f.id === key)
  changed.base = row.base.replace(earlier,latest)
  changed.backup = row.backup.replace(earlier,latest)
  newer.published++
  let served = newer, downloads = 0
  const pointer = '**/room.json'
  const reply = route => route.fulfill({json:served})
  const download = route => {
    downloads++
    return route.continue({url:new URL(original+'-portrait.mp4',site).href})
  }
  await page.route(pointer,reply)
  await page.route(direct,download)
  const resume = async () => {
    const pending = page.waitForResponse(r => r.url().endsWith('/room.json'))
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await pending
  }
  await resume()
  await page.waitForFunction(rev => document.querySelector('#more').href.includes(rev), latest)
  await ready(false, bookmark-.17, false)
  served = catalogue
  await resume()
  await page.waitForTimeout(240)
  await ready(false, bookmark-.17, false)
  assert(Math.abs(await get('player').evaluate(v => v.currentTime) - bookmark) < .2)
  assert((await get('more').getAttribute('href')).includes(latest))
  assert.equal(downloads,1)
  await page.unroute(pointer,reply)
  await page.unroute(direct,download)
  console.log('Kept the bookmark through a new release and ignored an older catalogue', key, bookmark)
}
