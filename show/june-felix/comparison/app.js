'use strict'
const $=id=>document.getElementById(id)
window.maps=Object.create(null)
const takes=window.takes
const byId=new Map(takes.map(x=>[x.id,x]))
const who=['June','Felix','Mr Okafor','Ada']
const a=$('a'),b=$('b'),videos=[a,b]
const bounded=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const int=(x,n=0)=>Number.isInteger(Number(x))?Number(x):n
const pad=x=>String(x).padStart(2,'0')
const clock=f=>Math.floor(f/1800)+':'+pad(Math.floor(f/30)%60)
const stamp=f=>clock(f)+' · '+pad(f%30)
const opt=(text,value)=>new Option(text,String(value))
const list=(root,selector)=>Array.from(root.querySelectorAll(selector))
const btn=(id,key)=>list($(id),'button').find(e=>e.dataset.value===key)
const toggle=(el,on)=>el.setAttribute('aria-pressed',String(on))
function chooseButton(id,key){
  for(const el of list($(id),'button'))toggle(el,el.dataset.value===key)
}
const moments=[
 ['00',146,'shot',1,'Overture · The reveal'],
 ['00',205,'R',1,'Felix grips the page'],
 ['01',307,'shot',1,'Reading the letter'],
 ['01',425,'face',-1,'“I’d be building…”'],
 ['01',546,'mouth',-1,'Felix · Stock options'],
 ['01',661,'mouth',1,'Felix · “By nine a.m.”'],
 ['01',2780,'L',1,'Reaching for the water'],
 ['01~why-quit',640,'mouth',0,'June · “Isn’t a plan”'],
 ['02',162,'R',1,'Scrolling with the thumb'],
 ['02',436,'shot',1,'Turning the phone over'],
 ['02',526,'face',-1,'June · In 2015'],
 ['02',653,'mouth',-1,'June · “People building”'],
 ['02',943,'mouth',-1,'Felix · Smarter than us'],
 ['02',1137,'mouth',0,'June · “Bet on us?”'],
 ['03',699,'face',1,'Biting the sandwich'],
 ['03~look-inside',329,'mouth',-1,'Felix · “Give them time”'],
 ['04',816,'mouth',-1,'June · “Something”'],
 ['04',850,'face',0,'June · “Past whatever’s in the way”'],
 ['04~real-case',435,'mouth',1,'Felix · “It wanted the prize”'],
 ['05',716,'face',1,'The spoon'],
 ['05',1688,'mouth',0,'June · “A thought experiment”'],
 ['05~retrain',417,'mouth',0,'June · “Stopped writing it down”'],
 ['06',447,'mouth',0,'June · “Prime?”'],
 ['06',1124,'face',0,'June · “Somebody might”'],
 ['06~learn-values',254,'mouth',0,'June · “What we want”'],
 ['07',613,'mouth',0,'June · “Have to be nice to us”'],
 ['07',1237,'R',1,'Felix rests his chin on his hand'],
 ['07~a-little-care',465,'mouth',1,'Felix · “Some smart people bet on that”'],
 ['08',560,'shot',1,'Felix points across the table'],
 ['08',1039,'mouth',0,'June · “We’ve got more men”'],
 ['08~air-gap',338,'mouth',1,'Felix · “Somebody careful”'],
 ['09',851,'shot',0,'June’s microphone'],
 ['09~speed-limits',553,'mouth',1,'Felix · “So, no magic”'],
 ['09b',67,'shot',0,'A knock at the door'],
 ['10',82,'shot',2,'The neighbour'],
 ['10',970,'shot',1,'Closing the door'],
 ['10',1343,'R',0,'Lights out'],
 ['10',1754,'mouth',0,'June · “Problem in math”'],
 ['10',1942,'mouth',0,'June · “Remember training?”'],
 ['11',1333,'shot',1,'Picking up the phone'],
 ['11~balance',227,'mouth',0,'June · “The whole problem”'],
 ['12',36,'shot',1,'Setting the phone down'],
 ['12',1402,'shot',1,'Felix draws his hand away'],
 ['13',124,'R',0,'Turning on the light'],
 ['13',1851,'shot',1,'The glass of water'],
 ['13~ai-checks-ai',395,'mouth',0,'June · “The first place”'],
 ['14',26,'shot',0,'June brings the kettle over'],
 ['14',42,'L',0,'June releases the kettle'],
 ['14',348,'face',1,'Felix · “It’s five in the morning”'],
 ['14~warning',315,'mouth',0,'June · “Barely paused”'],
 ['15',82,'shot',1,'Felix lifts the kettle'],
 ['15',137,'face',1,'Felix’s false start'],
 ['15',168,'mouth',1,'Felix · “Safe as a teakettle”'],
 ['15~the-cures',374,'mouth',0,'June · “Stop building minds”'],
 ['16',15,'shot',0,'June pours the tea'],
 ['16',154,'L',1,'Felix warms both hands on the mug'],
 ['16',1028,'face',0,'June · “I’m counting her”'],
 ['16',1192,'face',0,'June · “Maybe it’s more”'],
 ['16',1364,'face',1,'Felix · “You’re being alarmist”'],
 ['16~the-number',609,'mouth',0,'June · “Board a plane”'],
 ['17',40,'face',1,'Felix · “Even if I say no”'],
 ['17',1036,'R',1,'Picking up the letter'],
 ['17',1080,'shot',1,'Turning the letter'],
 ['17~china',545,'mouth',0,'June · “The hardest part”'],
 ['18',1443,'mouth',-1,'June · “Part of the book”'],
 ['18~enforce',543,'mouth',0,'June · “It should be hard to say”'],
 ['19',1069,'face',1,'Felix · “No”'],
 ['19',1087,'shot',1,'Setting down the letter'],
 ['19',1368,'mouth',0,'June · “If nobody raises a hand”'],
 ['19',1802,'shot',1,'“Yeah, bug. It’s morning.”'],
 ['20',70,'L',1,'Felix pulls the door open'],
 ['20',134,'face',0,'June waves goodbye'],
 ['20',166,'shot',1,'Holding the door for Ada'],
 ['20',185,'shot',1,'Felix waves to Ada'],
 ['20',573,'shot',2,'Coffee at the window'],
 ['20',693,'shot',3,'A last look up']
].filter(([key,f])=>f<byId.get(key)?.frames)
const pickName=x=>x.id.split('~')[0]+(x.side?' · Question':'')+'   '+x.title
for(const x of takes)$('scene').add(opt(pickName(x),x.id))
moments.forEach((m,i)=>$('moment').add(opt(m[4],i)))
$('count').textContent=takes.length+' films · '+takes.reduce((n,x)=>n+x.lines.length,0)+' lines'
// Span a whole gesture, including the approach and the release. Ranges
// are half-open at 30 fps, independent of dialogue and the camera cut.
const gestures={
 '00':[[118,284,'The title clears the page']],
 '01':[[0,114,'June carries the box'],[256,431,'Felix reads the offer'],[2748,2944,'Reaching for the glass']],
 '01~why-quit':[[626,662,'P at the start of “plan”']],
 '02':[[0,46,'A scroll'],[133,190,'Another scroll'],[395,459,'Setting the phone down'],[635,675,'Separating P and B']],
 '03':[[671,752,'The first bite']],
 '03~look-inside':[[317,360,'The lip and tongue in “give them”']],
 '04':[[786,836,'The M and TH in “something”']],
 '04~real-case':[[414,451,'Closing for the P in “prize”']],
 '05':[[0,45,'The spoon'],[677,779,'A spoonful'],[1654,1714,'The P and M in “experiment”']],
 '05~retrain':[[404,454,'From “stopped” into “writing”']],
 '06':[[408,465,'P to M in “prime”'],[1098,1160,'Turning to the window']],
 '06~learn-values':[[241,273,'Three W sounds in a row']],
 '07':[[593,650,'From “have” through “to be”'],[1216,1267,'Resting on the knuckles']],
 '07~a-little-care':[[432,503,'The five lip closures in “some smart people bet”']],
 '08':[[543,589,'Pointing across the table'],[1009,1055,'The two M sounds in “more men”']],
 '08~air-gap':[[329,366,'The middle of “somebody”']],
 '09':[[813,912,'A make-believe microphone']],
 '09~speed-limits':[[539,575,'From “no” to the M in “magic”']],
 '09b':[[0,177,'The knock']],
 '10':[[938,1016,'The latch'],[1308,1374,'Lights out'],[1732,1785,'Three quick contacts in “problem”'],[1927,1966,'The stressed E in “remember”']],
 '11':[[1292,1372,'Picking up the phone']],
 '11~balance':[[208,245,'Three contacts in “problem”']],
 '12':[[0,65,'Phone down'],[1384,1436,'Lifting his chin']],
 '13':[[90,156,'Lighting the room'],[1807,2036,'The glass of water']],
 '13~ai-checks-ai':[[380,413,'From F to P in “first place”']],
 '14':[[0,69,'Putting the kettle on'],[309,384,'A tired laugh and the F in “five”']],
 '14~warning':[[283,342,'The B and P in “barely paused”']],
 '15':[[51,119,'Taking the kettle off'],[119,158,'The breath before “safe”'],[158,201,'The F in “safe”']],
 '15~the-cures':[[354,404,'One closure across “stop building”']],
 '16':[[0,126,'The pour'],[148,211,'Felix lets go with his left hand'],[982,1064,'June pauses before “I’m counting her”'],[1150,1249,'The two M sounds in “Maybe it’s more”'],[1336,1389,'The first eye rub']],
 '16~the-number':[[589,624,'From B to P in “board a plane”']],
 '17':[[11,96,'The second eye rub'],[1002,1166,'Picking up and turning the letter']],
 '17~china':[[518,569,'The P in “part”']],
 '18':[[1398,1468,'The V and TH in “of the”']],
 '18~enforce':[[529,579,'Releasing the B in “be”']],
 '19':[[1033,1141,'Felix’s answer'],[1350,1409,'The first vowel of “nobody”']],
 '20':[[36,102,'Opening the door'],[102,148,'June waves'],[148,247,'Holding the door'],[498,616,'Coffee at the window'],[646,740,'Looking up']]
}
let action=null,active=null
let scene,frame=0,focus='face',aspect='w',subject=-1,quality='hd'
let loop=-1,word=-1,line=-1,mark=-1,running=false,ready=false,turn=0,epoch=0,desired=0
const time=f=>(f+.2)/30
const sample=v=>bounded(Math.floor(v*30+1e-4),0,scene.frames-1)
const role=f=>subject>=0?subject:(scene.lines[loop>=0?loop:dragLine>=0?dragLine:lineAt(f)]?.role??1)
function lineAt(f){
  // Start the visual lead before the attack, but let the first speaker finish.
  let i=scene.lines.findLastIndex(l=>l.start<=f)
  if(i<0)return scene.lines.length?0:-1
  if(f>=scene.lines[i].stop && f>=scene.lines[i+1]?.start-6)i++
  return i
}
const text=l=>l.words.map(w=>w[2]).join(' ')
function dialogue(){
  const jump=$('jump')
  jump.replaceChildren()
  scene.lines.forEach((l,i)=>jump.add(opt(clock(l.start)+'   '+who[l.role]+'   '+text(l),i)))
  if(!scene.lines.length)jump.add(opt(scene.id==='00'?'Overture':'No dialogue',-1))
  jump.disabled=!scene.lines.length
  active=null
  $('repeat').disabled=!scene.lines.length&&!gestures[scene.id]
  $('repeat').textContent=scene.lines.length?'Loop line':'Loop action'
  actionButtons()
  line=-2
}
function updateLine(next){
  if(next===line)return
  line=next
  mark=-1
  $('jump').value=String(line)
  const l=scene.lines[line]
  $('words').replaceChildren()
  $('hint').hidden=!l
  $('word').disabled=!l
  timingLine(line)
  if(!l){
    $('who').textContent=scene.title
    const p=document.createElement('span')
    p.textContent=scene.id==='00'?'Felix lowers the letter.':scene.id==='20'?'Ada heads out. The city wakes up.':'Someone knocks.'
    $('words').append(p)
    return
  }
  $('who').textContent=who[l.role]+'   ·   '+(line+1)+' / '+scene.lines.length
  for(const [i,[start,end,label]] of l.words.entries()){
    const control=document.createElement('button')
    control.textContent=label
    control.title=stamp(start)+' – '+stamp(end)
    control.onclick=()=>{
      if(word>=0)repeatWord(i)
      else{seek(start);save()}
    }
    control.classList.toggle('repeating',word===i)
    $('words').append(control)
  }
}
function drawTime(f){
  frame=bounded(f,0,scene.frames-1)
  $('now').textContent=stamp(frame)
  $('seek').value=String(frame)
  updateLine(loop>=0?loop:dragLine>=0?dragLine:lineAt(frame))
  timingFrame(frame)
  describeAction()
  const words=$('words').children
  const current=scene.lines[line]?.words.findLastIndex(([lo,hi])=>lo<=frame&&frame<hi)??-1
  if(current!==mark){
    words[mark]?.classList.remove('speaking')
    words[current]?.classList.add('speaking')
    mark=current
  }
}
const layouts=[{},{}]
function dimensions(){
  if(!scene)return
  const wide=aspect==='w'
  document.body.classList.toggle('wide',wide)
  document.body.classList.toggle('tall',!wide)
  document.body.classList.toggle('shot',focus==='shot')
  for(let i=0;i<2;i++){
    const v=videos[i], rect=v.parentElement.getBoundingClientRect()
    const width=wide?1920:1080,height=wide?1080:1920
    layouts[i]={width,height,w:rect.width,h:rect.height}
    v.style.width=width+'px'
    v.style.height=height+'px'
  }
  pose(0,frame)
  pose(1,frame)
}
// The camera centres and projected scale come from the actor in that
// version of the film. A reverse angle or insert may hide the selected detail.
function pose(i,f){
  const {width,height,w,h}=layouts[i]
  const points=maps[scene.id]?.[aspect]?.[i]?.[role(f)]
  const data=points?.[1]?.[f-points[0]]
  const full=Math.min(w/width,h/height)
  let zoom=full,x=width*.5,y=height*.5,s=0
  if(data&&focus!=='shot'){
    if(focus==='L'||focus==='R'){
      const k=focus==='L'?5:8
      const [u,v,depth]=data.slice(k,k+3)
      const span=depth*2.18
      if(depth>0&&u>-.16*span&&v>-.18*span&&u<width+.16*span&&v<height+.18*span){
        x=u;y=v;s=span*.82
      }
    }else if(data[2]){
      x=data[0];y=data[1]
      if(focus==='face'){
        x+=.69*(data[3]-x)
        y+=.91*(data[4]-y)
        s=data[2]*3.32
      }else{
        y-=data[2]*.02
        s=data[2]*1.074
      }
    }
  }
  let caption=''
  const minSize=Math.max(h/height,w/width)
  if(s>0){
    zoom=Math.min(Math.max(minSize,quality==='4k'?6:4),Math.max(minSize,Math.min(h,w/.94)/s))
    caption=who[role(f)]
  }else if(focus!=='shot')caption='Full shot'
  const start=(n,size,target)=>size*zoom<=n+.001?(n-size*zoom)*.5:bounded(n*.5-target*zoom,n-size*zoom,0)
  const dx=start(w,width,x),dy=start(h,height,y)
  const tag=$(i?'bTag':'aTag')
  if(tag.textContent!==caption)tag.textContent=caption
  videos[i].style.transform='translate3d('+dx.toFixed(3)+'px,'+dy.toFixed(3)+'px,0) scale('+zoom.toFixed(6)+')'
}

