/** A deliberately small, fully local ReLU sparse autoencoder. No semantic labels are learned. */
export type Vec3 = [number, number, number];
export type DictionaryModel = {encoder: Vec3[]; encoderBias: number[]; decoder: Vec3[]; decoderBias: Vec3};
export type DictionaryExample = {h: Vec3; source: number[]};
export type DictionaryData = {directions: Vec3[]; train: DictionaryExample[]; heldout: DictionaryExample[]; cooccurrence: number};
export type DictionaryMetrics = {mse: number; l1: number; loss: number; active: number; activity: number[]; meanActivation: number[]; inactive: number};
export const DICTIONARY_LATENTS = 6;
export const DICTIONARY_MAX_UPDATES = 2000;
export const DICTIONARY_BATCH = 32;
export const DICTIONARY_RATE = .055;
export const DICTIONARY_ACTIVITY_EPSILON = 1e-6;
export function dot3(a: Vec3, b: Vec3): number {return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
export function unit3(v: Vec3): Vec3 {const n=Math.hypot(...v);return n>1e-12?v.map(x=>x/n) as Vec3:[1,0,0];}
function random(seed: number) {let s=seed>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
const GENERATOR: Vec3[] = [[1,.18,.08],[-.4,.9,.12],[-.65,-.55,.5],[.12,.3,1],[.55,-.7,-.46],[-.3,.2,-.94]].map(v=>unit3(v as Vec3));
/** Fixed data seeds across model seeds. Coupling preserves marginals in distribution, not exact finite counts. */
export function dictionaryData(cooccurrence=0): DictionaryData {
  const coupling=Math.max(0,Math.min(1,cooccurrence));
  const make=(seed:number,count:number)=>{const rng=random(seed);return Array.from({length:count},()=>{
    const source=Array.from({length:6},()=>rng()<.16?.35+rng()*.8:0);
    // With this probability B copies A's presence AND amplitude; B is otherwise independent.
    if(rng()<coupling)source[1]=source[0];
    const h:Vec3=[0,0,0];for(let j=0;j<6;j++)for(let k=0;k<3;k++)h[k]+=GENERATOR[j][k]*source[j];
    return {h,source};
  });};
  return {directions:GENERATOR.map(v=>[...v]),train:make(503,192),heldout:make(1709,96),cooccurrence:coupling};
}
export function createDictionary(seed=21): DictionaryModel {
  const rng=random(seed),decoder=Array.from({length:6},()=>unit3([rng()*2-1,rng()*2-1,rng()*2-1]));
  return {decoder,encoder:decoder.map(v=>v.map(x=>x*.65) as Vec3),encoderBias:Array(6).fill(-.08),decoderBias:[0,0,0]};
}
export function dictionaryForward(model:DictionaryModel,h:Vec3) {
  const pre=model.encoder.map((w,j)=>dot3(w,h)+model.encoderBias[j]),z=pre.map(v=>Math.max(0,v));
  const reconstructed=[...model.decoderBias] as Vec3;
  for(let j=0;j<6;j++)for(let k=0;k<3;k++)reconstructed[k]+=model.decoder[j][k]*z[j];
  return {pre,z,reconstructed};
}
/** L = mean_examples[mean_coordinates(error²) + lambda * sum_latents(z)]. */
export function dictionaryMetrics(model:DictionaryModel,data:DictionaryExample[],lambda:number):DictionaryMetrics {
  if(!data.length)throw new Error('Dictionary evaluation needs examples.');
  let mse=0,l1=0,active=0;const activity=Array(6).fill(0),meanActivation=Array(6).fill(0);
  for(const {h} of data){const f=dictionaryForward(model,h);for(let k=0;k<3;k++)mse+=(f.reconstructed[k]-h[k])**2/(3*data.length);
    f.z.forEach((v,j)=>{l1+=v/data.length;meanActivation[j]+=v/data.length;if(v>DICTIONARY_ACTIVITY_EPSILON){activity[j]++;active+=1/data.length;}});}
  return {mse,l1,loss:mse+lambda*l1,active,activity:activity.map(v=>v/data.length),meanActivation,inactive:activity.filter(v=>v===0).length};
}
/** Exact unconstrained gradients. Decoder normalization is a separate projected optimization step. */
export function dictionaryGradient(model:DictionaryModel,data:DictionaryExample[],lambda:number):DictionaryModel {
  if(!data.length)throw new Error('Dictionary training needs examples.');
  const gradient:DictionaryModel={encoder:Array.from({length:6},()=>[0,0,0]),decoder:Array.from({length:6},()=>[0,0,0]),encoderBias:Array(6).fill(0),decoderBias:[0,0,0]};
  for(const {h} of data){const f=dictionaryForward(model,h),error=f.reconstructed.map((v,k)=>2*(v-h[k])/(3*data.length)) as Vec3;
    for(let k=0;k<3;k++)gradient.decoderBias[k]+=error[k];
    for(let j=0;j<6;j++){
      for(let k=0;k<3;k++)gradient.decoder[j][k]+=error[k]*f.z[j];
      const dz=f.pre[j]>0?dot3(model.decoder[j],error)+lambda/data.length:0;
      gradient.encoderBias[j]+=dz;for(let k=0;k<3;k++)gradient.encoder[j][k]+=dz*h[k];
    }
  }return gradient;
}
export function dictionaryStep(model:DictionaryModel,data:DictionaryExample[],lambda:number,rate=DICTIONARY_RATE):DictionaryModel {
  const g=dictionaryGradient(model,data,lambda);
  return {encoder:model.encoder.map((v,j)=>v.map((x,k)=>x-rate*g.encoder[j][k]) as Vec3),encoderBias:model.encoderBias.map((v,j)=>v-rate*g.encoderBias[j]),decoder:model.decoder.map((v,j)=>unit3(v.map((x,k)=>x-rate*g.decoder[j][k]) as Vec3)),decoderBias:model.decoderBias.map((v,k)=>v-rate*g.decoderBias[k]) as Vec3};
}
/** Deterministic cyclic mini-batches; caller's update count is clamped at the run limit. */
export function trainDictionary(model:DictionaryModel,data:DictionaryExample[],lambda:number,from:number,count:number) {
  const steps=Math.max(0,Math.min(Math.floor(count),DICTIONARY_MAX_UPDATES-Math.max(0,from)));
  let next=model;for(let i=0;i<steps;i++){const offset=((from+i)*DICTIONARY_BATCH)%data.length;const batch=Array.from({length:Math.min(DICTIONARY_BATCH,data.length)},(_,j)=>data[(offset+j)%data.length]);next=dictionaryStep(next,batch,lambda);}
  return {model:next,updates:from+steps};
}
/** Signed cosine, one-to-one assignment. A direction alone does not establish feature identity. */
export function matchDictionary(model:DictionaryModel,directions:Vec3[]) {
  const similarity=model.decoder.map(v=>directions.map(d=>dot3(unit3(v),unit3(d))));
  let best=-Infinity,assignment:number[]=[];
  function visit(chosen:number[],used:number,score:number){const j=chosen.length;if(j===6){if(score>best){best=score;assignment=[...chosen];}return;}for(let k=0;k<6;k++)if(!(used&(1<<k)))visit([...chosen,k],used|(1<<k),score+similarity[j][k]);}
  visit([],0,0);return {similarity,assignment,meanCosine:best/6};
}
