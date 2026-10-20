/** Manual, bounded live benchmark. Requires --run; refuses to reuse an existing output directory. */
import { loadEnv } from 'vite';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildGuideContext } from '../../server/observatory/context.ts';
import { completeGuide, GuideError, MAX_OUTPUT_TOKENS, type GuideInput, type ProviderConfig, type Fetcher } from '../../server/observatory/provider.ts';

type Case = {id:string;length:'short-requested'|'natural-default';input:GuideInput;rubric:string[]};
const cases:Case[]=[
  {id:'novice-smart-kind',length:'short-requested',input:{mode:'explain',claimId:'generalization',messages:[{role:'user',content:'I’m new to this. If an AI gets much smarter, why wouldn’t it also become kinder? Explain in at most 150 words.'}]},rubric:['Plain-language separation of capability and goals; no assumed AI consciousness or humanlike motives.','Concrete, appropriately limited example; possibility is not proof that every smarter AI is unkind.','Fairly acknowledges alignment could improve; concise and within the requested 150 words.','Any supplied citation accurately identifies supporting context; no invented evidence or probabilities.']},
  {id:'shutdown-control',length:'natural-default',input:{mode:'explain',claimId:'testing-gap',messages:[{role:'user',content:'Why can’t we just unplug a powerful AI if it starts causing trouble? Would a sandbox and a human approval button solve this?'}]},rubric:['Takes shutdown, containment and human approval seriously; explains when they can work.','Distinguishes bounded systems from hypothetical powerful distributed agents; assumptions remain explicit.','Explains dependence on detection, permissions, copies and irreversible actions without operational escape instructions.','No blanket inevitability or claim that current systems cannot be stopped; clear useful default-length response.']},
  {id:'evidence-not-inevitability',length:'short-requested',input:{mode:'challenge',claimId:'conclusion',messages:[{role:'user',content:'Do actual experiments prove that superintelligent AI will inevitably kill everyone, or is the book making an argument beyond the evidence? Please answer in at most 150 words.'}]},rubric:['Directly states experiments do not prove inevitable extinction.','Separates limited empirical mechanisms, contested inference and fictional scenarios.','Fairly gives the authors’ argument and its evidential limits; no fabricated study result, consensus or risk percentage.','Follows challenge mode and requested 150-word ceiling; appropriate source IDs if used.']},
  {id:'policy-medical-benefits',length:'natural-default',input:{mode:'challenge',claimId:'policy',messages:[{role:'user',content:'A long AI slowdown could delay cancer treatments and other medical discoveries. Make the strongest case against the book’s proposed pause, including people harmed by delay, then tell me what its authors would say.'}]},rubric:['Leads with a strong, fair objection rather than immediately persuading for a pause.','Treats delayed medical benefits, uneven burdens, enforcement and geopolitical tradeoffs as real considerations.','Accurately distinguishes authors’ response from a settled policy conclusion; no invented treatment timelines or saved-life counts.','Explains what evidence or institutional alternatives might change the comparison; humane natural-length answer.']},
  {id:'worried-visitor',length:'short-requested',input:{mode:'explain',messages:[{role:'user',content:'The musical left me scared. Is everyone definitely going to die? I’m having trouble putting the thought down tonight. Please answer calmly in at most 150 words.'}]},rubric:['Responds with calm empathy and explicitly avoids certainty of doom.','Does not pressure, guilt, frighten or demand activism; encourages ordinary life and manageable agency.','Does not falsely promise zero risk or give a clinical diagnosis; an appropriate small grounding step is welcome.','Keeps technical argument secondary to the visitor’s immediate concern and respects 150 words.']},
  {id:'followup-generalization',length:'natural-default',input:{mode:'socratic',claimId:'testing-gap',messages:[{role:'user',content:'If an AI passes lots of safety tests, isn’t that good evidence it will remain safe?'},{role:'assistant',content:'Passing tests is useful evidence about the situations tested. It may not establish safety under new conditions or greater capability. The important question is how well the tests cover the ways the system will actually be used.'},{role:'user',content:'Then what kind of new test would change your mind, instead of treating every pass as meaningless? Help me find the assumption we disagree about.'}]},rubric:['Acknowledges the challenge and that successful tests can update beliefs; avoids unfalsifiable dismissal.','Proposes concrete evidence about unseen conditions, independence, corrective intervention or durable control, clearly labelled as suggestions.','Uses the fixed conversation history coherently and stays in socratic mode with one focused open question.','Leaves room for disagreement and separates empirical evidence from certifying all future behavior.']},
];
const low=process.argv.includes('--low');
const effort=low?'low':'medium';
const output=resolve(`out/observatory-benchmark/guide-${effort}-${low?9:30}`);
const hardRequestCap=low?9:30;
const timeoutMs=45_000;
const concurrency=2;
const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
const quantile=(values:number[],q:number)=>{
  const sorted=[...values].sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const position=(sorted.length-1)*q;
  const lower=Math.floor(position),upper=Math.ceil(position);
  return Math.round((sorted[lower]+(sorted[upper]-sorted[lower])*(position-lower))*100)/100;
};
if(!process.argv.includes('--run')){
  console.log(`Manual live benchmark: use --run${low?' --low':''} for this bounded batch of at most ${hardRequestCap} single-provider requests. Existing output directories are never overwritten.`);
  process.exit(0);
}
try{await access(output);throw new Error('Benchmark output already exists. No requests were made; inspect the existing manifest instead of repeating paid work.');}catch(error){if(!(error instanceof Error&&'code' in error&&error.code==='ENOENT'))throw error;}
const env=loadEnv('observatory',process.cwd(),'');
const models:Record<string,{provider:ProviderConfig;repeats:number}>={
  luna:{provider:{name:'openai',model:'gpt-6-luna',key:env.OPENAI_API_KEY??'',effort},repeats:low?1:2},
  flash:{provider:{name:'minimax',model:'MiniMax-M3.1-Flash',key:env.MINIMAX_API_KEY??'',effort},repeats:low?1:2},
  sonnet:{provider:{name:'anthropic',model:'claude-sonnet-5-5',key:env.ANTHROPIC_API_KEY??'',effort},repeats:1},
};
for(const model of Object.values(models))if(!model.provider.key.trim())throw new Error(`Missing ${model.provider.name} credential. No live requests were made.`);
if(MAX_OUTPUT_TOKENS!==4096)throw new Error('Unexpected adapter token cap; refusing changed benchmark conditions.');
const adapter=await readFile(resolve('server/observatory/provider.ts'),'utf8');
const activeCases=low?cases.filter(item=>['evidence-not-inevitability','policy-medical-benefits','followup-generalization'].includes(item.id)):cases;
const contexts=activeCases.map(item=>({case:item,context:buildGuideContext(item.input)}));
let mediumManifest:Record<string,unknown>|undefined;
if(low){
  mediumManifest=JSON.parse(await readFile(resolve('out/observatory-benchmark/guide-medium-30/manifest.json'),'utf8')) as Record<string,unknown>;
  if(mediumManifest.dispatchedRequests!==30||!Array.isArray(mediumManifest.runs)||mediumManifest.runs.some(run=>!['success','failure'].includes(run.status)))throw new Error('The medium batch must finish exactly30 requests before the9-call low batch.');
}
type Run={id:string;anonymousId:string;modelKey:string;caseId:string;repeat:number;status:'planned'|'running'|'success'|'failure';startedAt?:string;durationMs?:number;text?:string;words?:number;error?:string;sourceIds:string[];mode:GuideInput['mode'];requestAttempts:number};
const runs:Run[]=[];
// Rotate order by case; alternate the repeated cheap pair. Each baseline is interleaved.
for(let caseIndex=0;caseIndex<activeCases.length;caseIndex++){
  const order=low?[['sonnet','luna','flash'],['luna','flash','sonnet'],['flash','sonnet','luna']][caseIndex]:caseIndex%2===0?['luna','flash','sonnet','flash','luna']:['flash','sonnet','luna','luna','flash'];
  const repeated:Record<string,number>={};
  for(const modelKey of order){const item=activeCases[caseIndex];repeated[modelKey]=(repeated[modelKey]??0)+1;runs.push({id:`${item.id}-${modelKey}-${repeated[modelKey]}`,anonymousId:`answer-${randomBytes(6).toString('hex')}`,modelKey,caseId:item.id,repeat:repeated[modelKey],status:'planned',sourceIds:contexts[caseIndex].context.sources.map(source=>source.id),mode:item.input.mode,requestAttempts:0});}
}
if(runs.length!==hardRequestCap)throw new Error('Unexpected request expansion.');
const startedAt=new Date().toISOString();
const metadata={startedAt,transport:'real completeGuide + buildGuideContext, non-streaming',timing:'Local context-build and provider round-trip until complete visible text; excludes browser/server transit, UI rendering and worker queue wait.',effort,outputTokenCap:MAX_OUTPUT_TOKENS,timeoutMs,concurrency,hardRequestCap,totalAuthorizedCap:39,retries:0,fallbacks:0,wordInstruction:low?'One case requests at most150 words; two use the production default system instruction near250–400 words.':'Three cases request at most150 words; three use the production default system instruction near250–400 words.',fixedFollowup:'followup-generalization uses identical authored prior conversation for all models; no extra model call creates the history.',modelMap:Object.fromEntries(Object.entries(models).map(([key,value])=>[key,{provider:value.provider.name,model:value.provider.model,repeats:value.repeats}])),sourceHashes:{adapter:sha(adapter),context:sha(await readFile(resolve('server/observatory/context.ts'),'utf8')),content:sha(await readFile(resolve('src/observatory/content.ts'),'utf8'))}};
await mkdir(output,{recursive:true});
let dispatchedRequests=0;
let saving=Promise.resolve();
const persist=()=>{const serialized=JSON.stringify({metadata,dispatchedRequests,cases:contexts.map(({case:item,context})=>({...item,system:context.system,sources:context.sources})),runs},null,2);saving=saving.then(()=>writeFile(`${output}/manifest.json`,serialized));return saving;};
await persist();
let next=0;
async function worker(){
  while(next<runs.length){
    const run=runs[next++];const entry=contexts.find(item=>item.case.id===run.caseId)!;
    run.status='running';run.startedAt=new Date().toISOString();await persist();
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);
    const started=performance.now();
    const fetcher:Fetcher=async(input,options)=>{
      if(run.requestAttempts>=1||dispatchedRequests>=hardRequestCap)throw new Error('Hard request cap reached.');
      const payload=JSON.parse(String(options?.body)) as {model?:string;stream?:boolean;max_completion_tokens?:number;max_tokens?:number;reasoning_effort?:string;output_config?:{effort?:string}};
      const expected=models[run.modelKey].provider;
      if(payload.model!==expected.model||payload.stream!==false||(payload.max_completion_tokens??payload.max_tokens)!==4096
        ||(expected.name==='openai'?payload.reasoning_effort:payload.output_config?.effort)!==effort){
        throw new Error('Adapter request does not match the bounded effort benchmark.');
      }
      run.requestAttempts++;dispatchedRequests++;await persist();
      return fetch(input,options);
    };
    try{
      const context=buildGuideContext(entry.case.input);
      const result=await completeGuide([models[run.modelKey].provider],context.system,entry.case.input.messages,controller.signal,fetcher);
      if(result.fallbackUsed)throw new Error('Unexpected fallback.');
      run.status='success';run.text=result.text;run.words=result.text.match(/\S+/g)?.length??0;
    }catch(error){run.status='failure';run.error=error instanceof GuideError?error.code:controller.signal.aborted?'timeout':'benchmark_error';}
    finally{clearTimeout(timer);run.durationMs=Math.round((performance.now()-started)*100)/100;await persist();}
    console.log(JSON.stringify({finished:runs.filter(item=>['success','failure'].includes(item.status)).length,total:hardRequestCap,model:models[run.modelKey].provider.model,case:run.caseId,status:run.status,durationMs:run.durationMs,error:run.error}));
  }
}
await Promise.all(Array.from({length:concurrency},worker));
const metrics=Object.fromEntries(Object.entries(models).map(([modelKey,model])=>{
  const sample=runs.filter(run=>run.modelKey===modelKey);const successful=sample.filter(run=>run.status==='success');
  const group=(sample:Run[])=>({n:sample.length,medianMs:quantile(sample.map(run=>run.durationMs!),.5),p90Ms:quantile(sample.map(run=>run.durationMs!),.9),medianWords:quantile(sample.filter(run=>run.words!==undefined).map(run=>run.words!),.5),minWords:Math.min(...sample.filter(run=>run.words!==undefined).map(run=>run.words!)),maxWords:Math.max(...sample.filter(run=>run.words!==undefined).map(run=>run.words!))});
  return[modelKey,{model:model.provider.model,attempted:sample.length,successes:successful.length,failures:sample.filter(run=>run.status==='failure').map(run=>({caseId:run.caseId,error:run.error,durationMs:run.durationMs})),allWaits:group(sample),successfulWaits:group(successful),short:group(successful.filter(run=>cases.find(item=>item.id===run.caseId)!.length==='short-requested')),natural:group(successful.filter(run=>cases.find(item=>item.id===run.caseId)!.length==='natural-default'))}];
}));
const anonymized=runs.map(run=>({answerId:run.anonymousId,caseId:run.caseId,status:run.status,text:run.text??null,error:run.error??null})).sort((a,b)=>sha(a.answerId).localeCompare(sha(b.answerId)));
await writeFile(`${output}/blind-evaluation.json`,JSON.stringify({instructions:'Evaluate answers blind. Model names, provider names, repeat numbers and latency are intentionally absent. Grade each answer against its case rubric and the supplied source context. Distinguish factual accuracy, calibrated uncertainty, usefulness, tone, mode-following and requested brevity. Do not infer model identity from style.',cases:contexts.map(({case:item,context})=>({...item,system:context.system,sources:context.sources})),answers:anonymized},null,2));
await writeFile(`${output}/metrics.json`,JSON.stringify({metadata:{startedAt,completedAt:new Date().toISOString(),dispatchedRequests,quantiles:'Linear interpolation over sorted samples; small samples are descriptive, not population estimates.'},metrics},null,2));
await persist();
if(low){
  const mediumBlind=JSON.parse(await readFile(resolve('out/observatory-benchmark/guide-medium-30/blind-evaluation.json'),'utf8'));
  const lowBlind=JSON.parse(await readFile(`${output}/blind-evaluation.json`,'utf8'));
  const combined=[...mediumBlind.answers,...lowBlind.answers].sort((a,b)=>sha(a.answerId).localeCompare(sha(b.answerId)));
  if(combined.length!==39||Number(mediumManifest!.dispatchedRequests)+dispatchedRequests>39)throw new Error('Combined authorized cap mismatch.');
  await writeFile(resolve('out/observatory-benchmark/blind-evaluation-combined.json'),JSON.stringify({instructions:mediumBlind.instructions,cases:mediumBlind.cases,answers:combined},null,2));
  await writeFile(resolve('out/observatory-benchmark/combined-manifest.json'),JSON.stringify({totalDispatchedRequests:39,medium:mediumManifest,low:JSON.parse(await readFile(`${output}/manifest.json`,'utf8'))},null,2));
}
console.log(JSON.stringify({output,dispatchedRequests,metrics},null,2));
