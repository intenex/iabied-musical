'use strict'
const $ = selector => document.querySelector(selector)
const player = $('#player')
const angle = $('#angle')
const speed = $('#speed')
const quality = $('#quality')
const language = $('#language')
const titles = $('#titles')
const button = $('#play')
const notice = $('#notice')
const review = $('details')
const scrub = $('#scrub')
const phrase = $('#phrase')
const endLoop = $('#endLoop')
const words = $('#words')
const wide = matchMedia('(orientation: landscape)')
let films, scenes, finale, byId, published
const languages = {en:'English', ja:'日本語', 'zh-Hans':'简体中文'}

// Starts include the approach to the gesture so it can be watched in motion.
const moments = {
  '00': [[3.9, 'The grip'], [6.7, 'The reveal']],
  '01': [[8.8, 'The offer'], [11.6, 'Reverse angle'], [20.9, '“By nine a.m.”'], [91.5, 'The glass']],
  '01~why-quit': [[20.73, '“Isn’t a plan”']],
  '02': [[4.4, 'The phone'], [20.7, '“People building”'], [37, '“Bet on us”']],
  '03': [[22, 'The first bite']],
  '03~look-inside': [[10.25, '“Give them time”']],
  '04': [[26.1, '“Something”'], [30.2, 'June on agents'], [41.6, '“It’s still a machine”']],
  '04~real-case': [[13.67, '“It wanted the prize”']],
  '05': [[22.3, 'The spoon'], [23.6, 'Tasting the ice cream'], [25.45, '“This is a reward”'], [55, '“Thought experiment”']],
  '05~retrain': [[13.33, '“Stopped writing it down”']],
  '06': [[13.5, '“Prime?”'], [36.5, 'Turning to the window']],
  '06~learn-values': [[7.9, '“What we want”']],
  '07': [[19, '“Have to be”'], [40.4, 'Hand under chin']],
  '07~a-little-care': [[14.4, '“Some smart people”']],
  '08': [[0.15, '“It’s still a program”'], [18.1, 'Pointing'], [33.6, '“More men”']],
  '08~air-gap': [[10.83, '“Somebody careful”']],
  '09': [[26.9, 'The microphone']],
  '09~speed-limits': [[17.83, '“So, no magic”']],
  '09b': [[1.15, 'June looks up']],
  '10': [[31.2, 'Door latch'], [43.5, 'Lights out'], [57.6, '“Problem”'], [64, '“Remember”']],
  '11': [[22.4, '“Our?”'], [43, 'Picking up the phone']],
  '11~balance': [[6.8, '“The whole problem”']],
  '12': [[0, 'Phone down'], [46, 'Lifting his chin']],
  '13': [[3, 'Light switch'], [34.95, '“You missed”'], [60, 'The water']],
  '13~ai-checks-ai': [[12.53, '“The first place”']],
  '14': [[0.5, 'Letting go'], [10.3, 'A tired laugh']],
  '14~warning': [[9.3, '“Barely paused”']],
  '15': [[1.65, 'Lifting the kettle'], [3.98, '“Safe as a teakettle”']],
  '15~the-cures': [[11.67, '“Stop building minds”']],
  '16': [[0, 'The pour'], [4.9, 'The mug'], [34.1, '“I’m counting her”'], [44.4, 'Rubbing his eye']],
  '16~the-number': [[19.5, '“Board a plane”']],
  '17': [[0.35, '“Even if I say no”'], [33.4, 'Picking up the letter'], [35.3, 'The turn']],
  '17~china': [[17.13, '“The hardest part”']],
  '18': [[46.5, '“Part of the book”']],
  '18~enforce': [[17.5, '“It should be hard to say”']],
  '19': [[34.4, 'Felix’s answer'], [36, 'The letter'], [44.9, '“If nobody”']],
  '20': [[1.15, 'Door handle'], [3.5, 'June waves'], [16.6, 'Coffee at the window']],
  'offer': [[6.4, 'The offer'], [9.2, 'Reverse angle']]
}

let selected, camera, stream, serial = 0, pending = null, offset = 0, loading, retry
let fileRequest, localURL, lastPicture, direct = false, wantPlay = false, lastTime = 0
if(new URLSearchParams(location.search).get('mp4') === '1') quality.value = 'file'
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const stamp = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
const position = () => pending ?? clamp(player.currentTime - offset, 0, (selected.frames - .5)/30)
const aspect = () => angle.value !== 'auto' ? angle.value :
  wide.matches ? 'landscape' : 'portrait'
