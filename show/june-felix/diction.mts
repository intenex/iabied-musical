// The phonetic keys still define what is spoken. These independent
// trajectories come from the isolated recordings, on the final film clock.
// Read them while baking, so the renderer can seek a take without a model.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lipKeysOf } from '../../src/cinema/look/toy/lipsync.ts';
import type { SceneInfo } from '../../src/show/stage/look.ts';
import type { SceneTiming } from '../../src/show/types.ts';
import { sibilants } from './sibilants.mts';

interface Line {
  line:number; speaker:string; clip:string; sha256:string;
  in_sample:number; out_sample:number; first:number;
  poses:number[][];
}
interface Diction {
  fps:number; rate:number; sound:string; lines:Line[];
}

const sha=(file:string)=>createHash('sha256').update(readFileSync(file)).digest('hex');
const ease=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);

// Keep tongue and dental cues independent of the jaw. A T can sit
// on the way into a vowel, and the lips can already be rounding for
// the next one. All keys here use the same lead as the original edit.
function contacts(scene:SceneInfo,role:string,frames:number){
  const data=Array.from({length:frames},()=>[0,0,0,0,0,0,0]);
  const air=sibilants(scene,role);
  const replaced=new Set(air.map(a=>a.key));
  function stroke(ch:number,center:number,hold:number,amount:number,radius:number,start=center){
    for(let i=Math.max(0,Math.floor(start-5));i<=Math.min(frames-1,hold+5);i++){
      const dt=Math.max(0,center-i,i-hold);
      data[i][ch]=Math.max(data[i][ch],amount*Math.exp(-.5*(dt/radius)**2));
    }
  }
  for(const k of lipKeysOf(scene,role).lips){
    if(replaced.has(k))continue;
    const ch=k.shape==='S'?0:k.shape==='CH'?1:k.shape==='TONGUE'?(k.alv?2:3):k.shape==='TH'?4:
      k.vowel&&k.jk?.prim&&!k.weak?5:-1;
    if(ch<0)continue;
    const start=k.t0*30,end=Math.max(start,k.t1*30);
    const center=start+Math.min(ch===5?2.1:.91,(end-start)*.36);
    const hold=Math.min(end,center+(ch===5?2.63:ch<=1?1.86:.88));
    const amount=Math.min(1,k.w*(k.alv?(.74+.29*k.alv):1));
    const radius=ch===5?1.55:ch===4?.861:ch<2?1.012:.941;
    stroke(ch,center,hold,amount,radius,start);
  }
  // Arrive just ahead of the air, keeping the channel open into
  // the middle of short affricates. A long SH holds the tongue but
  // leaves time for the lips to move on to the next vowel.
  for(const {first,last,rounded} of air){
    const center=Math.min((first+last)*.5-.81,first-.27);
    stroke(rounded?1:0,center,Math.max(center,last-.98),1,rounded?1.06:.96);
  }
  for(const line of scene.timing.lines)if(line.speaker===role){
    for(const tag of line.tagTimes??[]){
      if(tag.t1-tag.t0<.17||!/laugh|sigh|breath|chuckl|scoff|gasp|pant|trembl/i.test(tag.tag))continue;
      for(let i=Math.max(0,Math.floor(tag.t0*30-2));i<=Math.min(frames-1,tag.t1*30+3);i++){
        data[i][6]=Math.max(data[i][6],ease((i-tag.t0*30+2)/4)*ease((tag.t1*30-i+3)/5));
      }
    }
  }
  return data;
}

