/**
 * Optional in-context screening. The ordinary site, release catalogue and
 * production build never import this development server. Only the book
 * film lookup changes, in memory, for this process.
 */
import { createReadStream, existsSync, lstatSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { curtainPreview } from './curtain/preview.mts';
import { SCENE_FILMS } from '../../src/show/scene-films.ts';

const options=process.argv.slice(2);
function flag(name:string){
  const i=options.indexOf(name);
  if(i<0)return false;
  options.splice(i,1);
  return true;
}
const adaptive=flag('--adaptive'),curtain=flag('--curtain'),review=flag('--review');
const uhd=flag('--uhd');
if([adaptive,review,uhd].filter(Boolean).length>1)
  throw Error('Choose one of --review for 720p, --adaptive for HLS or --uhd for 4K');
const folder=resolve(options[0]??'out/june-felix');
const port=Number(options[1]??5196);
if(options.length>2||options[0]?.startsWith('-')||!Number.isInteger(port)||port<1024||port>65535)
  throw Error('Usage: tsx show/june-felix/local.mts [output-folder] [port] [--adaptive | --review | --uhd] [--curtain]');
const origin='http://127.0.0.1:'+port;
type Print={source:string,size:number,mime:string};
type Versions={landscape:string;portrait?:string};
const urls=new Map<string,Print>();
const revisions=new Map<string,string>();
const local:Record<string,Versions>=Object.create(null);
// Only register the finite list of checked package members. The player
// resolves every relative playlist or fragment URL under this same prefix.
type Package = {
  scene:string; orientation:string; master_sha256:string; revision:string;
  files:Record<string,{bytes:number;sha256:string}>;
};
function stream(id:string,aspect:'landscape'|'portrait',hash:string){
  const file=resolve(folder,'checks/adaptive',aspect,id+'.json');
  if(!existsSync(file))return;
  const info:Package=JSON.parse(readFileSync(file,'utf8'));
  if(info.scene!==id||info.orientation!==aspect||info.master_sha256!==hash||
     !/^jf-[0-9a-f]{12}$/.test(info.revision)||!info.files['master.m3u8'])
    throw Error('Unmatched HLS package in '+file);
  if(revisions.has(id)&&revisions.get(id)!==info.revision)
    throw Error('Different versions of the two cameras for '+id);
  revisions.set(id,info.revision);
  const base='/__book/'+id+'/'+info.revision+'/'+aspect+'/';
  for(const [key,entry] of Object.entries(info.files)){
    if(!/^(?:master\.m3u8|v(?:1080|720|480|360)\/(?:index\.m3u8|init_[0-3]\.mp4|seg_\d{3}\.m4s))$/.test(key))
      throw Error('Unknown package member in '+file);
    const source=resolve(folder,'adaptive',id,info.revision,aspect,key);
    const stat=lstatSync(source);
    if(!stat.isFile()||stat.size!==entry.bytes)throw Error('Incomplete local file '+source);
    const mime=key.endsWith('.m3u8')?'application/vnd.apple.mpegurl':
               key.endsWith('.m4s')?'video/iso.segment':'video/mp4';
    urls.set(base+key,{source,size:stat.size,mime});
  }
  return base+'master.m3u8';
}
function master(id:string,aspect:'landscape'|'portrait'){
  const root=uhd?resolve(folder,'uhd'):folder;
  const source=resolve(root,aspect,id+'.mp4');
  const proof=resolve(root,'checks',aspect,id+'.json');
  if(!existsSync(source)||!existsSync(proof))return;
  const meta=JSON.parse(readFileSync(proof,'utf8'));
  const size=statSync(source).size;
  if(meta.scene!==id||meta.orientation!==aspect||meta.bytes!==size||!/^[a-f0-9]{64}$/.test(meta.mp4_sha256))
    throw Error('Mismatched or missing proof for '+source);
  if(uhd&&(meta.width!==(aspect==='portrait'?2160:3840)||meta.height!==(aspect==='portrait'?3840:2160)))
    throw Error('Expected a 4K print in '+source);
  if(adaptive)return stream(id,aspect,meta.mp4_sha256);
  const url='/__book/'+meta.mp4_sha256.slice(0,16)+'/'+aspect+'/'+id+'.mp4';
  urls.set(url,{source,size,mime:'video/mp4'});
  return url;
}
if(review){
  const cuts=resolve(folder,'cuts-720p');
  console.log('Preparing the checkout films with the original book audio…');
  const script=['-B','show/june-felix/review_show.py','--output',cuts,...(curtain?['--curtain']:[])];
  const data:Record<string,Record<string,string>>=JSON.parse(
    execFileSync(process.env.PYTHON||'python3',script,{encoding:'utf8',stdio:['ignore','pipe','inherit']}));
  function chapter(id:string,view:'landscape'|'portrait'){
    const hash=data[id]?.[view];
    if(!hash||!/^[0-9a-f]{64}$/.test(hash))throw Error('Missing chapter for '+id+' '+view);
    const source=resolve(cuts,view,id+'.mp4');
    const file=lstatSync(source);
    if(!file.isFile())throw Error('Missing cut in '+source);
    const url='/__book/'+hash.slice(0,16)+'/'+view+'/'+id+'.mp4';
    urls.set(url,{source,size:file.size,mime:'video/mp4'});
    return url;
  }
  for(const id of [...Object.keys(SCENE_FILMS),...(curtain?['book-20']:[])]){
    local[id]={landscape:chapter(id,'landscape'),
               portrait:data[id]?.portrait?chapter(id,'portrait'):undefined};
  }
}else{
  for(const id of Object.keys(SCENE_FILMS)){
    const wide=master(id,'landscape'),portrait=master(id,'portrait');
    if(wide||portrait)local[id]={landscape:wide??portrait!,portrait};
  }
}
if(curtain&&!review){
  const score=curtainPreview(folder);
  if(!score)throw Error('Prepare the optional local cut with curtain_preview.py first');
  function finale(print:{file:string;sha:string;bytes:number}){
    const url='/__book/'+print.sha.slice(0,16)+'/curtain-call.mp4';
    urls.set(url,{source:resolve(folder,print.file),size:print.bytes,mime:'video/mp4'});
    return url;
  }
  const size=uhd?'uhd':'hd';
  const bows=(view:'landscape'|'portrait')=>{
    const print=score[view][size];
    if(!print)throw Error('No scored 4K curtain call here: run curtain_preview.py without --hd');
    // Allow older screening folders with just a scored MP4. Prefer the
    // adaptive copies when present, under the same checks as the scenes.
    return (adaptive && stream('book-20',view,print.sha)) || finale(print);
  };
  local['book-20']={landscape:bows('landscape'),portrait:bows('portrait')};
}
if(!urls.size)throw Error('No completed June and Felix films in '+folder);

// Seekable MP4, playlists and fMP4 segments. The URL selects one of the known prints and
// is never interpreted as a filesystem path.
function serve(print:Print,req:IncomingMessage,res:ServerResponse){
  if(req.method!=='HEAD'&&req.method!=='GET'){
    res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;
  }
  const {source,size}=print;
  res.setHeader('Content-Type',print.mime);
  res.setHeader('Accept-Ranges','bytes');
  res.setHeader('Cache-Control','private, no-store');
  let start=0,end=size-1;
  if(req.headers.range){
    const r=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range.trim());
    if(r&&r[1]){
      start=Number(r[1]);
      if(r[2])end=Math.min(end,Number(r[2]));
    }else if(r&&r[2]){
      start=Math.max(0,size-Number(r[2]));
    }else start=size;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<start||start>=size){
      res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;
    }
    res.statusCode=206;
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  }
  res.setHeader('Content-Length',end-start+1);
  if(req.method==='HEAD'){res.end();return;}
  const stream=createReadStream(source,{start,end});
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
}

