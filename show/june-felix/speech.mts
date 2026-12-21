/**
 * Compare the actual facial aperture against fitted consonants and the
 * untouched production mix. The envelope measures broad timing, not phoneme
 * accuracy. In particular, laugh breaths and silent reactions are intentional.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { spokenScene } from './retakes.mts';
import { lipKeysOf, voiceWordSpans } from '../../src/cinema/look/toy/lipsync.ts';
import type { SceneTiming } from '../../src/show/types.ts';
import type { SceneInfo } from '../../src/show/stage/look.ts';
import { SCENE_FILMS } from '../../src/show/scene-films.ts';

const dest='out/june-felix/qa/';
type Pose={gap:number, peak:number, jaw:number, contact:number, tuck:number, dental:number, rounding:number, power:number, points:number[]};
const performances=new Map<string,Map<string,Pose[]>>();
const rows=readFileSync(dest+'speech.csv','utf8').trimEnd().split('\n');
for(const row of rows.slice(1)){
  const fields=row.split(',');
  const [id,role,frame,gap,peak,jaw,contact,,tuck,dental,rounding,power]=fields;
  const points=fields.slice(12,22);
  if(fields.length!==27||![tuck,dental,rounding,power,...points,fields[22],...fields.slice(25)].every(x=>x&&Number.isFinite(+x)))
    throw Error('Missing articulation samples. Rebuild speech.csv with audit.sh.');
  if(!Object.hasOwn(SCENE_FILMS,'book-'+id))throw Error('Unrecognized take '+id);
  if(!performances.has(id))performances.set(id,new Map());
  const cast=performances.get(id)!;
  if(!cast.has(role))cast.set(role,[]);
  cast.get(role)![+frame]={gap:+gap,peak:+peak,jaw:+jaw,contact:+contact,
                           tuck:+tuck,dental:+dental,rounding:+rounding,power:+power,
                           points:points.map((v,i)=>Number(v)*(i>=8?.48:1))};
}
const mix=(id:string)=>{
  const raw=execFileSync('ffmpeg',['-v','error','-nostdin','-i','public/show/audio/book-'+id+'.m4a',
    '-vn','-ac','1','-ar','12000','-f','s16le','pipe:1'],{maxBuffer:16*1024*1024});
  // Center a 30 ms power window on each 30 Hz frame. Keep the room tone
  // from dominating long pauses or an onset with a very sharp transient.
  const envelope:number[]=[];
  for(let i=0;i<raw.length/2;i+=400){
    let p=0;
    for(let j=Math.max(0,i-180);j<Math.min(i+180,raw.length/2);j++){
      const s=raw.readInt16LE(j*2)/32768;
      p+=s*s;
    }
    envelope.push(Math.max(-55,10*Math.log10(1e-9+p/360)));
  }
  return envelope;
};
const corr=(x:number[],y:number[])=>{
  let a=0,b=0,ab=0,aa=0,bb=0;
  const n=x.length;
  for(let i=0;i<n;i++){
    a+=x[i];b+=y[i];ab+=x[i]*y[i];aa+=x[i]**2;bb+=y[i]**2;
  }
  return (n*ab-a*b)/Math.max(1e-6,Math.sqrt(Math.max(0,(n*aa-a*a)*(n*bb-b*b))));
};
const lags=Array.from({length:13},(_,i)=>i-6);
// Motion in head coordinates. The eight in-plane coordinates are
// the centre seam, the same seam on each side, and the two corners.
// Lip depth counts at a reduced weight because we usually see the
// face in three-quarter view. Raw ranges also go into the CSV.
const wordTravel=['id,role,line,word,text,first,last,samples,rmsRangeMM,pathMM,gapRangeMM,widthRangeMM,peakPower,review'];
let still=0, shut=0;
function checkWords(id:string,role:string,seq:Pose[],line:SceneTiming['lines'][number]){
  const spans=voiceWordSpans(line);
  for(const [j,word] of line.words.entries()){
    // Sampling at 30 fps, with the same 50 ms visual lead as the lips.
    // Include the two neighbouring frames of a sub-frame syllable.
    const from=spans[j][0]*30-1.5,to=spans[j][1]*30-1.5;
    let a=Math.max(0,Math.floor(from)),b=Math.min(seq.length-1,Math.ceil(to));
    if(b-a<3){
      const middle=Math.round(.5*(from+to));
      a=Math.max(0,middle-2);b=Math.min(seq.length-1,middle+2);
    }
    const poses=seq.slice(a,b+1).filter(Boolean);
    const text='"'+word.text.replaceAll('"','""')+'"';
    const prefix=[id,role,line.i,j,text,a,b,poses.length];
    if(poses.length<2){
      wordTravel.push([...prefix,'','','','','','offstage'].join(','));
      continue;
    }
    const range=(v:number[])=>Math.max(...v)-Math.min(...v);
    const norm=(v:number[])=>Math.hypot(...v)/Math.sqrt(v.length);
    const reach=norm(poses[0].points.map((_,c)=>range(poses.map(p=>p.points[c]))));
    const path=poses.slice(1).reduce((total,p,i)=>total+norm(p.points.map((x,c)=>x-poses[i].points[c])),0);
    const width=range(poses.map(p=>p.points[7]-p.points[6]));
    const gap=range(poses.map(p=>p.gap));
    const power=Math.max(...poses.map(p=>p.power));
    // A short article or held M can move very little by design.
    // Flag for review, don't drive the animation from this threshold.
    // Width can change while a P covers the entire vowel, as in
    // “end up wanting”. Check for an opening independently of travel.
    const covered=power>=.36&&poses.every(p=>p.peak<.3);
    if(covered)shut++;
    const check=covered||(reach<1&&power>=.36);
    if(check)still++;
    wordTravel.push([...prefix,...[reach,path,gap,width,power].map(x=>x.toFixed(4)),check?'check':''].join(','));
  }
}

const seals=['id,role,key,sound,first,last,consecutive'];
const openings=['id,role,lastClosed,nextClosed,frames,peakFrame,openingMM'];
const fromTeeth=['id,role,lipToTeeth,firstGap,secondGap,closed,firstMM,secondMM'];
let quiet=0;
let faint=0;
const gestures=['id,role,shape,key,sound,frame,strength,openingMM,contact'];
let reduced=0;
const timingRows=['id,role,line,firstFrame,lastFrame,lagFrames,corr,atZero'];
const all:number[][]=[];
const bySpeaker=new Map<string,number[][]>();
const travel=['id,role,line,first,last,largestStepFrame,stepMM,largestSecondDiffFrame,secondDiffMM'];
const steps:number[]=[];
const changes:number[]=[];
let missed=0,brief=0;
for(const [id,cast] of performances){
  const timing:SceneTiming=JSON.parse(readFileSync('public/show/timing/book-'+id+'.json','utf8'));
  const env=mix(id);
  for(const role of new Set(timing.lines.map(l=>l.speaker))){
    const seq=cast.get(role);
    if(!seq)throw Error('No performance for '+role+' in '+id);
    const tr=lipKeysOf(spokenScene({timing} as SceneInfo),role);
    // A laugh or a hand gesture can mute the lips even with a moving jaw.
    // Report low amplitudes for playback. Speech can be quiet by design.
    // Allow 50 ms either side of the cue and at most 200 ms of the hold.
    for(const k of tr.lips){
      const control=k.shape==='FV'?'tuck':k.shape==='TH'?'dental':k.shape==='W'?'rounding':null;
      if(!control)continue;
      const first=k.t0*30,last=Math.min(first+6,Math.max(k.t1,k.holdTo??k.t1)*30);
      let end=Math.max(first+.1,last)+1.5;
      // The tongue can arrive while the lips are still sealed for M.
      // Include the first two frames of its release, for example in
      // “something”. Never follow a hold beyond this syllable.
      const cue=Math.round(first);
      if(control==='dental'&&seq[cue]?.contact>=.85){
        let release=cue;
        while(release<=cue+2&&seq[release]?.contact>=.85)release++;
        if(release<=cue+2&&seq[release]?.gap>0)end=Math.max(end,release+1);
      }
      let best=-1;
      for(let i=Math.ceil(first-1.5);i<=end;i++){
        const s=seq[i];
        if(!s)continue;
        if(best<0||s[control]>seq[best][control]||
           (s[control]===seq[best][control]&&Math.abs(i-first-1)<Math.abs(best-first-1)))best=i;
      }
      if(best<0)throw Error('Missing '+k.shape+' gesture in '+id+' at '+k.t0);
      const s=seq[best];
      if(s[control]<.25)reduced++;
      gestures.push([id,role,k.shape,k.t0.toFixed(4),(k.snd??k.t0).toFixed(4),best,s[control],s.gap,s.contact].join(','));
    }
    // A moving cue can start as early as one frame before its key and
    // continue into the following syllable. Count complete consecutive
    // seals only. The centre alone is not enough for a pursed mouth.
    // A full seal on both keys can still hide the vowel in between.
    // Count only distinct holds within the same utterance. Adjacent
    // sounds such as M and P in "computer" share a single closure.
    let previous:{key:number,last:number}|undefined;
    for(const k of tr.lips.filter(k=>k.close)){
      const start=Math.floor((k.t0-.058)*30);
      const end=Math.ceil((Math.max(k.t0+.056,k.t1,k.holdTo??k.t1)+.017)*30);
      let count=0,best=0,at=0;
      for(let i=start;i<=end;i++){
        const q=seq[i];
        count=q&&q.peak<=.01&&q.contact>=.8?count+1:0;
        if(count>best){best=count;at=i;}
      }
      seals.push([id,role,k.t0.toFixed(4),(k.snd??k.t0).toFixed(4),best?at-best+1:'',best?at:'',best].join(','));
      if(!best)missed++;
      if(best===1)brief++;
      const first=at-best+1;
      if(previous&&best&&first>previous.last+1&&first<=previous.last+11){
        const {key,last}=previous;
        if(timing.lines.some(l=>l.speaker===role&&l.t0<=key+.09&&l.t1>=k.t0)){
          let peak=0,frame=last+1;
          for(let i=last+1;i<first;i++){
            if(!seq[i])throw Error('Missing lip sample '+id+' '+role+' '+i);
            if(seq[i].gap>peak){peak=seq[i].gap;frame=i;}
          }
          openings.push([id,role,last,first,first-last-1,frame,peak.toFixed(4)].join(','));
          if(first-last<3||peak<1)faint++;
        }
      }
      previous=best?{key:k.t0,last:at}:undefined;
    }
    // F/V rolling into a labial can look like a single long hold.
    // Find two-frame releases in the posed mouth independently of the
    // fitting code. Count each transition once, including shared M/B.
    for(let i=3;i<seq.length;i++){
      const end=seq[i],bite=seq[i-3],a=seq[i-2],b=seq[i-1];
      if(!bite||!a||!b||!end||end.peak>.01||end.contact<.8)continue;
      if(bite.tuck<.9||bite.contact>=.8||Math.max(a.tuck,b.tuck)>=.9||
        Math.max(a.contact,b.contact)>=.8)continue;
      fromTeeth.push([id,role,i-3,i-2,i-1,i,a.gap.toFixed(4),b.gap.toFixed(4)].join(','));
      if(Math.min(a.gap,b.gap)<1)quiet++;
    }
    for(const line of timing.lines.filter(l=>l.speaker===role)){
      checkWords(id,role,seq,line);
      // Look for a one-frame snap even on a very short line. Measure
      // each performer separately through interruptions, without joining
      // a pause, an exit or an adjacent take to the start of a line.
      const first=Math.round(line.t0*30),last=Math.round(line.t1*30)-1;
      let at=first,peak=0,turn=first,change=0;
      for(let i=first+1;i<=last;i++){
        if(!seq[i]||!seq[i-1])continue;
        const speed=seq[i].gap-seq[i-1].gap;
        steps.push(Math.abs(speed));
        if(Math.abs(speed)>peak){peak=Math.abs(speed);at=i;}
        if(i===first+1||!seq[i-2])continue;
        const diff=Math.abs(speed-(seq[i-1].gap-seq[i-2].gap));
        changes.push(diff);
        if(diff>change){change=diff;turn=i;}
      }
      travel.push([id,role,line.i,first,last,at,peak.toFixed(4),turn,change.toFixed(4)].join(','));
      const start=Math.max(6,Math.ceil((line.t0+.05)*30)),end=Math.min(env.length-6,Math.floor((line.t1-.05)*30));
      if(end-start<18)continue;
      const samples=Array.from({length:end-start},(_,i)=>i+start).filter(i=>seq[i]);
      if(samples.length<18)continue;
      const height=samples.map(i=>seq[i].gap);
      const score=lags.map(lead=>corr(height,samples.map(i=>env[i+lead])));
      const best=Math.max(...score);
      all.push(score);
      if(!bySpeaker.has(role))bySpeaker.set(role,[]);
      bySpeaker.get(role)!.push(score);
      timingRows.push([id,role,line.i,start,end-1,lags[score.indexOf(best)],best.toFixed(3),score[6].toFixed(3)].join(','));
    }
  }
}
writeFileSync(dest+'word-motion.csv',wordTravel.join('\n')+'\n');
if(wordTravel.length>1)console.log(wordTravel.length-1,'spoken words.',still,'voiced words to review, including',shut,'with no opening.');
writeFileSync(dest+'articulation.csv',gestures.join('\n')+'\n');
if(gestures.length>1)console.log(gestures.length-1,'F/V, TH and W cues.',reduced,'with peak control below 0.25.');
writeFileSync(dest+'closures.csv',seals.join('\n')+'\n');
writeFileSync(dest+'releases.csv',openings.join('\n')+'\n');
if(openings.length>1)console.log(openings.length-1,'quick releases.',faint,'under two frames or 1 mm.');
writeFileSync(dest+'from-teeth.csv',fromTeeth.join('\n')+'\n');
if(fromTeeth.length>1)console.log(fromTeeth.length-1,'two-frame releases after F/V.',quiet,'under 1 mm.');
writeFileSync(dest+'envelope.csv',timingRows.join('\n')+'\n');
console.log(seals.length-1,'fitted lip closures.',missed,'missing,',brief,'shorter than two frames.');
function envelope(label:string,rows:number[][]){
  if(!rows.length)return;
  const mean=lags.map((_,i)=>rows.reduce((sum,b)=>sum+b[i],0)/rows.length);
  const peak=Math.max(...mean),lead=lags[mean.indexOf(peak)];
  const offset=lead===0?'in sync':`with a picture ${lead>0?'lead':'lag'} of ${Math.abs(lead)} frame${Math.abs(lead)===1?'':'s'}`;
  console.log(label,rows.length,'lines. Mean aperture vs soundtrack correlation peaks at',peak.toFixed(3),
              offset+'. Same-frame correlation',mean[lags.indexOf(0)].toFixed(3)+'.');
}
envelope('All speakers',all);
for(const role of ['JUNE','FELIX'])envelope(role,bySpeaker.get(role)??[]);
writeFileSync(dest+'lip-motion.csv',travel.join('\n')+'\n');
if(steps.length&&changes.length){
  steps.sort((a,b)=>a-b);
  const p99=steps[Math.ceil(.99*steps.length)-1];
  console.log(travel.length-1,'spoken lines. Frame-to-frame aperture change (mm)   99th percentile',
    p99.toFixed(3),'  max',steps.at(-1)!.toFixed(3),'  largest second difference',changes.reduce((a,b)=>Math.max(a,b)).toFixed(3));
}
if(missed||brief)process.exitCode=1;
