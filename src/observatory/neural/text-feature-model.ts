/** A separate, locally fitted SAE on a frozen copy of the actual attention text
 * model. No synthetic activation generator, feature labels or answer-key routing. */
import {AT_CONFIG,AT_DATA,attentionTextDecode} from './attention-text-model.ts';
import {sequenceForward,type SequenceModel,type SequenceTrace} from './sequence-model.ts';

export const TEXT_FEATURE_DIM=12;
export const TEXT_FEATURE_LATENTS=18;
export const TEXT_FEATURE_LIMITS=Object.freeze({steps:1200,perCall:10,rate:.015,lambda:.004,activityEpsilon:1e-6});
const ENC=0,ENC_BIAS=216,DEC=234,DEC_BIAS=450;
export const TEXT_FEATURE_PARAMETERS=462;
export type TextFeatureDictionary=Float64Array;
export type TextFeatureExample=Readonly<{key:string;tokens:readonly number[];text:string;residual:readonly number[];split:'fit'|'new'}>;
export type TextFeatureSnapshot=Readonly<{model:SequenceModel;modelUpdates:number;fit:readonly TextFeatureExample[];check:readonly TextFeatureExample[];center:readonly number[];scale:number;overlap:number}>;
export type TextFeatureRun=Readonly<{dictionary:TextFeatureDictionary;steps:number;m:Float64Array;v:Float64Array}>;

function validVector(values:ArrayLike<number>,length:number,label:string){if(values.length!==length||Array.from(values).some(x=>!Number.isFinite(x)))throw Error(`Text features: invalid ${label}.`);}
function validDictionary(dictionary:TextFeatureDictionary){validVector(dictionary,TEXT_FEATURE_PARAMETERS,'dictionary');}
function finalVector(trace:SequenceTrace){return Array.from(trace.residual.slice(-TEXT_FEATURE_DIM));}
const keyFor=(tokens:readonly number[])=>tokens.join(',');
function prefixText(tokens:readonly number[]){return attentionTextDecode(tokens)||'〈start〉';}

/** Clone parameters AND metadata. Forward/patching never trains this caller-owned
 * snapshot. Freezing the object does not pretend typed-array elements are frozen. */
export function captureTextFeatureSnapshot(source:SequenceModel,modelUpdates:number):TextFeatureSnapshot{
  if(source.config.dim!==AT_CONFIG.dim||source.config.vocab!==AT_CONFIG.vocab||source.config.layers!==AT_CONFIG.layers||source.config.maxLength!==AT_CONFIG.maxLength)throw Error('Text features require the declared attention text model.');
  if(!Number.isInteger(modelUpdates)||modelUpdates<0)throw Error('Text features require a nonnegative update count.');
  const expectedWeights=AT_CONFIG.vocab*AT_CONFIG.dim*2+AT_CONFIG.maxLength*AT_CONFIG.dim+AT_CONFIG.layers*4*AT_CONFIG.dim**2;
  validVector(source.weights,expectedWeights,'language-model weights');
  const specs=source.specs.map(spec=>Object.freeze({...spec}));
  const model:SequenceModel={config:Object.freeze({...source.config}),weights:source.weights.slice(),specs,index:Object.fromEntries(specs.map(spec=>[spec.name,spec])),seed:source.seed};
  Object.freeze(model.index);Object.freeze(model.specs);Object.freeze(model);
  const make=(tokens:readonly number[],split:'fit'|'new'):TextFeatureExample=>Object.freeze({key:keyFor(tokens),tokens:Object.freeze([...tokens]),text:prefixText(tokens),residual:Object.freeze(finalVector(sequenceForward(model,tokens))),split});
  // Equal input prefixes have equal activations even when next targets differ.
  // Fit once per unique input; discard ALL check prefixes seen during fitting.
  const fitMap=new Map<string,TextFeatureExample>();
  for(const example of AT_DATA.training){const key=keyFor(example.tokens);if(!fitMap.has(key))fitMap.set(key,make(example.tokens,'fit'));}
  const checkMap=new Map<string,TextFeatureExample>(),overlapping=new Set<string>();
  for(const example of AT_DATA.heldout){const key=keyFor(example.tokens);if(fitMap.has(key)){overlapping.add(key);continue;}if(!checkMap.has(key))checkMap.set(key,make(example.tokens,'new'));}
  const fit=Object.freeze([...fitMap.values()]),check=Object.freeze([...checkMap.values()]);
  const center=Object.freeze(Array.from({length:TEXT_FEATURE_DIM},(_,k)=>fit.reduce((sum,example)=>sum+example.residual[k],0)/fit.length));
  const scale=Math.max(1e-6,Math.sqrt(fit.reduce((sum,example)=>sum+example.residual.reduce((s,x,k)=>s+(x-center[k])**2,0),0)/(fit.length*TEXT_FEATURE_DIM)));
  return Object.freeze({model,modelUpdates,fit,check,center,scale,overlap:overlapping.size});
}
export function textFeatureNormalize(snapshot:TextFeatureSnapshot,residual:readonly number[]){validVector(residual,TEXT_FEATURE_DIM,'residual');return residual.map((x,k)=>(x-snapshot.center[k])/snapshot.scale);}
export function textFeatureInput(snapshot:TextFeatureSnapshot,tokens:readonly number[]){const key=keyFor(tokens);return [...snapshot.fit,...snapshot.check].find(example=>example.key===key)??{key,tokens:[...tokens],text:prefixText(tokens),residual:finalVector(sequenceForward(snapshot.model,tokens)),split:'new' as const};}

