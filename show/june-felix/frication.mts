// Vowels that run into F or V. The strong part of “every” used to
// arrive through four frames of teeth on lip. The acoustic peak and
// falling edge are measured on the voice. Contact is the chosen
// exposure within one frame of the edge. All offsets are in 30 fps
// frames from the uncut voice clip, independent of the edit.
import { readFileSync } from 'node:fs';
import type { SceneInfo } from '../../src/show/stage/look.ts';
import { lipKeysOf } from '../../src/cinema/look/toy/lipsync.ts';

function read(){
  const [header,...rows]=readFileSync(new URL('./frication.tsv',import.meta.url),'utf8')
    .trimEnd().split(/\r?\n/);
  if(header!=='id\tclip\tword\tkey\tpeak\tedge\tcontact'||!rows.length)
    throw Error('Missing vowel to F/V notes');
  const seen=new Set<string>();
  return rows.map(row=>{
    const [id,clip,word,k,p,e,c,...extra]=row.split('\t');
    const key=Number(k),peak=Number(p),edge=Number(e),contact=Number(c);
    const token=id+'/'+clip+'/'+k;
    if(!id||!/^[a-f0-9]{16}$/.test(clip)||!word||!k||!p||!e||!c||extra.length||
       ![key,peak,edge,contact].every(Number.isFinite)||Math.abs(peak-key)>2||
       peak>=edge||peak>=contact||Math.abs(contact-edge)>1||seen.has(token))
      throw Error('Invalid F/V timing: '+row);
    seen.add(token);
    return {book:'book-'+id,source:'show/voice/'+clip+'.mp3',word,key,contact};
  });
}
const notes=read();

type Frame={faces:Map<string,number>,row:number[]};
export function approachTeeth(scene:SceneInfo,samples:Frame[]){
  const {id,side,lines}=scene.timing;
  const book=id+(side?'~'+side:'');
  for(const note of notes){
    if(note.book!==book)continue;
    const line=lines.find(l=>l.clip===note.source);
    if(!line)continue; // A different recording needs new acoustic marks.
    const base=line.t0*30,role=line.speaker,hit=Math.round(base+note.contact);
    const {lips}=lipKeysOf(scene,role);
    const teeth=lips.filter(k=>k.shape==='FV'&&Math.abs(k.t0*30-base-note.key)<.02);
    const label=book+' '+role+' “'+note.word+'” at '+hit;
    if(teeth.length!==1||!line.words.some(w=>w.text.includes(note.word)))
      throw Error('No matching F/V in '+label);
    function at(i:number){
      const pose=samples[i],jaw=pose?.faces.get(role);
      if(jaw===undefined)throw Error('Missing pose in '+label);
      return {row:pose.row,close:jaw+1,tuck:jaw+5};
    }
    // Keep the vowel's own jaw, stress and corner changes. Only the
    // roll of the lower lip starts later. Never interrupt a full seal.
    for(let i=hit-4;i<hit;i++){
      const {row,close,tuck}=at(i);
      if(row[close]>=.85)continue;
      const rise=Math.exp(-.5*((i-hit+1)/.94)**2);
      row[tuck]=Math.min(row[tuck],.04+.29*rise);
    }
    // The two closest sounds in “Evolution” are three frames apart.
    // Carry the V one frame further if moving its start would leave
    // a single-frame flash. Keep all longer releases where they were.
    const first=at(hit),last=at(hit+1);
    if(first.row[first.close]>=.85||first.row[first.tuck]<=.68||last.row[last.close]>=.85)
      throw Error('No room for F/V in '+label);
    if(last.row[last.tuck]<=.68)last.row[last.tuck]=.811;
  }
}
