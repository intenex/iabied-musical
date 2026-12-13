/**
 * Optional in-context screening. The ordinary site, release catalogue and
 * production build never import this development server. Only the spoken
 * film lookup changes, in memory, for this process.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { SCENE_FILMS } from '../../src/show/scene-films.ts';

const options=process.argv.slice(2);
const folder=resolve(options[0]??'out/june-felix');
const port=Number(options[1]??5196);
if(options.length>2||options[0]?.startsWith('-')||!Number.isInteger(port)||port<1024||port>65535)
  throw Error('Usage: tsx show/june-felix/local.mts [output-folder] [port]');
const origin='http://127.0.0.1:'+port;
type Print={source:string,size:number};
type Versions={landscape:string;portrait?:string};
const urls=new Map<string,Print>();
const local:Record<string,Versions>=Object.create(null);
function master(id:string,aspect:'landscape'|'portrait'){
  const source=resolve(folder,aspect,id+'.mp4');
  const proof=resolve(folder,'checks',aspect,id+'.json');
  if(!existsSync(source)||!existsSync(proof))return;
  const meta=JSON.parse(readFileSync(proof,'utf8'));
  const size=statSync(source).size;
  if(meta.scene!==id||meta.orientation!==aspect||meta.bytes!==size||!/^[a-f0-9]{64}$/.test(meta.mp4_sha256))
    throw Error('Mismatched or missing proof for '+source);
  const url='/__book/'+meta.mp4_sha256.slice(0,16)+'/'+aspect+'/'+id+'.mp4';
  urls.set(url,{source,size});
  return url;
}
for(const id of Object.keys(SCENE_FILMS)){
  const wide=master(id,'landscape'),portrait=master(id,'portrait');
  if(wide||portrait)local[id]={landscape:wide??portrait!,portrait};
}
if(!urls.size)throw Error('No completed June and Felix films in '+folder);

// Seekable progressive MP4. The URL selects one of the known prints and
// is never interpreted as a filesystem path.
function serve(print:Print,req:IncomingMessage,res:ServerResponse){
  if(req.method!=='HEAD'&&req.method!=='GET'){
    res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;
  }
  const {source,size}=print;
  res.setHeader('Content-Type','video/mp4');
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
console.log(urls.size,'local prints for',Object.keys(local).length,'scenes');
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