const book:Plugin={
  name:'june-felix-local-screening',
  apply:'serve',
  enforce:'pre',
  load(id){
    if(id.split('?')[0]!==resolve('src/show/scene-films.ts'))return;
    return [
      'export const SCENE_FILMS='+JSON.stringify(SCENE_FILMS)+';',
      'const prints=new Map(Object.entries('+JSON.stringify(local)+'));',
      'export const sceneFilm=(id)=>prints.get(id);',
      'export const refreshSceneFilms=async()=>{};',
    ].join('\n');
  },
  transformIndexHtml: {order:'pre',handler:html=>html.replaceAll('%SITE_ORIGIN%',origin)},
  configureServer(server){
    server.middlewares.use((req,res,next)=>{
      const url=(req.url??'').split('?')[0];
      if(!url.startsWith('/__book/'))return next();
      const print=urls.get(url);
      if(!print){res.statusCode=404;res.end();return;}
      serve(print,req,res);
    });
  }
};
const server=await createServer({
  configFile:false,envDir:false,
  plugins:[book,react()],
  define:{__SITE_ORIGIN__:JSON.stringify(origin)},
  cacheDir:'out/june-felix/.vite-local',
  server:{host:'127.0.0.1',port,strictPort:true,cors:false,
          watch:{ignored:['**/out/**']}}
});
await server.listen();
const total=Object.keys(local).length;
console.log(urls.size,adaptive?(curtain?'local HLS and finale files for':'local HLS files for'):'local prints for',total,total===1?'scene':'scenes');
console.log(origin+'/show/'+Object.keys(local)[0]);
console.log('Stop the local screening with Ctrl+C.');
let closing=false;
async function close(){
  if(closing)return;
  closing=true;
  await server.close();
}
process.on('SIGINT',close);
process.on('SIGTERM',close);
