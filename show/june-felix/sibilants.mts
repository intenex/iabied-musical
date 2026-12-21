// Audible frication on the isolated voice track, in frames from the
// recording's in point. A keyed S may have two distinct streams of air
// ("congratulations"), while a false start may have no lip key at all.
import { readFileSync } from 'node:fs';
import type { SceneInfo } from '../../src/show/stage/look.ts';
import { lipKeysOf } from '../../src/cinema/look/toy/lipsync.ts';

function notes() {
  const [header,...rows]=readFileSync(new URL('./sibilants.tsv',import.meta.url),'utf8')
    .trimEnd().split(/\r?\n/);
  if(header!=='id\tclip\tword\tsound\tkey\tfirst\tlast'||!rows.length)
    throw Error('Missing or invalid sibilant notes');
  const previous=new Map<string,number>();
  return rows.map(row=>{
    const [id,clip,word,sound,from,a,b,...extra]=row.split('\t');
    const key=from==='-'?undefined:Number(from),first=Number(a),last=Number(b);
    const take=id+'/'+clip;
    if(!id||!/^[a-f0-9]{16}$/.test(clip)||!word||extra.length||
       !/^(S[HMBPFV]?|[FV]SP?|CH)$/.test(sound)||!from||!a||!b||
       (key!==undefined&&(!Number.isFinite(key)||Math.abs(key-first)>10))||
       !Number.isFinite(first)||!Number.isFinite(last)||first<(previous.get(take)??0)||
       last-first<.5||last-first>10)throw Error('Invalid sibilant: '+row);
    previous.set(take,last);
    return {book:'book-'+id,source:'show/voice/'+clip+'.mp3',word,sound,key,first,last};
  });
}
const recorded=notes();

export function sibilants(scene:SceneInfo,role:string){
  const {id,side,lines}=scene.timing;
  const {lips}=lipKeysOf(scene,role);
  const book=id+(side?'~'+side:'');
  return recorded.flatMap(note=>{
    if(note.book!==book)return [];
    const line=lines.find(l=>l.speaker===role&&l.clip===note.source);
    if(!line)return [];
    const {key,sound,word}=note;
    const base=line.t0*30,first=base+note.first,last=base+note.last;
    const rounded=sound==='CH'||sound==='SH';
    const keys=key===undefined?[]:lips.filter(k=>k.shape===(rounded?'CH':'S')&&
      Math.abs(k.t0*30-base-key)<.015);
    if((key!==undefined&&keys.length!==1)||last>line.t1*30+.01||
       !line.words.some(w=>w.text.includes(word)))
      throw Error('Review the sibilant on “'+word+'” in '+book+' '+line.clip);
    return [{key:keys[0],sound,rounded,first,last}];
  });
}