// Both tracings are from the native performance, before the camera or
// motion blur. The upper waveform uses the isolated actor, even in a crowd.
let showStrips=false,currentStrip=null,dragLine=-1
const strip=$('evidence'), control=$('tapTiming')
function toggleTiming(){
  if(!scene.lines.length)return
  showStrips=!showStrips
  timingLine(line)
  timingFrame(frame)
  save()
}
function timingLine(n){
  let row=window.timingStrips?.[scene.id]?.[n]
  if(row&&n===loop&&word>=0){
    const start=Math.max(row.start,low(n)), end=Math.min(row.start+row.count,high(n))
    const a=start-row.start,b=end-row.start
    if(end>start)row={start,count:end-start,speaker:row.speaker,
      old:row.old.slice(a,b),new:row.new.slice(a,b),audio:row.audio.slice(4*a,4*b),
      marked:row.marked.filter(([x,y])=>x<end&&y>=start)
        .map(([x,y])=>[Math.max(start,x),Math.min(end-1,y)])}
  }
  const show=Boolean(showStrips&&row)
  control.disabled=!row
  toggle(control,show)
  strip.hidden=!show
  if(document.body.classList.contains('detail')!==show){
    document.body.classList.toggle('detail',show)
    requestAnimationFrame(dimensions)
  }
  currentStrip=show?row:null
  if(!show)return
  const {start,count,old:before,new:after,audio,marked}=row
  const end=start+count-1
  const x=i=>(1000*(i+.5)/count).toFixed(3)
  const max=Math.max(1000,Math.ceil(Math.max(...before,...after)/500)*500)
  const y=c=>(98-59*c/max).toFixed(3)
  const path=arr=>arr.map((c,i)=>c<0?'':((!i||arr[i-1]<0)?'M':'L')+x(i)+' '+y(c)).join('')
  const trace=(arr,col,size)=>'<path d="'+path(arr)+'" fill="none" stroke="'+col+'" stroke-width="'+size+'" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'
  const linePath=(d,col,w)=>'<path d="'+d+'" stroke="'+col+'" fill="none" vector-effect="non-scaling-stroke" stroke-width="'+w+'"/>'
  let art=''
  for(let m=0;m<max;m+=500)art+=linePath('M0 '+y(m)+'H1000',m===0?'#655c56':'#333238',.8)
  let ticks=''
  for(let i=0;i<count;i++)if((start+i)%15===0)ticks+='M'+x(i)+' 36V101'
  art+=linePath(ticks,'#353239',.9)
  const px=i=>((i+.5)*1000/audio.length).toFixed(3)
  const amp=(v,i,sign)=>(sign>0&&i===0?'M':'L')+px(i)+' '+(18+sign*.145*v).toFixed(3)
  art+='<path d="'+audio.map((v,i)=>amp(v,i,1)).join('')+audio.slice().reverse().map((v,i)=>amp(v,audio.length-1-i,-1)).join('')+'Z" fill="#878384"/>'
  art+=linePath('M0 18H1000','#898384',.75)
  for(const [a,b] of marked){
    const left=1000*(a-start)/count,width=1000*(b-a+1)/count
    art+='<rect x="'+left+'" y="39" width="'+width+'" height="62" fill="#98ccaf" opacity=".11"/>'
    art+=linePath('M'+left+' 105h'+width,'#96c7b2',3)
  }
  $('traces').innerHTML=art+trace(before,'#9bb1cb',1.45)+trace(after,'#ffc38c',2.1)
  $('stripname').textContent=who[row.speaker]+'   ·   0–'+max/100+' mm'
  $('begin').textContent=stamp(start)
  $('end').textContent=stamp(end)
  $('scrub').min=start
  $('scrub').max=end
  $('closures').textContent=marked.length===1?'1 closure':marked.length+' closures'
  $('contactBack').hidden=$('contactNext').hidden=!marked.length
}
function timingFrame(f){
  const row=currentStrip
  if(!row)return
  const i=f-row.start,live=i>=0&&i<row.count
  const mm=v=>live&&v>=0?(v/100).toFixed(1)+' mm':'—'
  $('scrub').value=f
  $('scrub').setAttribute('aria-valuetext',stamp(f)+' · revised '+mm(row.new[i]))
  $('needle').hidden=!live
  if(live)$('needle').style.left=100*(i+.5)/row.count+'%'
  $('valA').textContent=mm(row.old[i])
  $('valB').textContent=mm(row.new[i])
}
function toContact(dir){
  const marks=currentStrip?.marked.map(([a,b])=>Math.floor((a+b)/2))??[]
  if(!marks.length)return
  if(dir<0)marks.reverse()
  const f=marks.find(i=>(i-frame)*dir>0)??marks[0]
  seek(f)
  save()
}
control.onclick=toggleTiming
$('contactNext').onclick=()=>toContact(1)
$('contactBack').onclick=()=>toContact(-1)
const scrub=$('scrub')
scrub.onpointerdown=()=>{dragLine=line}
scrub.oninput=()=>{
  const f=int(scrub.value)
  if(dragLine<0)dragLine=line
  seek(f)
}
scrub.onchange=()=>{dragLine=-1;save()}
scrub.onpointercancel=scrub.onblur=scrub.onpointerup=()=>{dragLine=-1}