const running = () => !player.paused && !player.ended
const active = () => fileRequest ? wantPlay : running()

// An element error can empty currentTime before we get the event. Remember the
// picture the viewer saw, even if the next shot begins between timeupdates.
function rememberPicture(){
  if(!player.requestVideoFrameCallback || lastPicture != null || direct || !running()) return
  lastPicture = player.requestVideoFrameCallback((_, picture) => {
    lastPicture = null
    if(!player.error && !player.seeking && pending === null)
      lastTime = clamp(picture.mediaTime - offset, 0, (selected.frames - .5)/30)
    rememberPicture()
  })
}
function updateClock(){
  if(pending !== null || (player.readyState && !player.error)) lastTime = position()
  const f = clamp(Math.floor(position()*30 + 0.001), 0, selected.frames - 1)
  $('#stamp').value = stamp(f/30) + ' · ' + String(f%30).padStart(2, '0')
  scrub.value = f
  scrub.setAttribute('aria-valuetext', stamp(f/30) + ', frame ' + f%30)
  $('#back').disabled = !f
  $('#forward').disabled = f === selected.frames-1
}
// Keep both faces visible while comparing takes. In the system player,
// let the browser draw its own captions.
function showWords(){
  if(words.hidden) return
  const track = Array.from(player.textTracks).find(t => t.mode === 'hidden' && t.language === language.value)
  words.textContent = Array.from(track?.activeCues || [], c => c.getCueAsHTML().textContent).join(' ')
}
function captions(){
  const below = selected.comparison && language.value && !document.fullscreenElement &&
    !document.pictureInPictureElement && !player.webkitDisplayingFullscreen
  words.hidden = !below
  words.lang = language.value
  for(const el of player.querySelectorAll('track')){
    const on = el.srclang === language.value
    el.track.mode = on ? (below ? 'hidden' : 'showing') : 'disabled'
    if(!on || !el.track.cues?.length) continue
    const delta = offset - (Number(el.dataset.offset) || 0)
    if(delta){
      for(const cue of Array.from(el.track.cues)){
        cue.endTime += delta
        cue.startTime += delta
      }
      el.dataset.offset = String(offset)
    }
  }
  showWords()
}
function stopWait(){
  clearTimeout(loading)
  clearTimeout(retry)
  $('#loading').hidden = true
  $('#loading').removeAttribute('aria-valuenow')
}
function pause(){
  wantPlay = false
  if(fileRequest) button.textContent = 'Play'
  player.pause()
}
function play(){
  wantPlay = true
  if(fileRequest){
    button.textContent = 'Pause'
    return
  }
  const token = serial
  player.playbackRate = +speed.value
  player.play().catch(e => {
    if(token !== serial || e.name === 'AbortError') return
    if(e.name === 'NotAllowedError'){
      wantPlay = false
      button.textContent = 'Play'
      notice.textContent = 'Tap Play to continue.'
    }
    else if(player.error) failed()
  })
}
function failed(){
  stopWait()
  if(!direct){
    // One independent attempt, retaining the last known time and the
    // viewer's play/pause choice. A failed file waits for an explicit retry.
    quality.value = 'file'
    return load(selected, wantPlay, pending ?? (player.readyState && !player.error ? position() : lastTime))
  }
  pause()
  button.textContent = 'Retry'
  notice.textContent = 'Couldn’t load this film. Tap Retry or choose Auto quality to try the stream.'
}
function movieBlob(response, token){
  // Count bytes on their way into the same Blob. No second transfer or
  // retained copy of every chunk on a phone.
  if(!response.body?.pipeThrough || typeof TransformStream !== 'function') return response.blob()
  const total = Number(response.headers.get('Content-Length'))
  const label = $('#loading')
  let bytes = 0
  const body = response.body.pipeThrough(new TransformStream({
    transform(chunk, sink){
      bytes += chunk.byteLength
      if(bytes >= 24 * 1024**2) throw Error('Unexpected file size')
      const percent = total ? Math.min(100, Math.floor(bytes * 100 / total)) : null
      const text = 'Loading MP4 · ' + (total ? percent + '%' : (bytes / 1e6).toFixed(1) + ' MB')
      if(token === serial && label.textContent !== text){
        label.textContent = text
        if(total) label.setAttribute('aria-valuenow', percent)
      }
      sink.enqueue(chunk)
    }
  }))
  return new Response(body, {headers:{'Content-Type':'video/mp4'}}).blob()
}
async function loadFile(path, token){
  // Some static hosts answer Safari’s range probes with the whole file.
  // A local object URL supports seeking even on those connections.
  const request = fileRequest = new AbortController()
  const timeout = setTimeout(() => request.abort(), 90000)
  button.textContent = wantPlay ? 'Pause' : 'Play'
  $('#loading').textContent = 'Loading MP4…'
  loading = setTimeout(() => { $('#loading').hidden = false }, 650)
  controls()
  try{
    const response = await fetch(path, {signal:request.signal})
    if(!response.ok || !/^video\/mp4\b/i.test(response.headers.get('Content-Type'))) throw Error('Missing film')
    const file = await movieBlob(response, token)
    if(token !== serial) return
    stopWait()
    if(!file.size || file.size >= 24 * 1024**2) throw Error('Unexpected file size')
    localURL = URL.createObjectURL(file)
    fileRequest = null
    controls()
    notice.textContent = ''
    player.src = localURL
    player.load()
    if(wantPlay) play()
  }catch{
    if(token !== serial) return
    fileRequest = null
    controls()
    failed()
  }finally{
    clearTimeout(timeout)
  }
}
function waitForPicture(token){
  stopWait()
  if(!running() || token !== serial || document.hidden) return
  $('#loading').textContent = 'Loading film…'
  loading = setTimeout(() => { $('#loading').hidden = false }, 650)
  const t = player.currentTime
  retry = setTimeout(() => {
    if(token !== serial || !running() || document.hidden || player.currentTime > t + .05) return
    // A native player may obtain the playlist but never show the first picture.
    failed()
  }, 12000)
}

