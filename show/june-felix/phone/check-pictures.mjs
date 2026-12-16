// Compare the picture users actually see to the encoded frames, independent of the clock.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

const width = 180, height = 320, size = width*height
function normalize(pixels){
  let sum = 0, squares = 0
  for(const x of pixels){ sum += x; squares += x*x }
  const mean = sum/size
  const scale = Math.sqrt(squares/size - mean*mean)
  assert(scale > 1,'Choose a frame with visible detail')
  return Float32Array.from(pixels, x => (x-mean)/scale)
}

function references(playlist, centre){
  // Count from the start of the encoded film, including every keyframe.
  // An input time seek would inherit exactly the offset we want to test.
  const filter = `select='between(n,${centre-4},${centre+4})',scale=${width}:${height}:in_color_matrix=bt709:flags=area,format=gray`
  const pixels = execFileSync('ffmpeg', ['-nostdin','-v','error','-xerror','-threads','2',
    '-protocol_whitelist','file,crypto,data','-i',playlist,'-map','0:v:0','-frames:v','9','-an',
    '-filter_threads','1','-vf',filter,'-fps_mode','passthrough','-threads','1','-f','rawvideo','-'],
    {maxBuffer:10*size,timeout:120_000})
  assert.equal(pixels.length,9*size)
  return Array.from({length:9},(_,i) => normalize(pixels.subarray(i*size,(i+1)*size)))
}

async function nearest(video, pictures){
  const bytes = await video.evaluate((v,[w,h]) => {
    const tile = document.createElement('canvas')
    tile.width=w
    tile.height=h
    const ctx = tile.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(v,0,0,w,h)
    const data = ctx.getImageData(0,0,w,h).data
    let gray = ''
    for(let j=0;j<data.length;j+=4)
      gray += String.fromCharCode((54*data[j]+183*data[j+1]+19*data[j+2]+128)>>8)
    return btoa(gray)
  },[width,height])
  const sample = normalize(Buffer.from(bytes,'base64'))
  const scores = pictures.map(image => {
    let dot = 0
    for(let i=0;i<size;i++) dot += image[i]*sample[i]
    return dot/size
  })
  const best = Math.max(...scores)
  return best > .97 ? scores.indexOf(best) - 4 : null
}

export async function checkPictures(page, site, folder){
  const html = readFileSync(join(folder,'index.html'),'utf8')
  const {films,studies} = JSON.parse(html.split('id="catalogue">')[1].split('</script>')[0])
  const video = page.locator('video')
  await page.setViewportSize({width:393,height:852})
  // Include the boundary at 12 seconds. Backing up a single picture there
  // requires the last picture of the previous streaming segment.
  // A one-frame offset is most visible during the phone pickup,
  // the release of the mug and the turn of the offer.
  const samples = [
    ['01',360],['00',182],['offer',173],['dialogue',374],['07',591],['07',655],['09',878],
    ['11',1333],['16',179],['17',1101]
  ]
  for(const [id,n] of samples){
    const clip = [...films,...studies].find(f => f.id === id)
    if(!clip) continue
    const source = clip.playlists ? clip.playlists.portrait : clip.base+'/portrait/v1080'
    const reference = references(join(folder,source,'index.m3u8'),n)
    const url = new URL(site)
    url.hash = id+'/'+((n+.5)/30).toFixed(5)
    await page.goto(url.href,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(id => document.querySelector('#titles').value === id,id)
    if(!clip.playlists) await page.locator('#quality').selectOption('1080')
    await page.waitForFunction(([time,w]) => {
      const v=document.querySelector('video')
      return v.paused && !v.seeking && v.readyState>=2 && v.videoWidth===w && Math.abs(v.currentTime-time)<.2
    },[n/30,clip.comparison?936:1080])
    if(!await page.locator('#forward').isVisible()) await page.locator('summary').tap()
    let position = 0
    for(const target of [0,1,2,1,0,-1]){
      if(position!==target) await page.locator(target>position?'#forward':'#back').tap()
      await page.waitForFunction(() => {
        const v=document.querySelector('video')
        return v.paused && !v.seeking && v.readyState>=2
      })
      // A seek can finish before the compositor displays the new picture.
      let visible
      for(const delay of [160,320,640,1280]){
        await page.waitForTimeout(delay)
        visible = await nearest(video,reference)
        if(visible===target) break
      }
      assert.equal(visible,target,`Wrong picture in ${id} at frame ${n+target}`)
      position=target
    }
    console.log(id,'matched the picture at',n,'and both frame directions')
  }
}