function ourAddress(){
  const parts=[scene.id,frame,focus,subject,aspect,quality]
  if(showStrips)parts.push('timing')
  if(action)parts.push('gesture-'+action[0])
  if(loop>=0)parts.push('line-'+loop+(word>=0?'-'+word:''))
  return '#'+parts.join('/')
}
function save(){
  const url=ourAddress()
  if(location.hash!==url)history.replaceState(null,'',url)
}
function describeAction(){
  const beats=gestures[scene.id]??[]
  const cue=action??beats.find(([lo,hi])=>lo<=frame&&frame<hi)
  const nearest=cue??(!scene.lines.length?beats.find(([s])=>s>frame)??beats.at(-1):null)
  if(nearest!==active){active=nearest;actionButtons()}
}
function actionButtons(){
  const speech=!!scene?.lines.length
  const button=$('action'),repeat=$('repeat')
  button.disabled=!speech||!active
  toggle(button,speech&&!!action)
  toggle(repeat,(loop>=0&&word<0)||(!speech&&!!action))
  toggle($('word'),word>=0)
  $('hint').textContent=word>=0?'Choose another word to repeat it.':'Select a word to see it begin.'
  button.title=active?(action?'Stop repeating · ':'Repeat · ')+active[2]+' ('+stamp(active[0])+' – '+stamp(active[1]-1)+')':'Repeat this gesture'
  repeat.title=!speech?button.title:loop>=0&&word<0?'Repeating line '+(loop+1):'Repeat the selected line'
}
function setLoop(k,beat=null,index=-1){
  const redraw=word>=0||index>=0
  loop=k
  action=beat
  word=index
  if(redraw&&line>=0){
    timingLine(line)
    timingFrame(frame)
  }
  actionButtons()
  Array.from($('words').children).forEach((el,i)=>el.classList.toggle('repeating',i===word))
}
function repeatWord(index){
  if(!ready||line<0)return
  const words=scene.lines[line].words
  if(index===undefined&&word>=0){
    setLoop(-1)
    drawTime(frame)
    save()
    return
  }
  if(index===undefined){
    // In a brief silence, prefer the closest sound, including its lead-in.
    const distance=([a,b])=>Math.max(a-frame,0,frame-b+1)
    index=words.reduce((best,v,i)=>distance(v)<distance(words[best])?i:best,0)
  }
  if(!words[index])return
  setLoop(line,null,index)
  seek(low(line),true)
}
function repeatAction(){
  if(!ready||!active)return
  if(action){setLoop(-1);drawTime(frame);save()}
  else{
    setLoop(-1,active)
    seek(action[0],true)
  }
}
// Keep coarticulation on either side of a word. Lock to this speaker if
// another actor starts talking during the lead or the release.
const low=k=>Math.max(0,word<0?scene.lines[k].start-4:scene.lines[k].words[word][0]-5)
const high=k=>Math.min(scene.frames,word<0?scene.lines[k].stop+4:scene.lines[k].words[word][1]+6)
function stop(){
  epoch++
  running=false
  a.pause()
  b.pause()
  $('start').textContent='Play'
}
function seek(f,play=false){
  if(!scene)return
  stop()
  f=desired=bounded(int(f),0,scene.frames-1)
  if(action&&(f<action[0]||f>=action[1]))setLoop(-1)
  if(loop>=0&&(f<low(loop)||f>=high(loop)))setLoop(-1)
  drawTime(f)
  if(!ready)return
  for(const v of videos)v.currentTime=time(f)
  pose(0,f)
  pose(1,f)
  if(play)start()
}
function pause(){
  seek(frame)
  save()
}
function repeatLine(){
  if(!scene.lines.length)return repeatAction()
  if(!ready)return
  if(loop>=0&&word<0){setLoop(-1);drawTime(frame);save()}
  else{
    setLoop(line)
    seek(low(loop),true)
  }
}
function advance(n){
  if(!scene.lines.length)return
  chooseLine(bounded(line+n,0,scene.lines.length-1))
}
function chooseLine(k){
  if(action||word>=0)setLoop(-1)
  if(loop>=0)setLoop(k)
  if(focus==='mouth'||focus==='face'){
    subject=-1
    $('subject').value='-1'
  }
  seek(scene.lines[k].start,running)
  save()
}
function rates(){
  for(const v of videos)v.playbackRate=Number($('rate').value)
}
function start(){
  if(!ready||running)return
  if(frame>=scene.frames-1)seek(action?.[0]??(loop>=0?low(loop):0))
  const current=++epoch
  running=true
  $('start').textContent='Pause'
  rates()
  a.muted=true
  function error(e){
    if(current!==epoch)return
    pause()
    $('alert').textContent='Playback paused. Choose HD or press Play to try again. '+e.name
  }
  Promise.all(videos.map(v=>v.play())).catch(error)
  // The right-hand print owns the one audible soundtrack. Keep the
  // muted print on that clock. Scrubbing and pausing always seek both
  // players onto the very same source frame.
  let last=0
  const tick=now=>{
    if(current!==epoch||!running)return
    const f=sample(b.currentTime)
    if(action&&(f>=action[1]||b.ended)){seek(action[0],true);return}
    if(loop>=0&&(f>=high(loop)||b.ended)){seek(low(loop),true);return}
    if(b.ended){seek(scene.frames-1);save();return}
    if(!a.seeking&&!b.seeking&&now-last>85){
      const drift=b.currentTime-a.currentTime
      const speed=Number($('rate').value)
      if(Math.abs(drift)>.092){
        a.currentTime=b.currentTime
        a.playbackRate=speed
        if(a.paused&&!a.ended)a.play().catch(error)
        last=now+240
      }else{
        const adjusted=Math.abs(drift)<.009?speed:bounded(speed+drift*1.7,.125,1.22)
        if(Math.abs(a.playbackRate-adjusted)>.006)a.playbackRate=adjusted
        last=now
      }
    }
    if(!b.requestVideoFrameCallback){
      drawTime(f);pose(1,f);pose(0,sample(a.currentTime))
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
function playback(){
  if(running)pause()
  else start()
}
function observe(v,i){
  if(!v.requestVideoFrameCallback)return
  const seen=(_,info)=>{
    if(ready&&running&&!v.seeking){
      const n=sample(info.mediaTime)
      // A decoded frame from the previous pass can be delivered after
      // the loop has sought back. Don't let it change the paused frame.
      const inRange=action?n>=action[0]&&n<action[1]:loop<0||(n>=low(loop)&&n<high(loop))
      if(inRange){
        pose(i,n)
        if(i===1)drawTime(n)
      }
    }
    v.requestVideoFrameCallback(seen)
  }
  v.requestVideoFrameCallback(seen)
}
function install(file){
  if(maps[file])return Promise.resolve()
  return new Promise((yes,no)=>{
    const el=document.createElement('script')
    el.src='data/'+file+'.js'
    el.onload=()=>maps[file]?yes():no(new Error('Missing frame positions'))
    el.onerror=()=>no(new Error('Missing shot data'))
    document.head.append(el)
  })
}
function media(v,i){
  return new Promise((yes,no)=>{
    const path=(i?'new/':'old/')+quality+'/'+(aspect==='w'?'landscape':'portrait')+'/book-'+scene.id+'.mp4'
    if(v.getAttribute('src')===path&&v.readyState>=1){yes();return}
    v.onloadedmetadata=()=>yes()
    v.onerror=()=>no(new Error('Could not load '+path))
    v.src=path
    v.load()
  })
}
async function openScene(id,f,play=false,bookmark=null){
  const ticket=++turn
  const target=byId.get(id)??takes[0]
  stop()
  dragLine=-1
  if(target!==scene||bookmark)setLoop(-1)
  scene=target
  document.body.classList.add('loading')
  $('alert').textContent=''
  $('start').disabled=true
  $('scene').value=scene.id
  $('subject').value=String(subject)
  $('seek').max=scene.frames-1
  $('duration').textContent=stamp(scene.frames-1)
  chooseButton('focus',focus)
  chooseButton('aspect',aspect)
  chooseButton('quality',quality)
  dialogue()
  if(bookmark)restoreLoop(bookmark)
  ready=false
  seek(f)
  dimensions()
  try{
    await Promise.all([install(scene.id),...videos.map(media)])
    if(ticket!==turn)return
    for(const v of videos){
      if(Math.abs(v.duration-scene.frames/30)>.06)throw Error('The two edits have different lengths')
    }
    ready=true
    seek(desired)
    await Promise.all(videos.map(v=>new Promise(done=>{
      const wait=()=>ticket!==turn||(!v.seeking&&v.readyState>=2)||v.error?done():requestAnimationFrame(wait)
      wait()
    })))
    if(ticket!==turn)return
    if(videos.some(v=>v.error))throw Error('Media decoding failed. Try HD or open this film in another browser.')
    $('start').disabled=false
    document.body.classList.remove('loading')
    dimensions()
    save()
    if(play)start()
  }catch(e){
    if(ticket!==turn)return
    ready=false
    document.body.classList.remove('loading')
    $('alert').textContent=e.message
  }
}
function setDetail(next){
  focus=next
  chooseButton('focus',focus)
  dimensions()
  save()
}
function camera(value){
  if(value===aspect)return
  aspect=value
  openScene(scene.id,frame,running)
}
function restoreLoop(flags){
  for(const flag of flags){
    const gesture=/^gesture-(\d+)$/.exec(flag)
    if(gesture){
      const beat=gestures[scene.id]?.find(x=>x[0]===Number(gesture[1]))
      if(beat)return setLoop(-1,beat)
    }
    const line=/^line-(\d+)(?:-(\d+))?$/.exec(flag)
    if(!line)continue
    const k=Number(line[1]),w=int(line[2],-1)
    if(scene.lines[k]&&(w<0||scene.lines[k].words[w]))return setLoop(k,null,w)
  }
}
function readLink(){
  const [id,f,part,r,v,size,...flags]=location.hash.slice(1).split('/')
  const ok=byId.has(id)
  showStrips=flags.includes('timing')
  focus=ok&&btn('focus',part)?part:'face'
  subject=ok?bounded(int(r,-1),-1,3):-1
  aspect=v==='p'?'p':'w'
  quality=size==='4k'?'4k':'hd'
  const first=byId.get('01')??takes[0]
  if(!first.lines.length&&!ok)focus='shot'
  openScene(ok?id:first.id,ok?int(f):first.id==='01'?491:0,false,ok?flags:[])
}
$('scene').onchange=e=>openScene(e.target.value,0)
$('moment').onchange=e=>{
  if(!e.target.value)return
  const [id,f,part,r]=moments[+e.target.value]
  subject=(part==='mouth'&&byId.get(id).lines.length)?-1:r
  focus=part
  setLoop(-1)
  // This menu resets after each choice. Return keyboard control to the
  // player once it is ready, unless focus has already moved elsewhere.
  const menu=e.target
  menu.value=''
  openScene(id,f).then(()=>{
    if(document.activeElement===menu&&ready&&scene.id===id&&frame===f)
      $('start').focus({preventScroll:true})
  })
}
$('subject').onchange=e=>{subject=Number(e.target.value);dimensions();save()}
$('jump').onchange=e=>chooseLine(Number(e.target.value))
$('rate').onchange=rates
$('start').onclick=playback
$('silence').onclick=()=>{
  b.muted=!b.muted;toggle($('silence'),b.muted)
  $('silence').textContent=b.muted?'Unmute':'Mute'
  $('silence').setAttribute('aria-label',b.muted?'Unmute the dialogue':'Mute the dialogue')
}
$('previous').onclick=()=>seek(frame-1)
$('next').onclick=()=>seek(frame+1)
$('repeat').onclick=repeatLine
$('word').onclick=()=>repeatWord()
$('action').onclick=repeatAction
$('bookmark').onclick=()=>{pause();$('bookmark').textContent='Frame marked';setTimeout(()=>$('bookmark').textContent='Mark this frame',1300)}
$('seek').oninput=e=>seek(Number(e.target.value))
$('seek').onchange=save
for(const el of list($('focus'),'button'))el.onclick=()=>setDetail(el.dataset.value)
for(const el of list($('aspect'),'button'))el.onclick=()=>camera(el.dataset.value)
for(const el of list($('quality'),'button'))el.onclick=()=>{
  if(quality===el.dataset.value)return
  quality=el.dataset.value
  openScene(scene.id,frame,running)
}
window.addEventListener('resize',dimensions)
window.addEventListener('hashchange',readLink)
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||!ready)return
  if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return
  const key=e.key.toLowerCase()
  if(e.key===' '&&e.target.matches('button:focus-visible'))return
  if(e.key===' ')playback()
  else if(key==='arrowleft'||key===',')seek(frame-(e.shiftKey?10:1))
  else if(key==='arrowright'||key==='.')seek(frame+(e.shiftKey?10:1))
  else if(key==='arrowup')advance(-1)
  else if(key==='arrowdown')advance(1)
  else if(key==='g')repeatAction()
  else if(key==='l')repeatLine()
  else if(key==='w')repeatWord()
  else if(key==='t')toggleTiming()
  else if(key==='p')camera(aspect==='w'?'p':'w')
  else if(key==='b')pause()
  else return
  e.preventDefault()
})
videos.forEach((v,i)=>{observe(v,i);v.parentElement.onclick=playback})
readLink()
