// A local rehearsal of the bows against the already timed book cue.
// Keep the scored prints independent from the silent masters and catalogue.
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {curtainEdit} from './picture.mts';

type View='landscape'|'portrait';
type Print={file:string;sha:string;bytes:number;width:number;height:number};
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const hash=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');

export function curtainPreview(root:string){
  const path=join(root,'checks','curtain-preview.json');
  if(!existsSync(path))return;
  const data=read(path);
  const script='public/show/timing/book-20.json';
  const edit=curtainEdit(read(script));
  if(data.scene!=='book-20'||data.frames!==edit.frames||data.timing!==hash(script)||
     data.audio!==hash('public/show/audio/book-20.m4a'))
    throw Error('The local curtain preview and the finale cue differ');
  function take(view:View,uhd:boolean):Print{
    const base=uhd?'uhd/':'';
    const file=base+'curtain-call/preview/'+view+'.mp4';
    const old=read(join(root,base,'checks','curtain-call',view,'book-20.json'));
    edit.verify(old);
    const proof=data.files[file];
    const copy=lstatSync(join(root,file));
    if(!proof||proof.camera!==view||proof.source!==old.mp4_sha256||
       proof.video_packets!==edit.frames||proof.audio_packets<=0||
       proof.width!==old.width||proof.height!==old.height||
       !/^[a-f0-9]{64}$/.test(proof.mp4_sha256)||!copy.isFile()||proof.bytes!==copy.size)
      throw Error('Unmatched local curtain preview '+file);
    return {file,sha:proof.mp4_sha256,width:proof.width,height:proof.height,bytes:copy.size};
  }
  // The 4K prints are optional: curtain_preview.py --hd scores the HD pair alone.
  const uhd=Object.keys(data.files).some(f=>f.startsWith('uhd/'));
  const pair=(view:View)=>({hd:take(view,false),...(uhd&&{uhd:take(view,true)})});
  return {landscape:pair('landscape'),portrait:pair('portrait')};
}