// Repeat a phrase, an action, or one chapter of a comparison.
let ranges, loop, ticking = false
function release(){
  loop = null
  phrase.value = ''
  endLoop.hidden = true
}
function repeats(f){
  // Caption cues already lead the words. Extending them into the
  // adjacent cue would repeat a fragment of the next word as well.
  const cues = f.phrases || []
  const actions = f.moments || moments[f.id] || []
  const end = f.frames/30
  ranges = cues.length ? cues : actions.map(([t,text],i) => [t,actions[i+1]?.[0] ?? end,text])
  $('#repeat').hidden = !ranges.length
  const label = f.comparison ? 'Loop a chapter…' : cues.length ? 'Loop a phrase…' : 'Loop an action…'
  phrase.replaceChildren(new Option(label, ''))
  ranges.forEach(([t,,text],i) => phrase.append(new Option(stamp(t)+'  '+text.replace(/\s+/g,' '), i)))
  release()
}
// Recheck only during playback. A single timer would drift at slow
// speeds or if a stream stopped to buffer.
function tick(){
  ticking = !!loop && running()
  if(!ticking) return
  if(pending === null && !player.seeking && player.currentTime-offset >= loop[1]) seek(loop[0])
  requestAnimationFrame(tick)
}
endLoop.onclick = release
phrase.onchange = () => {
  if(!phrase.value) return release()
  loop = ranges[+phrase.value]
  endLoop.hidden = false
  seek(loop[0])
  play()
  if(!ticking) tick()
  window.scrollTo(0, 0)
}

