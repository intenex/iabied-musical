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
const {films, studies} = JSON.parse($('#catalogue').textContent)
const scenes = films.filter(f => !f.side && f.id !== '20')
const finale = films.filter(f => f.id === '20')
const questions = films.filter(f => f.side)
const byId = new Map([...films, ...studies].map(f => [f.id, f]))
const languages = {en:'English', ja:'日本語', 'zh-Hans':'简体中文'}

// Starts include the approach to the gesture so it can be watched in motion.
const moments = {
  '00': [[3.9, 'The grip'], [6.7, 'The reveal']],
  '01': [[8.8, 'The offer'], [11.6, 'Reverse angle'], [20.9, '“By nine a.m.”'], [91.5, 'The glass']],
  '02': [[4.4, 'The phone'], [20.7, '“People building”'], [37, '“Bet on us”']],
  '03': [[22, 'The first bite']],
  '03~look-inside': [[10.25, '“Give them time”']],
  '04': [[26.1, '“Something”']],
  '05': [[22.3, 'The spoon'], [55, '“Thought experiment”']],
  '06': [[13.5, '“Prime?”'], [36.5, 'Turning to the window']],
  '07': [[19, '“Have to be”'], [40.4, 'Hand under chin']],
  '07~a-little-care': [[14.4, '“Some smart people”']],
  '08': [[18.1, 'Pointing'], [33.6, '“More men”']],
  '09': [[26.9, 'The microphone']],
  '10': [[31.2, 'Door latch'], [43.5, 'Lights out'], [57.6, '“Problem”'], [64, '“Remember”']],
  '11': [[22.4, '“Our?”'], [43, 'Picking up the phone']],
  '12': [[0, 'Phone down'], [46, 'Lifting his chin']],
  '13': [[3, 'Light switch'], [34.95, '“You missed”'], [60, 'The water']],
  '14': [[0.5, 'Letting go'], [10.3, 'A tired laugh']],
  '15': [[1.65, 'Lifting the kettle'], [3.98, '“Safe as a teakettle”']],
  '16': [[0, 'The pour'], [38.3, 'The mug'], [44.4, 'Rubbing his eye']],
  '17': [[0.35, '“Even if I say no”'], [33.4, 'Picking up the letter'], [35.3, 'The turn']],
  '18': [[46.5, '“Part of the book”']],
  '19': [[34.4, 'Felix’s answer'], [36, 'The letter'], [44.9, '“If nobody”']],
  '20': [[1.15, 'Door handle'], [3.5, 'June waves'], [16.6, 'Coffee at the window']],
  'offer': [[6.4, 'The offer'], [9.2, 'Reverse angle']]
}

let selected, camera, stream, serial = 0, pending = null, offset = 0, loading, retry
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const stamp = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
const position = () => pending ?? clamp(player.currentTime - offset, 0, (selected.frames - .5)/30)
const aspect = () => angle.value !== 'auto' ? angle.value :
  wide.matches ? 'landscape' : 'portrait'
const running = () => !player.paused && !player.ended