export function createTextFeatureDictionary(seed=181):TextFeatureDictionary{
  let state=seed>>>0;const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const dictionary=new Float64Array(TEXT_FEATURE_PARAMETERS);
  for(let j=0;j<TEXT_FEATURE_LATENTS;j++){
    const direction=Array.from({length:TEXT_FEATURE_DIM},()=>random()*2-1),norm=Math.hypot(...direction);
    for(let k=0;k<TEXT_FEATURE_DIM;k++){dictionary[DEC+j*TEXT_FEATURE_DIM+k]=direction[k]/norm;dictionary[ENC+j*TEXT_FEATURE_DIM+k]=.2*direction[k]/norm;}
    dictionary[ENC_BIAS+j]=.02;
  }
  return dictionary;
}
export function createTextFeatureRun():TextFeatureRun{return {dictionary:createTextFeatureDictionary(),steps:0,m:new Float64Array(TEXT_FEATURE_PARAMETERS),v:new Float64Array(TEXT_FEATURE_PARAMETERS)};}

/** Unnormalized decoder columns are allowed here so the analytic objective can
 * be finite-differenced. Unit-column projection happens only after an update. */
export function textFeatureForward(dictionary:TextFeatureDictionary,input:readonly number[]){
  validDictionary(dictionary);validVector(input,TEXT_FEATURE_DIM,'SAE input');
  const pre=Array.from({length:TEXT_FEATURE_LATENTS},(_,j)=>dictionary[ENC_BIAS+j]+input.reduce((sum,x,k)=>sum+x*dictionary[ENC+j*TEXT_FEATURE_DIM+k],0));
  const strengths=pre.map(x=>Math.max(0,x));
  const reconstructed=Array.from({length:TEXT_FEATURE_DIM},(_,k)=>dictionary[DEC_BIAS+k]+strengths.reduce((sum,z,j)=>sum+z*dictionary[DEC+j*TEXT_FEATURE_DIM+k],0));
  return {pre,strengths,reconstructed};
}
/** L = mean_examples[mean_coordinates((xhat-x)^2) + lambda sum_j z_j]. */
export function textFeatureGradient(dictionary:TextFeatureDictionary,inputs:readonly (readonly number[])[],lambda=TEXT_FEATURE_LIMITS.lambda){
  validDictionary(dictionary);
  if(!inputs.length||inputs.length>100||!Number.isFinite(lambda)||lambda<0)throw Error('Text features require a bounded nonempty batch and nonnegative penalty.');
  const gradient=new Float64Array(TEXT_FEATURE_PARAMETERS);let mse=0,l1=0,active=0;
  for(const input of inputs){
    const forward=textFeatureForward(dictionary,input),error=forward.reconstructed.map((x,k)=>2*(x-input[k])/(TEXT_FEATURE_DIM*inputs.length));
    mse+=forward.reconstructed.reduce((sum,x,k)=>sum+(x-input[k])**2,0)/(TEXT_FEATURE_DIM*inputs.length);
    l1+=forward.strengths.reduce((sum,z)=>sum+z,0)/inputs.length;
    active+=forward.strengths.filter(z=>z>TEXT_FEATURE_LIMITS.activityEpsilon).length/inputs.length;
    for(let k=0;k<TEXT_FEATURE_DIM;k++)gradient[DEC_BIAS+k]+=error[k];
    for(let j=0;j<TEXT_FEATURE_LATENTS;j++){
      for(let k=0;k<TEXT_FEATURE_DIM;k++)gradient[DEC+j*TEXT_FEATURE_DIM+k]+=error[k]*forward.strengths[j];
      const dz=forward.pre[j]>0?error.reduce((sum,e,k)=>sum+e*dictionary[DEC+j*TEXT_FEATURE_DIM+k],0)+lambda/inputs.length:0;
      gradient[ENC_BIAS+j]+=dz;
      for(let k=0;k<TEXT_FEATURE_DIM;k++)gradient[ENC+j*TEXT_FEATURE_DIM+k]+=dz*input[k];
    }
  }
  const loss=mse+lambda*l1;
  if(!Number.isFinite(loss)||Array.from(gradient).some(x=>!Number.isFinite(x)))throw Error('Text-feature training stopped at a nonfinite calculation.');
  return {gradient,mse,l1,active,loss};
}

/** Deterministic full-batch Adam. New arrays per call; snapshot and old run remain
 * untouched. At most ten updates/call and 1,200 updates per microscope reset. */