function load(f, start, seconds = 0){
  const token = ++serial
  if(selected !== f) repeats(f)
  selected = f
  scrub.max = f.frames - 1
  camera = aspect()
  const adaptive = !f.playlists
  direct = quality.value === 'file'
  const variant = !direct && quality.value ? 'v' + quality.value + '/index.m3u8' : 'master.m3u8'
  const path = f.playlists ? f.playlists[camera] + '/index.m3u8' : f.base + '/' + camera + '/' + variant

  stopWait()
  cancelCheck()
  player.onerror = player.onloadedmetadata = player.onloadeddata = player.oncanplay = player.onwaiting = null
  if(lastPicture != null) player.cancelVideoFrameCallback(lastPicture)
  lastPicture = null
  fileRequest?.abort()
  fileRequest = null
  wantPlay = start
  player.pause()
  stream?.destroy()
  stream = null
  offset = 0
  player.removeAttribute('src')
  if(localURL) URL.revokeObjectURL(localURL)
  localURL = null
  player.replaceChildren()
  words.hidden = true
  words.textContent = ''
  player.load()
  controls()
  pending = clamp(seconds, 0, (f.frames - .5) / 30)
  button.textContent = 'Play'
  notice.textContent = ''
  $('figure').classList.toggle('tall', camera === 'portrait')
  $('h1').textContent = f.name
  const detail = f.comparison
    ? camera === 'portrait' ? 'Earlier cut above, revised below.' : 'Earlier cut on the left, revised on the right.'
    : f.detail
  $('#detail').textContent = detail || ''
  $('#detail').hidden = !detail
  const more = $('#more')
  const file = (f.backup || f.download) + '-' + camera + '.mp4'
  more.href = f.download ? f.download + '-' + camera + '.mp4' : file
  more.download = ''
  more.textContent = 'Download MP4'
  titles.value = f.id
  quality.hidden = !adaptive && !direct
  language.disabled = !Object.keys(f.tracks || {}).length
  $('#moments').replaceChildren()
  for(const [t, label] of f.moments || moments[f.id] || []){
    const jump = document.createElement('button')
    const time = document.createElement('time')
    time.textContent = stamp(Math.round(t))
    jump.append(time, label)
    jump.onclick = () => { release(); seek(t); play(); window.scrollTo(0, 0) }
    $('#moments').append(jump)
  }
  for(const node of document.querySelectorAll('.item'))
    node.setAttribute('aria-current', String(node.dataset.key === f.id))
  player.poster = f.pics[camera]
  player.setAttribute('aria-label', f.name)
  for(const [code, src] of Object.entries(f.tracks || {})){
    const track = document.createElement('track')
    Object.assign(track, {kind:'subtitles', srclang:code, label:languages[code], src})
    track.onload = () => { if(token === serial) captions() }
    if(f.comparison) track.oncuechange = showWords
    player.append(track)
  }
  updateClock()
  // Seeking the native iPhone player at HAVE_METADATA can leave the
  // clock stuck forever. Wait for the first picture on that source.
  const cue = () => {
    if(token !== serial || pending === null || (!stream && player.readyState < 2)) return
    const t = pending
    pending = null
    lastTime = t
    if(t && Math.abs(player.currentTime - t - offset) > .005) present(t)
    player.playbackRate = +speed.value
    captions()
  }
  player.onloadedmetadata = player.onloadeddata = player.oncanplay = cue
  player.onwaiting = () => waitForPicture(token)
  player.onerror = () => { if(token === serial && player.error) failed() }
  if(direct) return loadFile(file, token)
  // Safari uses the system player. Prefer MSE on Chromium even if its
  // canPlayType also claims native HLS support.
  const apple = /^Apple/.test(navigator.vendor) && player.canPlayType('application/vnd.apple.mpegurl')
  if(!apple && window.Hls?.isSupported()){
    const h = stream = new Hls({
      // Fetch the preceding pictures when a link lands at a segment cut.
      // Stepping back once must be able to show the outgoing shot.
      startPosition: Math.max(0, pending - .5), maxBufferLength: 16, maxMaxBufferLength: 35,
      maxBufferSize: 30_000_000, backBufferLength: 20,
      abrEwmaDefaultEstimate: navigator.connection?.saveData ? 800_000 : 6_000_000
    })
    // The browser shows the encoded presentation timeline. hls.js shifts
    // that timeline by the first fragment's base time, which can change
    // when a bookmark starts in the middle. Native HLS already starts at zero.
    h.on(Hls.Events.INIT_PTS_FOUND, (_, data) => {
      if(token === serial && data.id === 'main' && data.timescale > 0){
        offset = f.starts[camera] - data.initPTS / data.timescale
        captions()
      }
    })
    h.on(Hls.Events.ERROR, (_, error) => { if(token === serial && error.fatal) failed() })
    h.loadSource(path)
    h.attachMedia(player)
  }else{
    player.src = path
    player.load()
  }
  if(start){
    play()
    waitForPicture(token)
  }
}