function updateClock(){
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
}
function play(){
  const token = serial
  player.playbackRate = +speed.value
  player.play().catch(e => {
    if(token !== serial || e.name === 'AbortError') return
    if(e.name === 'NotAllowedError') notice.textContent = 'Tap Play on the video to continue.'
    else if(player.error) failed()
  })
}
function failed(){
  stopWait()
  player.pause()
  button.textContent = 'Retry'
  notice.textContent = 'Couldn’t load this film. Tap Retry or follow the link under the frame controls.'
}
function waitForPicture(token, attempt){
  stopWait()
  if(!running() || token !== serial || document.hidden) return
  loading = setTimeout(() => { $('#loading').hidden = false }, 650)
  const t = player.currentTime
  retry = setTimeout(() => {
    if(token !== serial || !running() || document.hidden || player.currentTime > t + .05) return
    // A native player may obtain the playlist but never show the first picture.
    // Retry once at the same time, then leave the decision to the viewer.
    if(attempt) failed()
    else load(selected, true, position(), 1)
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

function load(f, start, seconds = 0, attempt = 0){
  const token = ++serial
  if(selected !== f) repeats(f)
  selected = f
  scrub.max = f.frames - 1
  camera = aspect()
  const adaptive = !f.playlists
  const variant = quality.value ? 'v' + quality.value + '/index.m3u8' : 'master.m3u8'
  const path = f.playlists ? f.playlists[camera] + '/index.m3u8' : f.base + '/' + camera + '/' + variant

  stopWait()
  player.onerror = player.onloadedmetadata = player.onwaiting = null
  player.pause()
  stream?.destroy()
  stream = null
  offset = 0
  player.removeAttribute('src')
  player.replaceChildren()
  words.hidden = true
  words.textContent = ''
  player.load()
  controls()
  pending = clamp(seconds, 0, (f.frames - .5) / 30)
  button.textContent = 'Play'
  notice.textContent = attempt ? 'Reconnecting at ' + stamp(pending) + '…' : ''
  $('figure').classList.toggle('tall', camera === 'portrait')
  $('h1').textContent = f.name
  const detail = f.comparison
    ? camera === 'portrait' ? 'Earlier cut above, revised below.' : 'Earlier cut on the left, revised on the right.'
    : f.detail
  $('#detail').textContent = detail || ''
  $('#detail').hidden = !detail
  const more = $('#more')
  more.href = f.download ? f.download + '-' + camera + '.mp4' : path
  more.toggleAttribute('download', !!f.download)
  more.textContent = f.download ? 'Download MP4' : 'Open stream ↗'
  titles.value = f.id
  quality.hidden = !adaptive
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
  player.onloadedmetadata = () => {
    if(token !== serial) return
    const t = pending
    pending = null
    if(t && Math.abs(player.currentTime - t - offset) > .005) player.currentTime = t + offset
    player.playbackRate = +speed.value
    captions()
  }
  player.onwaiting = () => waitForPicture(token, attempt)
  player.onerror = () => { if(token === serial && player.error) failed() }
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
    waitForPicture(token, attempt)
  }
}

function openFilm(f, start = true, t = 0){
  history.replaceState(null, '', '#' + f.id + (t ? '/' + t : ''))
  load(f, start, t)
  window.scrollTo(0, 0)
}
function seek(seconds){
  if(loop && (seconds < loop[0] || seconds >= loop[1])) release()
  if(player.readyState < 1 || pending !== null) pending = seconds
  else player.currentTime = seconds + offset
  updateClock()
}
function step(inc){
  player.pause()
  const frame = clamp(Math.floor(position() * 30 + .001) + inc, 0, selected.frames - 1)
  const target = (frame + .5)/30
  // Native HLS can finish a one-frame seek while still presenting the
  // previous sample. If needed, ask once more inside the same frame.
  if(!stream && pending === null && player.requestVideoFrameCallback){
    const token = serial
    let presented
    const request = player.requestVideoFrameCallback((_, data) => {
      presented = Math.round(data.mediaTime * 30)
    })
    setTimeout(() => {
      player.cancelVideoFrameCallback(request)
      if(token !== serial || !player.paused || player.seeking || presented === frame) return
      if(Math.abs(position()-target) < .001) seek((frame + (inc > 0 ? .8 : .2))/30)
    }, 110)
  }
  seek(target)
}
function changeCamera(){
  if(aspect() !== camera) load(selected, running(), position())
}
angle.onchange = changeCamera
wide.addEventListener('change', changeCamera)
quality.onchange = () => load(selected, running(), position())
language.onchange = captions
document.addEventListener('fullscreenchange', captions)
for(const event of ['webkitbeginfullscreen','webkitendfullscreen','enterpictureinpicture','leavepictureinpicture'])
  player.addEventListener(event, captions)
speed.onchange = () => player.playbackRate = +speed.value
titles.onchange = () => openFilm(byId.get(titles.value))
button.onclick = () => {
  if(button.textContent === 'Retry') load(selected, true, position())
  else if(player.paused) play()
  else return player.pause()
  // A small landscape screen puts the play button below the picture.
  window.scrollTo(0, 0)
}
scrub.oninput = () => {
  const frame = +scrub.value
  player.pause()
  seek((frame + .5)/30)
}
$('#back').onclick = () => step(-1)
$('#forward').onclick = () => step(1)
$('#copy').onclick = async () => {
  player.pause()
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
  player.controls = !review.open
}
player.onclick = () => {
  if(!review.open || player.controls) return
  if(player.paused) play()
  else player.pause()
}
review.ontoggle = () => {
  controls()
  if(review.open) window.scrollTo(0, 0)
  else release()
}
player.onplay = () => {
  controls()
  button.textContent = 'Pause'
  if(loop && !ticking) tick()
}
document.addEventListener('visibilitychange', () => {
  if(!document.hidden && running() && player.readyState < 3) waitForPicture(serial, 1)
})
player.onplaying = () => { stopWait(); notice.textContent = '' }
player.onpause = () => {
  controls()
  if(player.paused && button.textContent !== 'Retry') { button.textContent = 'Play'; stopWait() }
}
player.ontimeupdate = player.onseeked = updateClock
player.onended = () => {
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
list('Featured moments', studies)
list('Scenes', scenes)
list('Curtain call', finale)
list('Side questions', questions)
$('#foot').textContent = films.length + ' films · ' + (films.length < 37
  ? 'Refresh this page for newly finished scenes.' : 'Both cameras available for every film.')
function route(){
  const [id, t, view] = location.hash.slice(1).split('/')
  angle.value = ['landscape','portrait'].includes(view) ? view : 'auto'
  load(byId.get(id) || scenes[0] || films[0], false, Number(t) || 0)
}
addEventListener('hashchange', route)
route()
