/** Original, local attention-only language model. All prefixes learn their actual next
 * word using the same causal attention/analytic-gradient engine as the pair loom. */
import {createSequenceModel,createSequenceTraining,sequenceForward,sequenceMetrics,sequenceRouteWrite,trainSequenceChunk,type SequenceConfig,type SequenceExample,type SequenceIntervention,type SequenceModel,type SequenceRoute,type SequenceTraining} from './sequence-model.ts';

export const AT_VOCAB=['<start>','<end>','the','key','bird','near','red','blue','green','opens','sings','.'] as const;
export const AT_START=0,AT_END=1;
export const AT_CONFIG:SequenceConfig=Object.freeze({vocab:AT_VOCAB.length,dim:12,maxLength:10,layers:2});
export const AT_LIMITS=Object.freeze({steps:800,perCall:10,generation:9});

/** No open text or subword tokenizer: words and punctuation in this declared vocabulary. */
export function attentionTextEncode(text:string):number[]{
  if(!/^[a-z .]*$/.test(text))throw Error('Use the declared lower-case classroom words and full stops.');
  const tokens=(text.match(/[a-z]+|\./g)??[]).map(word=>{const id=AT_VOCAB.indexOf(word as typeof AT_VOCAB[number]);if(id<0)throw Error(`“${word}” is outside this classroom vocabulary.`);return id;});
  if(tokens.length+1>AT_CONFIG.maxLength)throw Error('This classroom model accepts at most nine text tokens.');
  return [AT_START,...tokens];
}
export function attentionTextDecode(tokens:readonly number[]):string{
  if(tokens.some(id=>!Number.isInteger(id)||id<0||id>=AT_VOCAB.length))throw Error('Use known classroom token IDs.');
  return tokens.filter(id=>id!==AT_START&&id!==AT_END).map(id=>AT_VOCAB[id]).join(' ').replace(/ \./g,'.');
}
type SubjectPrompt={text:string;tokens:number[];target:number;split:'training'|'heldout'};
const training:string[]=[],heldout:string[]=[],prompts:SubjectPrompt[]=[];
// Hold out both subjects together: their suffix is identical, and all words occur in training.
for(const color of ['red','blue','green'])for(const distractor of ['key','bird'])for(const subject of ['key','bird']){
  const text=`the ${subject} near the ${color} ${distractor}`,action=subject==='key'?'opens':'sings';
  const split=(color==='blue'&&distractor==='key')||(color==='green'&&distractor==='bird')?'heldout':'training';
  (split==='training'?training:heldout).push(`${text} ${action} .`);
  prompts.push({text,tokens:attentionTextEncode(text),target:AT_VOCAB.indexOf(action),split});
}
export const AT_CORPUS:Readonly<{training:readonly string[];heldout:readonly string[]}>=Object.freeze({training:Object.freeze(training),heldout:Object.freeze(heldout)});
for(const prompt of prompts){Object.freeze(prompt.tokens);Object.freeze(prompt);}
export const AT_SUBJECT_PROMPTS:readonly SubjectPrompt[]=Object.freeze(prompts);
export function attentionTextExamples(sentences:readonly string[]):SequenceExample[]{
  return sentences.flatMap(sentence=>{const ids=[...attentionTextEncode(sentence),AT_END];return ids.slice(1).map((target,position)=>({tokens:ids.slice(0,position+1),target,source:2,keySource:2,family:'text-prefix' as const}));});
}
function fixedExamples(sentences:readonly string[]){const examples=attentionTextExamples(sentences);for(const example of examples){Object.freeze(example.tokens);Object.freeze(example);}return Object.freeze(examples);}
export const AT_DATA=Object.freeze({training:fixedExamples(AT_CORPUS.training),heldout:fixedExamples(AT_CORPUS.heldout)});
const subjectExamples=AT_SUBJECT_PROMPTS.filter(prompt=>prompt.split==='heldout').map(prompt=>({tokens:prompt.tokens,target:prompt.target,source:2,keySource:2,family:'text-prefix' as const}));

export function createAttentionTextModel(seed=73){return createSequenceModel(seed,AT_CONFIG);}
export function createAttentionTextTraining(seed=73){return createSequenceTraining(seed,AT_DATA.training,AT_CONFIG);}
/** The wrapper supplies training data; held-out examples cannot enter through UI arguments.
 * At most ten updates per chunk and 800 over the state lifetime. Caller yields between chunks. */
export function trainAttentionTextChunk(state:SequenceTraining,requested=10,shouldStop:()=>boolean=()=>false){
  if(state.training!==AT_DATA.training)throw Error('Attention text training must use the declared training split.');
  const count=Math.min(AT_LIMITS.perCall,AT_LIMITS.steps-state.steps,Math.max(0,Math.floor(Number.isFinite(requested)?requested:0)));
  if(count<=0)return {ran:0,steps:state.steps,ms:0};
  return trainSequenceChunk(state,count,shouldStop);
}
export function attentionTextForward(model:SequenceModel,tokens:readonly number[],intervention:SequenceIntervention={}){return sequenceForward(model,tokens,intervention);}
/** Measurement never changes weights, optimizer state, or sampling state. Subject accuracy
 * isolates the earlier-noun decision on four withheld whole sentences. */
export function attentionTextMetrics(model:SequenceModel){return {training:sequenceMetrics(model,AT_DATA.training),heldout:sequenceMetrics(model,AT_DATA.heldout),subjects:sequenceMetrics(model,subjectExamples)};}

/** Pure greedy decoding. No answer key, target lookup, retraining, or forced end token. */
export function attentionTextGenerate(model:SequenceModel,tokens:readonly number[]){
  const trace=attentionTextForward(model,tokens);
  const priorEnd=tokens.includes(AT_END),limit=tokens.length-1>=AT_LIMITS.generation;
  if(priorEnd||limit)return {token:null,probability:0,trace,tokens:[...tokens],ended:true,reason:priorEnd?'end-token' as const:'length-limit' as const};
  const token=trace.prediction,next=[...tokens,token],ended=token===AT_END||token===AT_START||next.length-1>=AT_LIMITS.generation;
  return {token,probability:trace.final[token],trace,tokens:next,ended,reason:token===AT_END?'end-token' as const:token===AT_START?'start-marker' as const:ended?'length-limit' as const:'continue' as const};
}
/** Erase a weighted value summand while retaining attention coefficients. The comparison
 * erases an earlier FINAL-block route: with no later block it cannot reach final readout.
 * This disclosed control tests locality, not a claim that another word is unimportant. */
export function attentionTextProbe(model:SequenceModel,tokens:readonly number[],route:SequenceRoute){
  if(tokens.length<2)throw Error('Choose a prefix with at least two positions for an independent control.');
  if(route.row!==tokens.length-1)throw Error('Inspect a route into the final query position.');
  const clean=attentionTextForward(model,tokens),erased=attentionTextForward(model,tokens,{eraseRoute:route});
  const controlRoute={layer:model.config.layers-1,row:0,source:0};
  const control=attentionTextForward(model,tokens,{eraseRoute:controlRoute}),write=sequenceRouteWrite(model,clean,route);
  return {clean,erased,control,write,controlRoute};
}