function openFilm(f, start = true, t = 0){
  history.replaceState(null, '', '#' + f.id + (t ? '/' + t : ''))
  load(f, start, t)
  refreshRoom()
  window.scrollTo(0, 0)
}
// WebKit can report a completed native seek while still displaying the
// first picture or the preceding frame. When paused, give the compositor
// a chance to deliver the target. Retry once inside that exact frame.
let pictureCheck
function cancelCheck(){
  if(!pictureCheck) return
  player.cancelVideoFrameCallback(pictureCheck.callback)
  clearTimeout(pictureCheck.timer)
  pictureCheck = null
}
function present(t, direction = 0){
  cancelCheck()
  if(!stream && player.paused && player.requestVideoFrameCallback){
    const frame = Math.floor(t * 30 + .001)
    const later = direction ? direction > 0 : t * 30 - frame < .65
    const check = pictureCheck = {time:t, retry:(frame + (later ? .8 : .2))/30}
    function seen(_, data){
      if(check !== pictureCheck) return
      if(Math.round(data.mediaTime * 30) === frame) cancelCheck()
      else check.callback = player.requestVideoFrameCallback(seen)
    }
    check.callback = player.requestVideoFrameCallback(seen)
  }
  player.currentTime = t + offset
}
function settled(){
  updateClock()
  const check = pictureCheck
  if(!check || check.timer) return
  check.timer = setTimeout(() => {
    if(check !== pictureCheck) return
    cancelCheck()
    if(player.paused && !player.seeking && !player.error && Math.abs(position()-check.time) < .001)
      player.currentTime = check.retry
  }, 110)
}
function seek(seconds, direction = 0){
  if(loop && (seconds < loop[0] || seconds >= loop[1])) release()
  lastTime = seconds
  if(player.readyState < 1 || pending !== null) pending = seconds
  else present(seconds, direction)
  updateClock()
}
function step(inc){
  pause()
  const frame = clamp(Math.floor(position() * 30 + .001) + inc, 0, selected.frames - 1)
  seek((frame + .5)/30, inc)
}
function changeCamera(){
  if(aspect() !== camera) load(selected, active(), position())
}
angle.onchange = changeCamera
wide.addEventListener('change', changeCamera)
quality.onchange = () => {
  const url = new URL(location.href)
  if(quality.value === 'file') url.searchParams.set('mp4','1')
  else url.searchParams.delete('mp4')
  history.replaceState(null, '', url)
  load(selected, active(), position())
}
language.onchange = captions
document.addEventListener('fullscreenchange', captions)
for(const event of ['webkitbeginfullscreen','webkitendfullscreen','enterpictureinpicture','leavepictureinpicture'])
  player.addEventListener(event, captions)
speed.onchange = () => player.playbackRate = +speed.value
titles.onchange = () => openFilm(byId.get(titles.value))
button.onclick = () => {
  if(button.textContent === 'Retry') load(selected, true, position())
  else if(active()) return pause()
  else play()
  refreshRoom()
  // A small landscape screen puts the play button below the picture.
  window.scrollTo(0, 0)
}
scrub.oninput = () => {
  const frame = +scrub.value
  pause()
  seek((frame + .5)/30)
}
$('#back').onclick = () => step(-1)
$('#forward').onclick = () => step(1)
$('#copy').onclick = async () => {
  pause()
  const time = (Math.floor(position() * 30 + .001) + .5) / 30
  const view = angle.value === 'auto' ? '' : '/' + camera
  history.replaceState(null, '', '#' + selected.id + '/' + time.toFixed(4) + view)
  try{
    await navigator.clipboard.writeText(location.href)
    notice.textContent = 'Link copied for this moment.'
  }catch{
    notice.textContent = 'This moment is in the address bar. Copy the address to save it.'
  }
}
// Keep the picture clear, including during the first seconds of a replay.
function controls(){
  player.controls = !review.open && !fileRequest
}
player.onclick = () => {
  if(player.controls || (!review.open && !fileRequest)) return
  if(active()) pause()
  else play()
}
review.ontoggle = () => {
  controls()
  if(review.open) window.scrollTo(0, 0)
  else release()
}
player.onplay = () => {
  if(fileRequest || player.paused) return
  cancelCheck()
  wantPlay = true
  controls()
  waitForPicture(serial)
  button.textContent = 'Pause'
  if(loop && !ticking) tick()
}
document.addEventListener('visibilitychange', () => {
  if(!document.hidden && running() && player.readyState < 3) waitForPicture(serial)
})
player.onplaying = () => { stopWait(); notice.textContent = ''; rememberPicture() }
player.onpause = () => {
  controls()
  if(player.paused && !fileRequest && !player.error && player.readyState && button.textContent !== 'Retry'){
    wantPlay = false
    button.textContent = 'Play'
    stopWait()
  }
}
player.ontimeupdate = updateClock
player.onseeked = settled
player.onended = () => {
  wantPlay = false
  if(loop){ seek(loop[0]); play(); return }
  button.textContent = 'Replay'
  if(!$('#advance').checked) return
  const index = scenes.indexOf(selected)
  if(index >= 0 && scenes[index + 1]) openFilm(scenes[index + 1])
  else if(selected.id === '19' && finale.length) openFilm(finale[0])
}