export function stepTextFeatureTraining(run:TextFeatureRun,snapshot:TextFeatureSnapshot,requested=10,shouldStop:()=>boolean=()=>false):TextFeatureRun{
  const count=Math.min(TEXT_FEATURE_LIMITS.perCall,TEXT_FEATURE_LIMITS.steps-run.steps,Math.max(0,Math.floor(Number.isFinite(requested)?requested:0)));
  if(count<=0||shouldStop())return run;
  const dictionary=run.dictionary.slice(),m=run.m.slice(),v=run.v.slice(),inputs=snapshot.fit.map(example=>textFeatureNormalize(snapshot,example.residual));let steps=run.steps;
  for(let update=0;update<count;update++){
    if(shouldStop())break;
    const {gradient}=textFeatureGradient(dictionary,inputs),norm=Math.hypot(...gradient),clip=Math.min(1,1/Math.max(norm,1e-30));steps++;
    for(let p=0;p<dictionary.length;p++){
      const g=gradient[p]*clip;m[p]=.9*m[p]+.1*g;v[p]=.999*v[p]+.001*g*g;
      dictionary[p]-=TEXT_FEATURE_LIMITS.rate*(m[p]/(1-.9**steps))/(Math.sqrt(v[p]/(1-.999**steps))+1e-8);
    }
    for(let j=0;j<TEXT_FEATURE_LATENTS;j++){
      const offset=DEC+j*TEXT_FEATURE_DIM,norm=Math.hypot(...dictionary.slice(offset,offset+TEXT_FEATURE_DIM));
      if(norm<1e-12||!Number.isFinite(norm))throw Error('Text-feature decoder could not be normalized. Reset the microscope.');
      for(let k=0;k<TEXT_FEATURE_DIM;k++)dictionary[offset+k]/=norm;
    }
    validDictionary(dictionary);
  }
  return steps===run.steps?run:{dictionary,m,v,steps};
}

export function textFeatureFitMetrics(snapshot:TextFeatureSnapshot,dictionary:TextFeatureDictionary){
  const inputs=snapshot.fit.map(example=>textFeatureNormalize(snapshot,example.residual)),result=textFeatureGradient(dictionary,inputs);
  return {loss:result.loss,mse:result.mse,rmse:snapshot.scale*Math.sqrt(result.mse),active:result.active};
}
/** KL(P_original || P_changed), using stable log probabilities from real forwards. */
export function textFeatureOutputChange(original:SequenceTrace,changed:SequenceTrace){
  if(original.tokens.length!==changed.tokens.length||original.final.length!==changed.final.length)throw Error('Compare the same prefix and vocabulary.');
  const offset=original.logProbabilities.length-original.final.length;
  return {kl:Math.max(0,original.final.reduce((sum,p,k)=>sum+(p===0?0:p*(original.logProbabilities[offset+k]-changed.logProbabilities[offset+k])),0)),tv:.5*original.final.reduce((sum,p,k)=>sum+Math.abs(p-changed.final[k]),0)};
}

/** All three outputs use the same frozen learned model. Reconstruction inserts
 * hhat; erasure inserts h-strength*z_j*D_j*scale, preserving h-hhat exactly. */
export function textFeatureProbe(snapshot:TextFeatureSnapshot,dictionary:TextFeatureDictionary,tokens:readonly number[],feature:number,strength=1){
  if(!Number.isInteger(feature)||feature<0||feature>=TEXT_FEATURE_LATENTS||!Number.isFinite(strength)||strength<0||strength>1)throw Error('Choose an existing piece and an erasure strength from zero to one.');
  const original=sequenceForward(snapshot.model,tokens),residual=finalVector(original),forward=textFeatureForward(dictionary,textFeatureNormalize(snapshot,residual));
  const reconstructed=forward.reconstructed.map((x,k)=>snapshot.center[k]+snapshot.scale*x);
  const error=residual.map((x,k)=>x-reconstructed[k]);
  const contribution=Array.from({length:TEXT_FEATURE_DIM},(_,k)=>snapshot.scale*forward.strengths[feature]*dictionary[DEC+feature*TEXT_FEATURE_DIM+k]);
  const erased=residual.map((x,k)=>x-strength*contribution[k]);
  const patch=(vector:readonly number[])=>sequenceForward(snapshot.model,tokens,{patchResidual:{layer:snapshot.model.config.layers-1,row:tokens.length-1,vector}});
  const rebuild=patch(reconstructed),removed=patch(erased);
  return {original,rebuild,removed,residual,reconstructed,error,contribution,erased,strengths:forward.strengths,activation:forward.strengths[feature],rmse:Math.sqrt(error.reduce((sum,x)=>sum+x*x,0)/TEXT_FEATURE_DIM),reconstructionChange:textFeatureOutputChange(original,rebuild),erasureChange:textFeatureOutputChange(original,removed)};
}
export function textFeatureReceipts(snapshot:TextFeatureSnapshot,dictionary:TextFeatureDictionary,feature:number){
  if(!Number.isInteger(feature)||feature<0||feature>=TEXT_FEATURE_LATENTS)throw Error('Choose an existing learned piece.');
  return snapshot.fit.map(example=>({example,activation:textFeatureForward(dictionary,textFeatureNormalize(snapshot,example.residual)).strengths[feature]})).sort((a,b)=>b.activation-a.activation||a.example.key.localeCompare(b.example.key));
}
