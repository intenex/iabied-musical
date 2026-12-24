/**
 * Bake the book performance to a seekable stream of poses in millimetres.
 * No browser, network, voice generation, music-video import or time stepping.
 * npx tsx show/june-felix/motion.mts [01 09b 14~warning ...]
 */
import { readFileSync, readdirSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { Vector3 as V, Matrix4, Quaternion, Box3 } from 'three';
import { parseScript } from '../../src/show/script.ts';
import type { SceneTiming } from '../../src/show/types.ts';
import { Blocking } from '../../src/show/stage/blocking.ts';
import type { SceneInfo, StageFrame } from '../../src/show/stage/look.ts';
import { rehearse } from '../../src/show/stage/rehearsal.ts';
import { SCENE_FILMS } from '../../src/show/scene-films.ts';
import { ToyCharacter } from '../../src/cinema/look/toy/character.ts';
import { DIMS, BONES, type CharId } from '../../src/cinema/look/toy/rig.ts';
import { handCapsules } from '../../src/cinema/look/toy/hands.ts';
import { Performer, chairOffsetAt, type PerformCtx } from '../../src/cinema/look/toy/perform.ts';
import { spokenScene } from './retakes.mts';
import { sibilants } from './sibilants.mts';
import { approachTeeth } from './frication.mts';
import { roundedOnsets } from './rounded.mts';
import { syllables, voiceMotion } from './diction.mts';
import { lipKeysOf, lipsyncAt } from '../../src/cinema/look/toy/lipsync.ts';
import { openness } from '../../src/cinema/look/toy/set-openings.ts';
import { PROP_REST, LOOK_AT, SEATS, dropSpot, type PropName } from '../../src/cinema/look/toy/set-layout.ts';
import { restMatrix } from '../../src/cinema/look/toy/set-props.ts';

const poseRoot = process.env.JF_POSES ?? 'out/june-felix/poses'; // JF_POSES: try new blocking beside the current poses (performance.hpp reads it too)
const rate = 30;
const roles = ['JUNE', 'FELIX', 'OKAFOR', 'ADA'];
const items: PropName[] = ['letter','box','glass','phone','sandwich','carton','spoon','kettle','mug','mug2','laptop','plate'];
const kinds = ['establish','wide','two','single','close','ots','insert'];
const num = (a: string | undefined) => roles.indexOf(a ?? '');
const timing = (id: string): SceneTiming => JSON.parse(readFileSync('public/show/timing/' + id + '.json', 'utf8'));
const clamp = (v: number, limit=1) => Math.max(0,Math.min(limit,v));
const ease = (t: number) => clamp(t)**2*(3-2*clamp(t));

function sceneFor(id: string) {
  const [base,side] = id.split('~');
  const name = readdirSync('show/book').find(n => n.startsWith(base.slice(5)+'-'));
  if (!name) throw Error('Missing script for ' + id);
  const sc = rehearse(id,parseScript(readFileSync('show/book/'+name,'utf8'),name),timing(id),side?timing(base):undefined);
  if (sc.timing.scratch) throw Error('Scratch track: ' + id);
  return spokenScene(sc);
}

// Local grip frame of each moving object. The dimensions are the ones the IK
// solver was authored against in set-props.ts, including the tilted phone.
function frame(y: V,z: V,position: V) {
  y.normalize(); z.addScaledVector(y,-z.dot(y)).normalize();
  return new Matrix4().makeBasis(new V().crossVectors(y,z),y,z).setPosition(position);
}
const grips: Record<string,Matrix4> = {
  letter:frame(new V(0,0,-1),new V(0,1,0),new V(.075,.035,0)),
  box:frame(new V(1,0,0),new V(0,-.35,-1),new V(.206,.121,0)),
  box2:frame(new V(-1,0,0),new V(0,-.35,-1),new V(-.206,.121,0)),
  glass:frame(new V(1,0,0),new V(0,0,-1),new V(0,.115*.48,0)),
  phone:frame(new V(0,-1,.25),new V(0,0,-1),new V(0,.0045,.01)),
  sandwich:frame(new V(0,1,0),new V(1,0,0),new V(0,.025,0)),
  carton:frame(new V(1,0,0),new V(0,0,-1),new V(0,.0495,0)),
  spoon:frame(new V(0,1,0),new V(0,0,1),new V(0,.025,-.035)),
  kettle:frame(new V(0,1,0),new V(0,0,-1),new V(0,.26,0)),
  mug:frame(new V(-1,0,0),new V(0,0,1),new V(0,.05,0)),
  laptop:frame(new V(0,1,0),new V(1,0,0),new V(0,.006,.1))
};
grips.mug2 = grips.mug;
const sizes: Record<string,number[]> = {
  letter:[210,297,4],box:[360,315,280],glass:[77,115,77],phone:[74,9,155],
  sandwich:[127,45,119],carton:[104,110,104],spoon:[36,34,165],kettle:[245,265,200],
  mug:[95,101,82],mug2:[95,101,82],laptop:[320,202,230],plate:[192,12,192],
};
function bounds(name: string) {
  if (!sizes[name]) return null;
  const [x,y,z]=sizes[name].map(k=>k*.0005);
  return new Box3(new V(-x,0,-z),new V(x,2*y,z));
}

function dropMarks(sc:SceneInfo) {
  return sc.timing.events.flatMap((e,i) => {
    if (e.kind!=='do')return [];
    const [actor,verb,name]=e.text.split(/\s+/);
    if (verb!=='drop' && verb!=='hold')return [];
    const block = new Blocking({events:sc.timing.events.slice(0,i+1)},sc.cast);
    const mark=block.at(e.t+.01).actors[actor]?.to ?? 'table';
    return [{t:e.t,name,mark:verb==='drop'?mark:undefined}];
  });
}

function propsOf(f:StageFrame,drops:ReturnType<typeof dropMarks>) {
  const result = new Map<string,Matrix4>();
  const h=f.scene.clock0, st=f.state.props;
  for(const name of items){
    if(h<.25&&(name==='plate'||name==='sandwich'))continue;
    if(h<.9&&(name==='carton'||name==='spoon'))continue;
    if(h<0&&(name==='mug2'||(name==='laptop'&&st.laptop?.value==='closed')))continue;
    let mark=drops.findLast(d=>d.t<=f.t&&d.name===name)?.mark;
    if(!mark&&name==='kettle'&&h>=5.49&&h<5.8)mark='table';
    const spot=mark?dropSpot(name,mark):PROP_REST[name];
    let m=restMatrix(name,spot.pos,spot.yaw,
      (name==='letter'&&st.letter?.value==='facedown') || (name==='phone'&&st.phone?.value!=='up'));
    if((name==='plate'||name==='sandwich')&&h<.55&&!mark)
      m=restMatrix(name,[.75,name==='plate'?.9:.912,-1.93],0);
    result.set(name,m);
  }
  return result;
}
function stage(sc:SceneInfo,t:number):StageFrame{
  const cues:StageFrame['cues']={};
  for(const name of sc.cast)cues[name]=sc.director.actor(name,t);
  return {t,frameT:t,state:sc.blocking.at(t),cues,shot:sc.director.shot(t),clock:sc.clock0+t/3600,scene:sc,sinceSwitch:t};
}

function sample(sc:SceneInfo,i:number,chars:Map<string,ToyCharacter>,cast:Performer,drops:ReturnType<typeof dropMarks>){
  const t=i/rate, f=stage(sc,t), props=propsOf(f,drops),st=f.state.props;
  const ctx:PerformCtx={
    cam:new V(0,1.12,2.6),side:new V(0,1.2,2.6),cheat:0,
    target(name){
      if(LOOK_AT[name])return new V(...LOOK_AT[name]);
      if(props.has(name))return new V(0,(sizes[name]?.[1]??0)*.0005,0).applyMatrix4(props.get(name)!);
      return null;
    },
    box:bounds,present:name=>props.has(name),grip:(name,second)=>grips[second?name+'2':name]??null
  };
  const holds=cast.pose(f,ctx);
  for(const {prop,grip} of holds)if(grip&&grips[prop])
    props.set(prop,grip.clone().multiply(grips[prop].clone().invert()));
  if(sc.clock0>=.9&&sc.clock0<1.3&&props.has('carton')&&!holds.some(p=>p.prop==='spoon'&&p.grip)){
    props.set('spoon',props.get('carton')!.clone().multiply(new Matrix4().makeTranslation(.003,.146,0)).multiply(new Matrix4().makeRotationX(1.16)));
  }
  const row:number[]=[];
  const faces=new Map<string,number>();
  const point=(p:V)=>row.push(1000*p.x,1000*p.y,1000*p.z);
  const basis=(m:Matrix4)=>{
    point(new V().setFromMatrixPosition(m));
    for(let k=0;k<3;k++)row.push(...new V().setFromMatrixColumn(m,k).normalize().toArray());
  };
  // The reverse on June ends at the cut to the spoon in direction.hpp.
  // Coverage averages head positions across that interval. Give it the
  // same bounds from the very first exposure, including the quiet beat
  // before the microphone action starts.
  const shot=sc.id==='book-09'&&Math.abs(f.shot.t0-25.59)<.001&&t<28.159
    ?{...f.shot,t1:28.159}:f.shot;
  const lamp=st.lamp, dark=st.blackout;
  const fade=lamp?ease((t-lamp.since)/.15):1;
  const level=!lamp||lamp.prev===undefined?(lamp?.value==='off'?0:1):lamp.value==='off'?1-fade:fade;
  row.push(t,f.clock,level,dark?Number(dark.value)*ease((t-dark.since)/.32):0,
    openness(f.state,'door'),openness(f.state,'window'),openness(f.state,'freezer'),
    sc.clock0>4.5?0:Number(st.icecube?.value??1),
    st.laptop?.value==='closed'?0:st.laptop?.value==='dim'?.33:1,st.phone?.value==='up'?1:0,
    ['off','on','hiss','shriek'].indexOf(String(st.kettle?.value??'off')),
    kinds.indexOf(shot.kind),shot.t0,shot.t1,num(shot.subject),num(shot.other),
    items.indexOf(shot.prop as PropName),shot.push??0);
  for(const seat of ['chair-june','chair-felix'] as const){
    const {x,z,yaw}=SEATS[seat].chair, offset=chairOffsetAt(sc,seat,t);
    row.push(1000*(x-offset*Math.sin(yaw)),1000*(z-offset*Math.cos(yaw)),yaw);
  }
  for(const id of roles){
    const c=chars.get(id), face=cast.posedFace(id);
    row.push(c?.root.visible&&face?1:0);
    if(!c?.root.visible||!face)continue;
    c.root.updateMatrixWorld(true);
    for(const b of c.bones.slice(0,BONES.length))basis(b.matrixWorld);
    for(const s of ['L','R'] as const){
      const h=c.hands[s],m=c.handWorld(s),scale=1000*c.S*DIMS[c.id].hand;
      for(const seg of handCapsules(h.bones,h.mirror))if(seg.bone>0){
        if(seg.bone%3===1){point(seg.a.applyMatrix4(m));row.push(seg.ra*scale);}
        point(seg.b.applyMatrix4(m));row.push(seg.rb*scale);
      }
    }
    let a=c.faceRig.channels;
    // The performer's protective rub pose scales back the entire oral
    // track. The new hand placement leaves the lips free. Keep a quieter
    // delivery on these lines, with audible consonants all the way through.
    // During a laugh retain the cheek and jaw accents but allow a labial
    // seal on “Abraham” and “password”. Work on a copy of the channels.
    const rub=(sc.id==='book-16'&&t>44.69&&t<46.38)||(sc.id==='book-17'&&t>.83&&t<1.9);
    const chuckle=(sc.id==='book-02'&&t>4.08&&t<4.76)||(sc.id==='book-04'&&t>18.46&&t<18.88);
    if(id==='FELIX'&&(rub||chuckle)){
      const voice=lipsyncAt(sc,id,t).ch;
      a={...a,mouthClose:Math.max(a.mouthClose,voice.mouthClose??0)};
      if(rub){
        for(const key of ['jawOpen','lipFunnel','lipPucker','lipPress','lipTuckD','upperLipRaiseL','upperLipRaiseR',
                          'lowerLipDepressL','lowerLipDepressR','tongueUp','tongueOut','lipStretchL','lipStretchR'] as const)
          a[key]=Math.max(a[key],(voice[key]??0)*(key==='jawOpen'?.808:.894));
      }else{
        a.jawOpen*=1-.433*ease(a.mouthClose);
      }
    }
    const dir=face.look?face.look.clone().sub(c.eyeWorld()).normalize().applyQuaternion(c.headGroup.quaternion.clone().invert()):new V(0,0,1);
    const dx=Math.atan2(dir.x,dir.z),dy=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
    const gaze=.345*Math.tanh(dx/.37)*(1-ease((Math.abs(dx)-1.3)/1.6))+(face.eyes?.x??0);
    const tilt=.38*Math.tanh(dy/.435)-(face.eyes?.y??0);
    faces.set(id,row.length);
    row.push(a.jawOpen,a.mouthClose,a.lipPress,a.lipPucker,a.lipFunnel,a.lipTuckD,
      (a.lipStretchL+a.lipStretchR)/2,(a.upperLipRaiseL+a.upperLipRaiseR)/2,
      (a.lowerLipDepressL+a.lowerLipDepressR)/2,a.mouthSide,a.tongueUp,a.tongueOut,
      (a.lipCornerPullL+a.lipCornerPullR)/2,(a.lipCornerPullL-a.lipCornerPullR)/2,
      (a.lipCornerDepressL+a.lipCornerDepressR)/2,a.chinRaise,(a.cheekRaiseL+a.cheekRaiseR)/2,
      Math.max(face.blink??0,a.blinkL,a.blinkR),(a.squintL+a.squintR)/2,(a.lidUpL+a.lidUpR)/2,
      (a.lidDownL+a.lidDownR)/2,(a.browInnerUpL+a.browInnerUpR)/2,(a.browOuterUpL+a.browOuterUpR)/2,
      (a.browDownL+a.browDownR)/2,a.browOuterUpL-a.browOuterUpR,gaze,tilt);
    // Retain the actual fixation in world space. This includes the
    // performer's tiny darts and shifts of attention before the head turn.
    point(face.look??new V());
    row.push(face.eyes?.x??0,-(face.eyes?.y??0));
  }
  for(const name of items){const m=props.get(name);row.push(m?1:0);if(m)basis(m);}
  if(!row.every(Number.isFinite))throw Error(sc.id+' non-finite control at '+t+' channel '+row.findIndex(x=>!Number.isFinite(x)));
  return {row,shot,faces};
}

// A pair of labials can have as little as one exposed frame between
// them. If the pads press for the entire lead-in to both consonants,
// the two P sounds in “people” can read as a single long M. Borrow at
// most one frame from either hold. Even in P-P-B, keep two consecutive
// frames of complete contact on the middle consonant.
function shortReleases(samples:ReturnType<typeof sample>[],lines:SceneTiming['lines']){
  for(const role of new Set(lines.map(l=>l.speaker))){
    const lip=samples.map(({row,faces})=>{
      const jaw=faces.get(role);
      if(jaw===undefined)return;
      // Offsets from jawOpen in the expression block written by sample().
      return {row,jaw,close:jaw+1,tuck:jaw+5,lift:jaw+7,lower:jaw+8};
    });
    const holds:{first:number,last:number}[]=[];
    for(const [i,p] of lip.entries()){
      if(!p||p.row[p.close]<.85)continue;
      const h=holds.at(-1);
      if(h&&h.last===i-1)h.last=i;
      else holds.push({first:i,last:i});
    }
    for(let j=1;j<holds.length;j++){
      const left=holds[j-1],right=holds[j];
      if(right.first-left.last>3)continue;
      if(!lines.some(l=>l.speaker===role&&l.t0*rate<=left.last+1&&l.t1*rate>=right.first-1))continue;
      if(left.last-left.first>=2)left.last--;
      if(right.last-right.first>=2)right.first++;
      if(right.first-left.last<3)continue;
      for(let i=left.last+1;i<right.first;i++){
        const p=lip[i];
        if(!p)continue;
        const {row,jaw,close,lift,lower}=p;
        const edge=i===left.last+1||i===right.first-1;
        const u=Math.sin(Math.PI*(i-left.last)/(right.first-left.last));
        row[close]=Math.min(row[close],edge ? .57 : .28);
        row[jaw]=Math.max(row[jaw],.49*u);
        row[lift]=Math.max(row[lift],.214*u);
        row[lower]=Math.max(row[lower],.183*u);
      }
    }
    // A final P or sounded B can have no following vowel to part
    // the lips. On a quiet “step” the acoustic fit is already at rest
    // at the burst. Unroll the pads and let them fall back together.
    // Leave a final M closed, including the silent B in “bomb”.
    if(role!=='JUNE'&&role!=='FELIX')continue;
    const turns=lines.filter(l=>l.speaker===role);
    for(const [turn,line] of turns.entries()){
      for(const [index,word] of line.words.entries()){
        if(!/(?:p|(?<!m)b)[.?!,…]+["'”’)]*$/i.test(word.text))continue;
        const next=line.words[index+1]??turns[turn+1]?.words[0];
        if(next&&next.t0-word.t1<.24)continue;
        const end=Math.round(word.t1*rate);
        const hold=holds.findLast(h=>h.last<end+2&&h.last>=Math.max(end-7,word.t0*rate-1));
        if(!hold||hold.last===hold.first)continue;
        // The pads stay together while the jaw begins to drop. Let
        // the air out on the burst before settling into the pause.
        const ready=lip[hold.last]!;
        ready.row[ready.jaw]=Math.max(ready.row[ready.jaw],.191);
        for(const [k,weight] of [1,.86,.58,.29,.08].entries()){
          const p=lip[hold.last+1+k];
          if(!p||p.row[p.close]>=.85||p.row[p.tuck]>.5)break;
          const {row,jaw,lift,lower}=p;
          row[jaw]=Math.max(row[jaw],.246*weight);
          row[lift]=Math.max(row[lift],.392*weight);
          row[lower]=Math.max(row[lower],.798*weight);
        }
      }
    }
  }
}

// Sometimes the recording fits a V and the next TH into a single
// frame. Show the lower lip turning in before the tongue comes forward.
// On an M, keep the seal and let the tongue arrive as the lips part.
function joinDentals(sc:SceneInfo,samples:ReturnType<typeof sample>[]){
  for(const role of new Set(sc.timing.lines.map(l=>l.speaker))){
    function at(i:number){
      const pose=samples[i],j=pose?.faces.get(role);
      if(j===undefined)return;
      return {row:pose.row,jaw:j,close:j+1,tuck:j+5,lower:j+8,tip:j+11};
    }
    const keys=lipKeysOf(sc,role).lips;
    for(const key of keys){
      if(key.shape!=='TH')continue;
      const other=keys.findLast(k=>(k.shape==='FV'||k.shape==='MBP')&&k.t0<key.t0);
      if(!other||(key.t0-other.t0)*rate>=1.1)continue;
      if(other.shape==='FV'){
        // A full vowel in “give them” can sustain more contact than
        // the reduced one in “of the”. Ease between those two weights.
        const vowel=keys.findLast(k=>k.vowel&&k.wd===other.wd&&k.t0<other.t0);
        const weight=.647+(.821-.647)*ease(2*(vowel?.w??0)-1);
        const center=other.t0*rate-1.36;
        for(let i=Math.ceil(center-3);i<=center+3;i++){
          const p=at(i);
          if(!p)continue;
          const {row,close,tuck,jaw,lower}=p;
          const u=Math.exp(-.5*((i-center)/1.03)**2);
          const roll=weight*u;
          if(row[tuck]>=roll||row[close]>=.85)continue;
          row[tuck]=roll;
          row[jaw]-=.584*u*Math.max(0,row[jaw]-.062);
          row[lower]*=1-.47*u;
        }
      }else{
        const held=(i:number)=>{
          const p=at(i);
          return p&&p.row[p.close]>=.85;
        };
        let release=Math.round(key.t0*rate);
        if(!held(release))continue;
        while(held(release))release++;
        for(let i=release-1;i<=release+3;i++){
          const p=at(i);
          if(!p)continue;
          const u=Math.exp(-.5*((i-release-.79)/.941)**2);
          p.row[p.tip]=Math.max(p.row[p.tip],.809*u);
        }
      }
    }
  }
}

// In “everybody” and “from”, lip-to-teeth contact can run straight
// into the B or M. Make room for the intervening vowel without losing
// the consonants. A reduced “from” can be shorter than both holds.
function voicedReleases(sc:SceneInfo,samples:ReturnType<typeof sample>[]){
  for(const role of new Set(sc.timing.lines.map(l=>l.speaker))){
    const {lips,words}=lipKeysOf(sc,role);
    const lip=samples.map(({row,faces})=>{
      const jaw=faces.get(role);
      if(jaw===undefined)return;
      return {row,jaw,close:jaw+1,tuck:jaw+5,stretch:jaw+6,lift:jaw+7,lower:jaw+8};
    });
    const tooth=(i:number)=>{const p=lip[i];return p&&p.row[p.tuck]>.68&&p.row[p.close]<.85;};
    const sealed=(i:number)=>{const p=lip[i];return p&&p.row[p.close]>=.85;};

    // Felix carries the S of “stops” straight into the T of “tomorrow”.
    // Let his lower lip come free on the unstressed vowel before the M.
    const take=sc.id==='book-17'&&sc.timing.lines.find(l=>
      l.speaker===role&&l.clip==='show/voice/186a62cf393b73f7.mp3');
    if(take){
      const center=take.t0*rate+116.72;
      for(let i=Math.ceil(center-3);i<=center+3;i++){
        const p=lip[i];
        if(!p||sealed(i)||tooth(i))continue;
        const {row,jaw,lift,lower}=p;
        const u=Math.exp(-.5*((i-center)/1.07)**2);
        row[jaw]=Math.max(row[jaw],0.622*u);
        row[lift]=Math.max(row[lift],0.323*u);
        row[lower]=Math.max(row[lower],0.348*u);
      }
    }

    const byWord=words.map(():typeof lips=>[]);
    for(const key of lips)if(key.wd!==undefined)byWord[key.wd].push(key);
    for(const f of lips){
      if(f.shape!=='FV'||f.wd===undefined)continue;
      const word=words[f.wd];
      if((word.t1-word.t0)*rate<5)continue;
      const keys=byWord[f.wd];
      const end=keys.find(k=>k.t0>f.t0&&k.shape==='MBP');
      if(!end||(end.t0-f.t1)*rate>7)continue;
      if(!keys.some(k=>k.shape==='R'&&k.t0<end.t0))continue;
      const vowel=keys.find(k=>k.vowel&&k.t0>=f.t0&&k.t0<end.t0);
      if(!vowel)continue;
      let a=Math.round(f.t0*rate),b=Math.round(end.t0*rate);
      while(!tooth(a)&&a>=Math.round(f.t0*rate)-2)a--;
      while(!sealed(b)&&b>=Math.round(end.t0*rate)-2)b--;
      if(!tooth(a)||!sealed(b))continue;
      while(tooth(a+1))a++;
      while(sealed(b-1))b--;
      if(b-a<2||b-a>5)continue;
      // Borrow at most one frame per side. Never shorten a hold below two.
      if(tooth(a-2)&&tooth(a-1)&&a>f.t0*rate+.6)a--;
      if(b-a<5&&sealed(b+1)&&sealed(b+2))b++;
      if(b-a<3)continue;
      for(let i=a+1;i<b;i++){
        const p=lip[i];
        if(!p)continue;
        const {row,jaw,close,tuck,lift,lower,stretch}=p;
        const u=Math.sin(Math.PI*(i-a)/(b-a));
        row[tuck]=Math.min(row[tuck],i===a+1 ? .42 : .16);
        row[close]=Math.min(row[close],i===b-1 ? .46 : .22);
        row[jaw]=Math.max(row[jaw],.52*u);
        row[lift]=Math.max(row[lift],.235*u);
        row[lower]=Math.max(row[lower],.226*u);
        // Spread the lips on the short I. Keep the R in “from” rounded.
        if(vowel.shape==='I')row[stretch]=Math.max(row[stretch],.46*u);
      }
    }
  }
}


// Leave a channel for S across a word boundary. The M of "morning"
// can close on the end of "it's", never through the whole S. Similarly
// the V of "vest" can follow the air in "fleece". Borrow from the
// shared edge of the two sounds, keeping both exposures of a fast stop.
function separateSibilants(sc:SceneInfo,samples:ReturnType<typeof sample>[]){
  for(const role of new Set(sc.timing.lines.map(l=>l.speaker))){
    for(const {sound,first,last} of sibilants(sc,role)){
      if(sound==='CH'||sound==='SH')continue;
      const [left,right]=sound.split('S');
      // The very fast "of special" has contact on both sides.
      for(const dir of [1,-1]){
        const neighbor=dir<0?left:right;
        if(!neighbor)continue;
        const tooth=neighbor==='F'||neighbor==='V';
        const held=(i:number)=>{
          const pose=samples[i],jaw=pose?.faces.get(role);
          if(jaw===undefined)return false;
          const shut=pose.row[jaw+1]>=.85;
          return tooth?(!shut&&pose.row[jaw+5]>.68):shut;
        };
        const edge=dir<0?Math.round(first-.61):Math.ceil(last-.15)-1;
        const at=[edge,edge-dir,edge-2*dir].find(held);
        if(at===undefined)continue;
        let start=at,end=at;
        while(held(start-dir))start-=dir;
        while(held(end+dir))end+=dir;
        for(let i=start;dir*(edge-i)>=0&&dir*(end-i)>=2;i+=dir){
          const {faces,row}=samples[i],jaw=faces.get(role)!;
          const channel=jaw+(tooth?5:1);
          const amount=dir*(end-i)===2||i===edge ? .41 : .19;
          row[channel]=Math.min(row[channel],amount);
        }
      }
    }
  }
}

function bake(id:string){
  const out=id==='book-20'?poseRoot+'/curtain':poseRoot;
  mkdirSync(out,{recursive:true});
  const sc=sceneFor(id==='book-00'?'book-01':id);
  const source=timing(id);
  const duration=source.duration;
  if(id==='book-20'){
    // Only the edit marks travel to the silent send-off stage. The
    // existing medley and the show's release list are independent.
    const {medley=[]}=source as SceneTiming & {medley?:{name:string,t0:number}[]};
    const marks=['groove','lift','button'].map(label=>medley.find(m=>m.name===label)?.t0);
    if(marks.some(mark=>!Number.isFinite(mark)))throw Error('Missing curtain-call marks');
    writeFileSync(out+'/'+id+'.marks',marks.join(' ')+'\n');
  }
  const chars=new Map(sc.cast.map(name=>[name,ToyCharacter.motionRig(name.toLowerCase() as CharId)]));
  const cast=new Performer(sc,chars),drops=dropMarks(sc);
  const n=Math.ceil(duration*rate-1e-5);
  const prefix=out+'/'+id;
  const voice=voiceMotion(id,source,roles,n,sc);
  const glides=voice?roundedOnsets(sc,roles):[];
  const version=glides.length?5:voice?4:2;
  const data:Buffer[]=[Buffer.from(new Float32Array([1246,version,n,rate,duration]).buffer)];
  const shots=[];
  const samples=Array.from({length:n},(_,i)=>sample(sc,id==='book-00'?0:i,chars,cast,drops));
  if(voice){
    shortReleases(samples,source.lines);
    joinDentals(sc,samples);
    voicedReleases(sc,samples);
    separateSibilants(sc,samples);
    approachTeeth(sc,samples);
  }
  for(const [i,{row,shot}] of samples.entries()){
    if(voice)row.push(...voice[i]);
    if(shots.at(-1)?.t0!==shot.t0)shots.push(shot);
    data.push(Buffer.from(new Float32Array([row.length,...row]).buffer));
  }
  if(voice)data.push(Buffer.from(new Float32Array(syllables(sc,roles)).buffer));
  if(glides.length)data.push(Buffer.from(new Float32Array([glides.length,...glides.flat()]).buffer));
  const meta={id,duration,rate,n,clock:sc.clock0,cast:sc.cast,shots};
  writeFileSync(prefix+'.json',JSON.stringify(meta,null,2)+'\n');
  writeFileSync(prefix+'.tmp',Buffer.concat(data));
  renameSync(prefix+'.tmp',prefix+'.pose');
  if(id==='book-20')console.log(id,n,'frames, base motion. See curtain/check.cpp for cast and shots.');
  else console.log(id,sc.cast.join('/'),n,'frames',shots.length,'shots');
}
const requested=process.argv.slice(2).map(k=>k.startsWith('book-')?k:'book-'+k);
// The last frame of the overture settles into The Offer's first pose.
// Keep that input available even on an isolated build of the overture.
const jobs=new Set(requested.length?requested:Object.keys(SCENE_FILMS));
if(jobs.has('book-00'))jobs.add('book-01');
for(const id of jobs){
  // The send-off is a separate clean plate. Never add it to the release list.
  if(id!=='book-20'&&!Object.hasOwn(SCENE_FILMS,id))throw Error('Unknown book scene '+id);
  bake(id);
}