function list(name, group){
  if(!group.length) return
  const heading = document.createElement('h2'), section = document.createElement('div')
  heading.textContent = name
  section.className = 'list'
  $('#choices').append(heading, section)
  const choices = document.createElement('optgroup')
  choices.label = name
  titles.append(choices)
  for(const f of group){
    const link = document.createElement('button')
    link.className = 'item'
    link.dataset.key = f.id
    const image = new Image(), label = document.createElement('b'), time = document.createElement('small')
    image.src = f.thumb
    image.alt = ''
    image.loading = 'lazy'
    label.textContent = (films.includes(f) && !f.side ? f.id + ' · ' : '') + f.name
    time.textContent = stamp(Math.round(f.frames/30))
    link.append(image, label, time)
    link.onclick = () => openFilm(f)
    section.append(link)
    choices.append(new Option(label.textContent, f.id))
  }
}
function catalogue(data){
  films = data.films
  published = data.published
  byId = new Map([...films, ...data.studies].map(f => [f.id, f]))
  scenes = films.filter(f => !f.side && f.id !== '20')
  finale = films.filter(f => f.id === '20')
  titles.replaceChildren()
  $('#choices').replaceChildren()
  list('Featured moments', data.studies)
  list('Scenes', scenes)
  list('Curtain call', finale)
  list('Side questions', films.filter(f => f.side))
  $('#foot').textContent = films.length + ' films · ' + (films.length < 37
    ? 'Refresh this page for newly finished scenes.' : 'Both cameras available for every film.')
}
catalogue(JSON.parse($('#catalogue').textContent))

// A saved screening-room tab can survive a release. Revalidate this
// alias's own catalogue, never the site's or another preview's cuts.
let checking = false
async function refreshRoom(){
  if(checking || document.hidden || !/^https?:$/.test(location.protocol)) return
  checking = true
  const request = new AbortController()
  const timer = setTimeout(() => request.abort(), 3500)
  try {
    const response = await fetch('./room.json', {cache:'no-store', signal:request.signal, redirect:'error'})
    if(!response.ok) return
    const next = await response.json()
    if(!Number.isSafeInteger(next.published) || next.published <= published ||
       !Array.isArray(next.films) || !Array.isArray(next.studies)) return
    const rows = [...next.films, ...next.studies]
    if(new Set(rows.map(f => f.id)).size !== rows.length ||
       !rows.every(f => typeof f.id === 'string' && f.frames > 0 && f.pics?.portrait && f.pics.landscape)) return
    const replacement = rows.find(f => f.id === selected.id)
    if(!replacement || !next.films.every(f => f.base && f.backup)) return
    const t = pending ?? (player.error ? lastTime : position())
    const playing = active() || wantPlay
    const changed = JSON.stringify(selected) !== JSON.stringify(replacement)
    catalogue(next)
    if(changed) load(replacement, playing, t)
    else {
      selected = replacement
      titles.value = selected.id
      for(const node of document.querySelectorAll('.item'))
        node.setAttribute('aria-current', String(node.dataset.key === selected.id))
    }
  } catch {
    // Keep the loaded film usable when offline or on an interrupted response.
  } finally {
    clearTimeout(timer)
    checking = false
  }
}
addEventListener('pageshow', event => { if(event.persisted) refreshRoom() })
addEventListener('online', refreshRoom)
document.addEventListener('visibilitychange', refreshRoom)

function route(){
  const [id, t, view] = location.hash.slice(1).split('/')
  angle.value = ['landscape','portrait'].includes(view) ? view : 'auto'
  load(byId.get(id) || scenes[0] || films[0], false, Number(t) || 0)
}
addEventListener('hashchange', route)
route()
