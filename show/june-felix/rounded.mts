// The two marks are the rounded part of an initial W and the vowel
// that follows it, heard on the isolated take. All times in the file
// are in frames from the start of that recording, including the lip
// key used to identify the word. A preparation can start before zero.
import { readFileSync } from 'node:fs';
import type { SceneInfo } from '../../src/show/stage/look.ts';
import { lipKeysOf } from '../../src/cinema/look/toy/lipsync.ts';

function read(){
  const [header,...rows]=readFileSync(new URL('./round-marks.tsv',import.meta.url),'utf8')
    .trimEnd().split(/\r?\n/);
  if(header!=='id\tclip\tword\tkey\trounded\tvowel'||!rows.length)
    throw Error('Missing or invalid W notes');
  const previous=new Map<string,number>();
  return rows.map(row=>{
    const [id,clip,word,k,a,b,...extra]=row.split('\t');
    const key=Number(k),rounded=Number(a),vowel=Number(b),take=id+'/'+clip;
    if(!id||!/^[a-f0-9]{16}$/.test(clip)||!word||extra.length||!k||!a||!b||
       ![key,rounded,vowel].every(Number.isFinite)||Math.abs(key-rounded)>10||
       rounded<(previous.get(take)??0)||vowel-rounded<.6||vowel-rounded>6)
      throw Error('Invalid W timing: '+row);
    previous.set(take,vowel);
    return {book:'book-'+id,source:'show/voice/'+clip+'.mp3',word,key,rounded,vowel};
  });
}
const marks=read();

export function roundedOnsets(scene:SceneInfo,roles:string[]){
  const {id,side,lines}=scene.timing;
  const book=id+(side?'~'+side:'');
  return marks.flatMap(note=>{
    if(note.book!==book)return [];
    const line=lines.find(l=>l.clip===note.source);
    if(!line)return [];  // A new recording gets its own marks.
    const {lips}=lipKeysOf(scene,line.speaker);
    const base=30*line.t0,actor=roles.indexOf(line.speaker);
    const keys=lips.filter(k=>k.shape==='W'&&Math.abs(k.t0*30-base-note.key)<.015);
    const following=lips.find(k=>k.vowel&&k.wd===keys[0]?.wd);
    if(actor<0||keys.length!==1||!following||keys[0].wd===undefined||
       !line.words.some(w=>w.text.includes(note.word))||base+note.vowel>30*line.t1)
      throw Error('Review the W on “'+note.word+'” in '+book+' '+line.clip);
    const front=following.shape==='I'||following.shape==='E';
    return [[actor,base+note.rounded,base+note.vowel,front?1:0]];
  });
}
