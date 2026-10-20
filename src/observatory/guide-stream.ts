export type GuideSource = {id:string;title:string;locator?:string;url?:string;claimId?:string;objectionId?:string;researchId?:string};
export type GuideEvent =
  | {type:'status';message:string}
  | {type:'meta';provider:string;model:string;fallbackUsed:boolean;sources:GuideSource[]}
  | {type:'delta';text:string}
  | {type:'done'};

const MAX_TRANSPORT_BYTES=256*1024;
async function readBoundedJSON(response:Response):Promise<unknown> {
  const reader=response.body?.getReader();
  if(!reader)throw new Error('The connection opened without a readable answer.');
  const decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
  try {
    while(true) {
      const chunk=await reader.read();if(chunk.done)break;
      bytes+=chunk.value.byteLength;if(bytes>MAX_TRANSPORT_BYTES)throw new Error('The response exceeded this room’s transport limit.');
      text+=decoder.decode(chunk.value,{stream:true});
    }
    text+=decoder.decode();return JSON.parse(text) as unknown;
  } catch(error) {
    await reader.cancel().catch(()=>undefined);
    if(error instanceof SyntaxError||error instanceof TypeError)throw new Error('The guide returned an unreadable response.');
    throw error;
  }
  finally {reader.releaseLock();}
}
const isRecord=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value);

/** Transport framing only; provider errors never become HTML or executable content. */
export async function readGuideStream(response:Response,onEvent:(event:GuideEvent)=>void) {
  if (!response.ok) {
    const payload=await readBoundedJSON(response);
    throw new Error(isRecord(payload)&&typeof payload.error==='string'?payload.error.slice(0,2000):'The guide couldn’t connect. Your question is still here.');
  }
  // Older development servers and saved-answer fixtures retain a bounded JSON path.
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) {
    const payload=await readBoundedJSON(response);
    if(!isRecord(payload)||typeof payload.text!=='string'||!payload.text.trim()||payload.text.length>16000)throw new Error('The guide returned an unreadable answer.');
    onEvent({type:'meta',provider:typeof payload.provider==='string'?payload.provider.slice(0,80):'AI',model:typeof payload.model==='string'?payload.model.slice(0,200):'',fallbackUsed:payload.fallbackUsed===true,sources:validSources(payload.sources)});
    onEvent({type:'delta',text:payload.text});onEvent({type:'done'});return;
  }
  const reader=response.body?.getReader();
  if(!reader)throw new Error('The connection opened without a readable answer.');
  const decoder=new TextDecoder('utf-8',{fatal:true});let pending='',bytes=0,characters=0,meta=false,done=false;
  function consume(line:string) {
    if(!line.trim())return;
    if(done)throw new Error('The guide sent data after finishing.');
    const event=JSON.parse(line);
    if(event.type==='error')throw new Error(typeof event.error==='string'?event.error:'The connection stopped before the answer finished.');
    if(event.type==='status'&&typeof event.message==='string')onEvent({type:'status',message:event.message.slice(0,200)});
    else if(event.type==='meta'&&!meta&&typeof event.provider==='string'&&typeof event.model==='string') {
      meta=true;onEvent({type:'meta',provider:event.provider.slice(0,80),model:event.model.slice(0,200),fallbackUsed:event.fallbackUsed===true,sources:validSources(event.sources)});
    } else if(event.type==='delta'&&meta&&typeof event.text==='string') {
      characters+=event.text.length;if(characters>16000)throw new Error('The answer exceeded this room’s length limit.');
      onEvent({type:'delta',text:event.text});
    } else if(event.type==='done'&&meta&&characters>0) {done=true;onEvent({type:'done'});}
    else throw new Error('The guide sent an unreadable response.');
  }
  try {
    while(true) {
      const chunk=await reader.read();if(chunk.done)break;
      bytes+=chunk.value.byteLength;if(bytes>MAX_TRANSPORT_BYTES)throw new Error('The response exceeded this room’s transport limit.');
      pending+=decoder.decode(chunk.value,{stream:true});
      let newline:number;while((newline=pending.indexOf('\n'))!==-1){consume(pending.slice(0,newline));pending=pending.slice(newline+1);}
      if(pending.length>64*1024)throw new Error('The guide sent an oversized response segment.');
    }
    pending+=decoder.decode();if(pending.trim())consume(pending);
    if(!done)throw new Error('The connection stopped before the answer finished.');
  } catch(error) {await reader.cancel().catch(()=>undefined);throw error;}
  finally{reader.releaseLock();}
}
function validSources(value:unknown):GuideSource[] {
  if(!Array.isArray(value))return[];
  return value.slice(0,40).flatMap(s=>s&&typeof s.id==='string'&&typeof s.title==='string'?[{
    id:s.id.slice(0,120),title:s.title.slice(0,500),
    ...Object.fromEntries(['locator','url','claimId','objectionId','researchId'].flatMap(k=>typeof s[k]==='string'?[[k,s[k].slice(0,2000)]]:[])),
  }]:[]);
}
