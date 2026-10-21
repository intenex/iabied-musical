import test from 'node:test';
import assert from 'node:assert/strict';
import {readGuideStream,type GuideEvent} from './guide-stream.ts';
const meta={type:'meta',provider:'fixture',model:'fixture',fallbackUsed:false,sources:[]};
const enc=new TextEncoder();
function response(text:string,fragment=7){const bytes=enc.encode(text);return new Response(new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=fragment)c.enqueue(bytes.slice(i,i+fragment));c.close();}}),{headers:{'content-type':'application/x-ndjson'}});}
test('NDJSON preserves split UTF-8 and incremental text before completion',async()=>{
 let controller!:ReadableStreamDefaultController<Uint8Array>;const seen:GuideEvent[]=[];
 const res=new Response(new ReadableStream({start(c){controller=c;}}),{headers:{'content-type':'application/x-ndjson'}});
 const reading=readGuideStream(res,e=>seen.push(e));
 controller.enqueue(enc.encode(JSON.stringify(meta)+'\n'+JSON.stringify({type:'delta',text:'Hello'})+'\n'));
 await new Promise(r=>setTimeout(r,0));assert.ok(seen.some(e=>e.type==='delta'));assert.ok(!seen.some(e=>e.type==='done'));
 controller.enqueue(enc.encode('{"type":"done"}\n'));controller.close();await reading;
 const unicode:GuideEvent[]=[];await readGuideStream(response([meta,{type:'delta',text:'未来 💡'},{type:'done'}].map(v=>JSON.stringify(v)).join('\r\n'),1),e=>unicode.push(e));
 assert.deepEqual(unicode[1],{type:'delta',text:'未来 💡'});
});
test('an interrupted or invalid stream never silently counts as a complete answer',async()=>{
 for(const events of [[meta,{type:'delta',text:'Partial'}],[{type:'delta',text:'No metadata'}],[meta,{type:'delta',text:'Partial'},{type:'error',error:'Stopped'}]])await assert.rejects(readGuideStream(response(events.map(e=>JSON.stringify(e)).join('\n')),()=>{}));
});
test('client rejects oversized visible output and accepts the earlier JSON transport',async()=>{
 await assert.rejects(readGuideStream(response([meta,{type:'delta',text:'a'.repeat(16001)},{type:'done'}].map(e=>JSON.stringify(e)).join('\n')),()=>{}));
 const seen:GuideEvent[]=[];await readGuideStream(Response.json({text:'An answer',provider:'fixture',model:'fixture',sources:[]}),e=>seen.push(e));assert.deepEqual(seen.at(-1),{type:'done'});
});
test('legacy success and HTTP error JSON enforce byte bounds while reading and cancel oversized sources',async()=>{
 for(const status of [200,503]) {
  let cancelled=false,reads=0;
  const res=new Response(new ReadableStream<Uint8Array>({pull(c){reads++;c.enqueue(enc.encode(' '.repeat(65536)));},cancel(){cancelled=true;}},{highWaterMark:0}),{status,headers:{'content-type':'application/json'}});
  await assert.rejects(readGuideStream(res,()=>{}),/transport limit/);
  assert.equal(cancelled,true);assert.equal(reads,5);
 }
});
test('bounded JSON validates legacy objects and preserves safe HTTP error messages',async()=>{
 for(const value of [null,[],{text:3}])await assert.rejects(readGuideStream(Response.json(value),()=>{}),/unreadable answer/);
 await assert.rejects(readGuideStream(Response.json({error:'Enter the private access code.'},{status:401}),()=>{}),/Enter the private access code/);
 const events:GuideEvent[]=[];await readGuideStream(Response.json({text:'Answer',provider:{unsafe:true},model:99,sources:[]}),e=>events.push(e));
 assert.deepEqual(events[0],{type:'meta',provider:'AI',model:'',fallbackUsed:false,sources:[]});
});
