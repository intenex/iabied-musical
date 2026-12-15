/**
 * Build a local screening copy of the book, with no web server, network
 * calls or production-site changes. Run after movies.py. The same command
 * also works during a render and lists the completed masters only.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { setLinks } from './set-links.mts';
import { curtainPreview } from './curtain/preview.mts';
import { curtainEdit } from './curtain/picture.mts';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { SCENE_FILMS } from '../../src/show/scene-films.ts';
import { indexSubs, timeCards, type SubFile } from '../../src/i18n/subs.ts';
import type { SceneTiming, TimedDialogue } from '../../src/show/types.ts';

const home='show/june-felix/review';
const options=process.argv.slice(2);
if(options.length>1||options[0]?.startsWith('-'))throw Error('Usage: tsx show/june-felix/programme.mts [output-folder]');
const root=resolve(options[0]??'out/june-felix');
const read=(file:string)=>readFileSync(file,'utf8');
const readJSON=(file:string)=>JSON.parse(read(file));
const digest=(file:string)=>createHash('sha256').update(readFileSync(file)).digest('hex');
// The contact sheets are often updated while the next print is running.
const photoArgs=['-v','error','-nostdin','-y','-filter_threads','1','-threads','2'];
const write=(file:string,contents:string)=>{
  const path=join(root,file);
  writeFileSync(path+'.part',contents);
  renameSync(path+'.part',path);
};
for(const dir of ['posters','captions','checks'])mkdirSync(join(root,dir),{recursive:true});

const portraits:Record<string,number>={
  "10": 21.41,
  "11": 49.9,
  "12": 17.47,
  "13": 61.88,
  "14": 18.23,
  "15": 2.45,
  "16": 34.51,
  "17": 35.09,
  "18": 46.78,
  "19": 59.04,
  "00": 6.12,
  "01": 12.27,
  "02": 4.64,
  "03": 23.23,
  "04": 27.43,
  "05": 8.1,
  "06": 38.88,
  "07": 8.03,
  "08": 29.92,
  "09": 16,
  "09b": 0.72,
  "01~why-quit": 12.5,
  "03~look-inside": 9.57,
  "04~real-case": 16.76,
  "05~retrain": 3.23,
  "06~learn-values": 9.31,
  "07~a-little-care": 14.53,
  "08~air-gap": 11.03,
  "09~speed-limits": 8.67,
  "11~balance": 5.61,
  "13~ai-checks-ai": 13.96,
  "14~warning": 9.54,
  "15~the-cures": 13.54,
  "16~the-number": 17.33,
  "17~china": 7.55,
  "18~enforce": 18.4
};
type Cue=[number,number,string];
const round=(time:number)=>Math.round(1000*time)/1000;
const clock=(hour:number)=>{
  const m=(24*60+Math.round(hour*60))%(24*60),h=Math.floor(m/60);
  return (h%12||12)+':'+String(m%60).padStart(2,'0')+(h>=12?' PM':' AM');
};
const vttTime=(time:number)=>new Date(Math.round(time*1000)).toISOString().slice(11,23);
function captions(cues:Cue[]){
  let last=0,text='WEBVTT\n\n';
  for(const [a,b,line] of cues){
    if(a<last-.001||b<=a||!line.trim())throw Error('Bad caption interval '+JSON.stringify([a,b,line]));
    const safe=line.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    text+=vttTime(a)+' --> '+vttTime(b)+'\n'+safe+'\n\n';
    last=b;
  }
  return text;
}
// Split the original line into short, balanced cards. Minimize across
// the whole sentence so a stray final word never gets a card on its own.
function english(l:TimedDialogue):Cue[]{
  const w=l.words;
  if(!w.length)return [[l.t0,l.t1,l.text]];
  if(w.map(x=>x.text).join(' ')!==l.text)throw Error('Word timing differs from line '+l.i);
  const n=w.length,cost=Array<number>(n+1).fill(Infinity),cut=Array<number>(n);
  const cards=Array<string>(n);
  const start=(i:number)=>i===0?l.t0:i===n?l.t1:Math.max(l.t0,w[i].t0-.115);
  const phrase=(i:number,j:number)=>w.slice(i,j).map(a=>a.text).join(' ');
  const badBreak=(i:number)=>/\b(?:and|the|your|a|to|of|can|it|with|as|we|how|i|they|you|in|an|at|would|our|my|are|will|be|that)$/i.test(w[i-1].text);
  cost[n]=0;
  for(let i=n-1;i>=0;i--){
    for(let end=i+1;end<=n;end++){
      const all=phrase(i,end);
      if(all.length>72&&end>i+1)break;
      const length=start(end)-start(i);
      if(length<=0)continue;
      const tail=w[end-1].text;
      let local=cost[end]+.83+Math.max(0,1.12-length)**2*9+Math.max(0,length-3.95)**2*.72;
      if(end<n){
        local+=/[.?!…]["'”)]?$/.test(tail)?-.98:/[,;:]["'”)]?$/.test(tail)?-.55:badBreak(end)?1.97:.59;
        local-=Math.min(.73,Math.max(0,w[end].t0-w[end-1].t1)*1.72);
      }
      if(end<n&&/^[A-Z][a-z]/.test(tail)&&/^[A-Z][a-z]/.test(w[end].text))local+=.75;
      local+=Math.max(0,all.length/length-18)*.19;
      if(n>1&&i+1===end)local+=1.72;
      let wrapped=all,wrapCost=0;
      if(all.length>35){
        wrapCost=Infinity;
        for(let k=i+1;k<end;k++){
          const a=phrase(i,k),b=phrase(k,end);
          const penalty=.026*Math.abs(a.length-b.length)+.33*Math.max(0,Math.max(a.length,b.length)-36)**2
                       +(badBreak(k)?.667:0)-(/[.?!,]$/.test(w[k-1].text)?.334:0);
          if(penalty<wrapCost){wrapCost=penalty;wrapped=a+'\n'+b;}
        }
      }
      if(local+wrapCost<cost[i]){cost[i]=local+wrapCost;cut[i]=end;cards[i]=wrapped;}
    }
  }
  if(!Number.isFinite(cost[0]))throw Error('Cannot divide caption '+l.text);
  const out:Cue[]=[];
  for(let i=0;i<n;i=cut[i])out.push([round(start(i)),round(start(cut[i])),cards[i]]);
  return out;
}
function translated(lang:string,key:string,timing:SceneTiming):Cue[]{
  if(!timing.lines.length)return [];
  const file:SubFile=readJSON('public/show/subtitles/'+lang+'/'+key+'.json');
  if(file.clip!==key||file.lang!==lang)throw Error('Subtitle identity changed for '+key);
  const sub=indexSubs(file),out:Cue[]=[];
  for(const l of timing.lines){
    const s=sub.get(l.i);
    if(!s||s.en!==l.text||s.who!==l.speaker)throw Error('Stale translation '+lang+' '+key+' '+l.i);
    const timed=timeCards(s,l);
    for(let i=0;i<timed.length;i++){
      const card=timed[i];
      if(card.unmatched)throw Error('Unmatched translation '+lang+' '+key+' '+l.i);
      out.push([round(card.t0),round(timed[i+1]?.t0??l.t1),card.text]);
    }
  }
  return out;
}

type Aspect='landscape'|'portrait';
type Shot={id:string,first:number,last:number,in:number,out:number,framing:string,lead:string};
type Board={image:string,cols:number,rows:number,shots:Shot[]};
type Print={file:string,width:number,height:number,bytes:number,sha:string};
type Still=Print & {frame:number,thumb:string};
type Movie=Print & {poster:string,thumb:string,board?:Board,uhd?:Print,stills?:Still[]};

type Section='book'|'studio'|'curtain-call';
const farewell=curtainEdit(readJSON('public/show/timing/book-20.json'));
const folderFor=(section:Section,aspect:Aspect)=>section==='book'?aspect:section+'/'+aspect;

// Keep framing switches on the same performance. The silent curtain
// call depends on the edit and the cast. Solo studies depend on the rig.
function fullPrint(key:string,aspect:Aspect,section:Section,base:Record<string,unknown>):Print|undefined{
  const folder=folderFor(section,aspect);
  const file='uhd/'+folder+'/'+key+'.mp4';
  const report=join(root,'uhd','checks',folder,key+'.json');
  if(!existsSync(report)||!existsSync(join(root,file)))return;
  const p=readJSON(report);
  const [w,h]=aspect==='landscape'?[3840,2160]:[2160,3840];
  if(section==='curtain-call')farewell.verify(p);
  const hashes=section==='studio'?['rig_sha256','studio_sha256']:
    section==='curtain-call'?['pose_sha256','stage_sha256','marks_sha256','street_sha256']:
    ['pose_sha256','aac_sha256'];
  if(p.width!==w||p.height!==h||p.orientation!==aspect||p.scene!==key||
     p.frames!==base.frames||!!p.silent!==(section!=='book')||
     hashes.some(k=>!p[k]||p[k]!==base[k])||p.bytes!==statSync(join(root,file)).size)
    throw Error('Mismatched UHD master '+file);
  return {file,width:w,height:h,bytes:p.bytes,sha:p.mp4_sha256};
}
const prints=join(root,'checks','stills');
const sheets=existsSync(prints)?readdirSync(prints).sort():[];
function largeStills(key:string,aspect:Aspect,n:number):Still[]|undefined{
  const frames:Still[]=[];
  for(const entry of sheets){
    if(!entry.startsWith(key+'-')||!entry.endsWith('-'+aspect+'.json'))continue;
    const p=readJSON(join(prints,entry)),file='stills/'+entry.slice(0,-5)+'.png';
    if(!existsSync(join(root,file)))continue;
    const [w,h]=aspect==='landscape'?[3840,2160]:[2160,3840];
    if(p.scene!==key||!Number.isInteger(p.frame)||p.frame<0||p.frame>=n||
       p.width!==w||p.height!==h||!p.png_sha256)throw Error('Mismatched frame '+file);
    const thumb='posters/'+entry.slice(0,-5)+'-'+p.png_sha256.slice(0,10)+'-still.jpg';
    const target=join(root,thumb);
    if(!existsSync(target)){
      const size=aspect==='landscape'?'320:180':'180:320';
      execFileSync('ffmpeg',[...photoArgs,'-i',join(root,file),
        '-vf','scale='+size+':flags=lanczos,format=yuvj444p',
        '-frames:v','1','-q:v','2','-threads','1','-update','1',target+'.part.jpg']);
      renameSync(target+'.part.jpg',target);
    }
    frames.push({file,thumb,width:w,height:h,frame:p.frame,bytes:statSync(join(root,file)).size,sha:p.png_sha256});
  }
  return frames.length?frames:undefined;
}
function stageFiles(name:string,documentation:string){
  const file='stage/'+name+'.blend',list='stage/'+name+'.json',guide='stage/'+documentation+'.md';
  const report=join(root,'checks',documentation.toLowerCase()+'.json');
  if(!existsSync(report)||![file,list,guide].every(f=>existsSync(join(root,f))))return;
  const proof=readJSON(report);
  if(proof.blend.bytes!==statSync(join(root,file)).size||proof.json.bytes!==statSync(join(root,list)).size||
     proof.json.sha256!==digest(join(root,list)))
    throw Error('The Blender file and its index must travel together');
  return {file,list,guide,bytes:proof.blend.bytes,key:proof.json.sha256.slice(0,10)};
}
const apartment=stageFiles('Apartment','STAGE'),sendOff=stageFiles('Send-off','SEND-OFF');
const propFiles=stageFiles('Props','PROPS');
const propPage='stage/Props.html';
const props=propFiles&&existsSync(join(root,propPage))?{...propFiles,catalogue:propPage}:undefined;
const roomFiles=stageFiles('Rooms','ROOMS');
const roomPage='stage/Rooms.html';
const rooms=roomFiles&&existsSync(join(root,roomPage))?{...roomFiles,catalogue:roomPage}:undefined;
const edits=apartment?readJSON(join(root,apartment.list)).edits:undefined;
const exterior=sendOff?readJSON(join(root,sendOff.list)).edits:undefined;

function board(key:string,aspect:Aspect,frames:number,path:string,stem:string):Board|undefined{
  const last=key==='book-20',stage=last?sendOff:apartment;
  if(!last&&(!stage||!edits))return;
  const wide=aspect==='landscape';
  const script=last?exterior:edits;
  const shots:Shot[]=script?script[wide?'Landscape':'Portrait'].filter((s:Shot)=>s.id===key.slice(5)):farewell.shots;
  if(last&&(shots.length!==farewell.shots.length||shots.some((s,i)=>
    s.in!==farewell.shots[i].in||s.first!==s.in+1)))
    throw Error('The send-off timeline no longer follows the compiled picture edit');
  if(!shots.length||shots[shots.length-1].out!==frames||shots.some((s,i)=>
    s.in!==(i?shots[i-1].out:0)||s.out<=s.in||s.first-shots[0].first!==s.in||s.last+1-s.first!==s.out-s.in))
    throw Error('Shot list no longer matches '+key);
  const cols=Math.min(5,shots.length),rows=Math.ceil(shots.length/cols);
  const image=stem+'-cuts2-'+(stage?.key??'send-off')+'.jpg';
  const target=join(root,image);
  // Store one JPEG sheet per print. It works over file:// and there is
  // no video seeking or decoding when the viewer opens the shot list.
  if(!existsSync(target)){
    const picks=shots.map(s=>'eq(n,'+Math.floor((s.in+s.out-1)/2)+')').join('+');
    const size=wide?'352:198':'198:352';
    const filter="select='"+picks+"',scale="+size+":flags=lanczos:in_color_matrix=bt709:"+
      // Let the filter flush an incomplete row at EOF. Supplying a
      // shorter tile count leaves the unused chroma planes uninitialised.
      'out_color_matrix=bt601:out_range=pc,format=yuvj444p,tile='+cols+'x'+rows+':color=0x18191c';
    execFileSync('ffmpeg',[...photoArgs,'-i',path,'-map','0:v:0',
      '-frames:v','1','-vf',filter,'-q:v','2','-threads','1','-update','1',target+'.part.jpg']);
    renameSync(target+'.part.jpg',target);
  }
  return {image,cols,rows,shots};
}
function movie(key:string,aspect:Aspect,frames:number,second:number,section:Section='book'):Movie|undefined{
  const folder=folderFor(section,aspect);
  const proof=join(root,'checks',folder,key+'.json');
  const file=folder+'/'+key+'.mp4';
  const path=join(root,file);
  if(!existsSync(proof)||!existsSync(path))return;
  const p=readJSON(proof);
  if(section==='curtain-call')farewell.verify(p);
  if(p.frames!==frames||p.scene!==key||p.orientation!==aspect||!!p.silent!==(section!=='book')||p.bytes!==statSync(path).size)
    throw Error('Movie does not match the render report for '+file);
  const stem='posters/'+key+'-'+aspect+'-'+p.mp4_sha256.slice(0,8)+'-'+Math.round(second*30);
  const poster=stem+'.jpg',thumb=stem+'-small.jpg';
  for(const [size,dest] of [[0,poster],[aspect==='landscape'?288:162,thumb]] as const){
    if(existsSync(join(root,dest)))continue;
    // Grab the same source frame in each composition. An in-progress
    // encoder never supplies this frame because its path is private.
    const target=join(root,dest);
    execFileSync('ffmpeg',[...photoArgs,'-ss',String(Math.round(second*30)/30),'-i',path,
      '-map','0:v:0','-frames:v','1','-vf',(size?'scale='+size+':-2:flags=lanczos:':'scale=')+
      'in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc,format=yuvj444p',
      '-q:v',size?'3':'2','-threads','1','-update','1',target+'.part.jpg']);
    renameSync(target+'.part.jpg',target);
  }
  return {file,poster,thumb,width:p.width,height:p.height,bytes:p.bytes,sha:p.mp4_sha256,
    board:section==='studio'?undefined:board(key,aspect,frames,path,stem),
    uhd:fullPrint(key,aspect,section,p),
    stills:section==='studio'?undefined:largeStills(key,aspect,frames)};
}
const book=readdirSync('show/book');
const items=Object.keys(SCENE_FILMS).map(key=>{
  const id=key.slice(5),[number,side]=id.split('~');
  const name=book.find(f=>f.startsWith(number+'-'));
  if(!name)throw Error('Missing book text '+key);
  const text=read('show/book/'+name);
  const parent=text.match(/^title:\s*(.+)$/m)?.[1].trim();
  const question=[...text.matchAll(/^\? side ([\w-]+) "(.+)"\s*$/gm)].find(m=>m[1]===side);
  const title=side?question?.[2]:parent;
  if(!title||!parent)throw Error('Missing title for '+key);
  const data:SceneTiming=readJSON('public/show/timing/'+key+'.json');
  const pose=readJSON('out/june-felix/poses/'+key+'.json');
  const frames=Math.ceil(data.duration*30-1e-5);
  if(pose.n!==frames||pose.rate!==30||pose.id!==key||data.scratch)throw Error('Stale take '+key);
  const start=clock(pose.clock);
  const cues={en:data.lines.flatMap(english),ja:translated('ja',key,data),'zh-Hans':translated('zh-Hans',key,data)};
  for(const [lang,c] of Object.entries(cues)){
    // At the five interruptions the audio deliberately overlaps. Let
    // the interrupting speaker take the subtitle on the same frame.
    for(let i=1;i<c.length;i++)c[i-1][1]=Math.min(c[i-1][1],c[i][0]);
    if(c.length)write('captions/'+key+'.'+lang+'.vtt',captions(c));
  }
  const lines=data.lines.map(line=>({a:line.t0,b:line.t1,speaker:line.speaker,text:line.text}));
  const at=portraits[id]??data.duration*.46;
  if(!Number.isFinite(at)||at<0||at>=data.duration)throw Error('Poster selection exceeds '+id);
  const media={landscape:movie(key,'landscape',frames,at),portrait:movie(key,'portrait',frames,at)};
  return {key,id,number,title,parent,side:!!side,clock:start,frames,lines,cues,media};
});
const cinema=items.filter(i=>i.media.landscape||i.media.portrait);
const studies=[
  ['June',52,'June','A loose strand slips forward just as she recognises someone.'],
  ['Felix',583,'Felix','A moment of doubt gives way to a laugh.'],
  ['Okafor',112,'Mr Okafor','A quiet nod for the children next door.'],
  ['Ada',82,'Ada','She shifts her schoolbag and looks up, still half asleep.'],
] as const;
const extras=studies.flatMap(([name,frame,title,description])=>{
  const frames=660;
  const media={
    landscape:movie(name,'landscape',frames,frame/30,'studio'),
    portrait:movie(name,'portrait',frames,frame/30,'studio')
  };
  if(!media.landscape&&!media.portrait)return [];
  const rig=(folder:string,edition:string)=>[
    {file:folder+'performances/'+name+'.blend',label:'Acting clips',edition},
    {file:folder+name+'.blend',label:'Blender rig',edition},
    {file:folder+name+'.glb',label:'glTF',edition},
  ];
  const downloads=[
    ...rig('characters/detail/','Close-up'),
    ...rig('characters/','Standard'),
    {file:'characters/repertory/'+name+'.blend',label:'Studio rig',edition:'Portable'},
    {file:'characters/repertory/Performances.blend',label:'All 74 actions',edition:'Portable'},
    {file:'characters/repertory/REPERTORY.md',label:'Cast guide',edition:'Portable'},
    {file:'characters/'+name+'.png',label:'Portrait',edition:'Reference'},
    {file:'characters/CAST.md',label:'Rig guide',edition:'Reference'},
    {file:'characters/performances/ACTING.md',label:'Action guide',edition:'Reference'}
  ].filter(x=>existsSync(join(root,x.file))).map(x=>({...x,bytes:statSync(join(root,x.file)).size}));
  return [{id:name.toLowerCase(),label:'Character study',title,description,frames,lines:[],downloads,media}];
});
type Reel={file:string,aspect:Aspect,side:boolean,frames:number,bytes:number,source_sha256:string[]};
const reelIndex=join(root,'reels','index.json');
const printed:Reel[]=existsSync(reelIndex)?readJSON(reelIndex):[];
// A reel spans several prints. While a single chapter is being replaced,
// keep the previous cut off the download button until the next assembly.
const reels=printed.flatMap(r=>{
  const uhd=r.file.startsWith('uhd/');
  const expected=(uhd?'uhd/':'')+'reels/'+(r.side?'questions':'interludes')+'-'+r.aspect+'.mp4';
  if(!['landscape','portrait'].includes(r.aspect)||r.file!==expected)throw Error('Unknown reel '+r.file);
  const path=join(root,expected);
  const chapters=items.filter(m=>m.side===r.side);
  if(!existsSync(path)||statSync(path).size!==r.bytes||
     chapters.length!==r.source_sha256.length||
     r.frames!==chapters.reduce((n,m)=>n+m.frames,0)||
     !chapters.every((m,i)=>{
       const base=m.media[r.aspect],print=uhd?base?.uhd:base;
       return print&&print.sha===r.source_sha256[i];
     }))return [];
  return [{file:r.file,aspect:r.aspect,side:r.side,bytes:r.bytes,uhd}];
});
const sendMedia={
  landscape:movie('book-20','landscape',farewell.frames,39.98,'curtain-call'),
  portrait:movie('book-20','portrait',farewell.frames,39.98,'curtain-call')
};
const curtain=sendMedia.landscape||sendMedia.portrait?{
  id:'20',label:'Silent film',title:'Curtain call',frames:farewell.frames,lines:farewell.lines,media:sendMedia,
  score:curtainPreview(root),
  description:'Ada sets off for school. From the kitchen window, June and Felix wave her down the street.'
}:undefined;
// Link a comparison only when both cameras refer to the exact UHD
// prints under review. During a new render, leave the stills independent.
function registeredPlates(){
  const receipt=join(root,'checks/plates.json'),file='stage/Plates.html';
  if(!apartment||!sendOff||!curtain||!existsSync(receipt)||!existsSync(join(root,file)))return;
  const report=readJSON(receipt);
  if(report.page.sha256!==digest(join(root,file))||!report.sheets||
     report.sources.Apartment.edit!==digest(join(root,apartment.list))||
     report.sources['Send-off'].edit!==digest(join(root,sendOff.list))||
     report.stages.Apartment!==readJSON(join(root,'checks/stage.json')).blend.sha256||
     report.stages['Send-off']!==readJSON(join(root,'checks/send-off.json')).blend.sha256)return;
  const films:{id:string,media:Record<Aspect,Movie|undefined>}[]=[...items,curtain];
  for(const camera of ['landscape','portrait'] as const){
    const plates=report.views[camera];
    let index=0;
    for(const m of films){
      const print=m.media[camera];
      if(!print?.board||!print.uhd||report.prints[camera+'/'+m.id]!==print.uhd.sha)return;
      const prefix:string='plates/'+camera+'/book-'+m.id+'/';
      const sheet=prefix+'shots.jpg',thumbnail=join(root,'stage',sheet);
      if(!existsSync(thumbnail)||digest(thumbnail)!==report.sheets[sheet]?.sha256)return;
      for(const [i,shot] of print.board.shots.entries()){
        const p=plates[index++],stem=prefix+String(i+1).padStart(2,'0');
        if(!p||p.id!==m.id||p.number!==i+1||p.frame!==Math.floor((shot.in+shot.out-1)/2)||
           p.stage!==shot.first+p.frame-shot.in||p.plate!==stem+'.png'||p.film!==stem+'.jpg'||
           p.thumb?.file!==sheet)return;
        for(const path of [p.plate,p.film]){
          const full=join(root,'stage',path);
          if(!existsSync(full)||statSync(full).size!==report.images[path]?.bytes)return;
        }
      }
    }
    if(index!==plates.length)return;
  }
  return file;
}
const plates=registeredPlates();
function outsidePage(){
  const page='stage/Outside.html',studios=join(root,'checks/outside.json');
  const log=join(root,'checks/outside-photos.json');
  if(!sendOff||!existsSync(studios)||!existsSync(log)||!existsSync(join(root,page)))return;
  const proof=readJSON(log),pair=readJSON(studios);
  const list=join(root,'stage/Outside.json');
  if(proof.key!==digest(studios)||!existsSync(list)||proof.index.sha256!==digest(list)||
     pair.source!==readJSON(join(root,'checks/send-off.json')).blend.sha256||
     proof.page.sha256!==digest(join(root,page)))return;
  for(const path of Object.keys(pair.files)){
    const f=join(root,'stage',path);
    if(!existsSync(f)||statSync(f).size!==pair.files[path].bytes)return;
  }
  if(Object.keys(proof.images).length!==64||!Object.keys(proof.images).every(p=>{
    const image=join(root,'stage',p);
    return existsSync(image)&&digest(image)===proof.images[p];
  }))return;
  return page;
}
const outside=outsidePage();
// Both cameras share the edit. Keep the same detail selected if a
// viewer switches between the landscape and portrait performances.
const galleries:Record<string,ReturnType<typeof setLinks>>={};
for(const m of [...items,...(curtain?[curtain]:[])]){
  const board=m.media.landscape?.board??m.media.portrait?.board;
  galleries[m.id]=setLinks(m.id,board?.shots.map(s=>s.in));
}
for(const m of extras)galleries[m.id]=setLinks(m.id);
const homeProof=join(root,'checks/home.json');
if(existsSync(homeProof)){
  const shots=readJSON(homeProof).stage.shots;
  galleries.home=setLinks('home',shots.map((s:{first:number})=>s.first-1));
}
const meta={items,extras,reels,apartment,curtain,sendOff,props,rooms,plates,outside,galleries};
write('programme.json',JSON.stringify(meta,null,2)+'\n');
if((cinema.length||curtain||extras.length)&&existsSync(home+'/screening.html')){
  const safe=JSON.stringify({...meta,items:cinema}).replaceAll('<','\\u003c');
  const page=read(home+'/screening.html')
    .replace('/*STYLE*/',()=>read(home+'/screening.css'))
    .replace('/*PROGRAMME*/',()=>safe)
    .replace('/*UI*/',()=>read(home+'/screening.js'));
  write('index.html',page);
}
console.log(cinema.length,'interludes available,',items.length,'in catalogue.');
console.log(items.reduce((n,i)=>n+i.lines.length,0),'timed lines across',items.filter(i=>i.lines.length).length,'spoken scenes.');