// Keep independent targets for each vowel. The first and last shape of
// a glide share one jaw beat. Use the recorded syllable's own clock so
// short pickups don't vanish when the jaw and the sibilants are eased.
export function syllables(scene:SceneInfo, roles:string[]){
  const rows:number[][]=[];
  for(const [actor,role] of roles.entries()){
    if(!scene.timing.lines.some(l=>l.speaker===role))continue;
    const {lips,words}=lipKeysOf(scene,role);
    const groups=new Map<object,typeof lips>();
    for(const k of lips){
      if(!k.vowel||!k.jk)continue;
      const part=groups.get(k.jk)??[];
      part.push(k);
      groups.set(k.jk,part);
    }
    for(const keys of groups.values()){
      const first=keys[0], last=keys[keys.length-1];
      const beat=first.jk!;
      const word=words[first.wd!];
      // Front, spread, open and back vowels pull different corners.
      const shape=(s:string)=>s==='I'?1:s==='E'?.81:s==='A'?.24:
        s==='AW'?-.42:s==='R'?-.63:s==='O'?-.9:s==='U'||s==='UL'?-1:0;
      const start=Math.max(first.t0,beat.tn-.045);
      const end=Math.max(start,Math.min(last.t1,beat.te+.052));
      const spoken=first.vt??(start+.05);
      // Use the aligned interval here. The leading edge of a lip pose
      // can move far into the preceding silence, even on a very short
      // word. That is a preparation, not the duration of the word.
      const a=word.r?word.r[0]-.05:word.t0, b=word.r?word.r[1]-.05:word.t1;
      rows.push([actor,first.wd!,a,b,start,end,spoken,
        shape(first.shape),shape(last.shape),beat.J,beat.prim?1:0,first.weak?1:0,beat.db??0]);
    }
  }
  return [rows.length,...rows.flat()];
}

export function voiceMotion(id:string,timing:SceneTiming,roles:string[],frames:number,scene:SceneInfo){
  if(!timing.lines.length)return null;
  const book:Diction=JSON.parse(readFileSync('show/june-felix/diction/'+id+'.json','utf8'));
  if(book.rate!==16000||book.fps!==30||book.lines.length!==timing.lines.length||
    book.sound!==sha('public/show/audio/'+id+'.m4a'))throw Error('Check the speech fit for '+id);
  // Sparse independent performers. Two people can interrupt one another.
  const keys=new Map<number,number[][]>();
  const active=Array.from({length:frames},()=>new Map<number,number[]>());
  for(const [j,take] of book.lines.entries()){
    const line=timing.lines[j],actor=roles.indexOf(take.speaker);
    const first=take.in_sample/16000*30,last=take.out_sample/16000*30;
    if(actor<0||actor!==roles.indexOf(line.speaker)||line.i!==take.line||
       line.clip!=='show/voice/'+take.clip+'.mp3'||sha(line.clip)!==take.sha256||
       Math.abs(30*line.t0-first)>.002||Math.abs(30*line.t1-last)>.002||
       !Number.isInteger(take.first)||take.first>first-6||take.first+take.poses.length<last+6)
      throw Error('Different take in '+id+' line '+line.i);
    if(!keys.has(actor))keys.set(actor,contacts(scene,take.speaker,frames));
    const cues=keys.get(actor)!;
    const mood=line.tags.join(' ').toLowerCase();
    const gain=/whisper|hushed|softly|quiet|gentle|tired|under .*breath/.test(mood)?.84:
      /shout|angry|intense|sharp|urgent|desperate|furious/.test(mood)?1.12:1;
    for(const [k,pose] of take.poses.entries()){
      const i=take.first+k;
      if(i<0||i>=frames)continue;
      const weight=ease((i-first+6)/6)*ease((last+6-i)/6);
      if(weight<=0||weight<=(active[i].get(actor)?.[0]??0))continue;
      if(pose.length!==11||pose.some(x=>!Number.isInteger(x)||Math.abs(x)>1000))
        throw Error('Invalid speech sample in '+id+' line '+line.i);
      // A breathed false start can be audible before the first word.
      // Place it on the stem's clock. Retain the rounded mouth of SH
      // when it precedes a vowel. A completely silent S remains keyed.
      const shape=[...cues[i]];
      const noise=(j:number)=>(take.poses[j]?.[10]??0)/1000;
      const air=.105*noise(k)+.276*noise(k+1)+.392*noise(k+2)+.181*noise(k+3)+.046*noise(k+4);
      const sh=Math.max(shape[1],cues[i-1]?.[1]??0,cues[i+1]?.[1]??0);
      shape[0]=Math.max(shape[0],air*(1-.88*sh));
      active[i].set(actor,[weight,gain,...pose.slice(0,10).map(x=>x/1000),...shape]);
    }
  }
  return active.map(row=>[row.size,...[...row].flatMap(([actor,controls])=>[actor,...controls])]);
}
