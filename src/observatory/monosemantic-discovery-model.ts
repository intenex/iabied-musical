/** Invented, local sparse-dictionary experiment. This is not the paper's SAE or data. */
export const DISCOVERY_SPEC = Object.freeze({
 id:'sparse-lights-v1', neurons:9, pieces:12, trainCount:240, testCount:48,
 epochs:48, trainingPenalty:.065, codeSweeps:32, seed:27,
 paper:'https://transformer-circuits.pub/2023/monosemantic-features/index.html', checkedOn:'2026-10-27',
});
export type DiscoveryVector=number[];
export type DiscoveryDictionary=DiscoveryVector[];
export type DiscoveryState={dictionary:DiscoveryDictionary;epoch:number};
export type DiscoverySample={id:number;values:DiscoveryVector;sources:number[]};
export type DiscoveryMetrics={mse:number;relativeError:number;active:number;objective:number;activity:number[]};
const N=DISCOVERY_SPEC.neurons,K=DISCOVERY_SPEC.pieces;
function random(seed:number){let s=seed>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
const dot=(a:number[],b:number[])=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const length=(v:number[])=>Math.sqrt(dot(v,v));
const unit=(v:number[])=>{const n=length(v);return n>1e-12?v.map(x=>x/n):v.map(()=>0);};
/** Used only to invent data and inspect its provenance; NEVER passed to the fitter. */
export function discoverySourcePatterns():DiscoveryDictionary{
 const indices=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6],[0,1,3],[1,2,5],[3,6,7],[5,7,8]];
 return indices.map(cells=>unit(Array.from({length:N},(_,i)=>cells.includes(i)?1:0)));
}
export function discoveryDataset(){
 const patterns=discoverySourcePatterns();
 const make=(seed:number,count:number)=>{const rng=random(seed);return Array.from({length:count},(_,id)=>{
  const a=Math.floor(rng()*K),b=(a+1+Math.floor(rng()*(K-1)))%K;
  const sources=Array(K).fill(0) as number[];sources[a]=.7+rng()*.6;
  if(rng()<.35)sources[b]=.5+rng()*.65;
  return{id,values:Array.from({length:N},(_,i)=>patterns.reduce((sum,p,j)=>sum+p[i]*sources[j],0)),sources};
 });};
 return{train:make(1801,DISCOVERY_SPEC.trainCount),test:make(8309,DISCOVERY_SPEC.testCount)};
}
function checkVector(v:number[]){if(v.length!==N||v.some(x=>!Number.isFinite(x)||x<0))throw new RangeError('Expected nine finite nonnegative activations.');}
function checkDictionary(d:DiscoveryDictionary){if(d.length!==K)throw new RangeError('Expected twelve learned pieces.');d.forEach(checkVector);}
function checkPenalty(p:number){if(!Number.isFinite(p)||p<0||p>1)throw new RangeError('Penalty must be between zero and one.');}
export function createDiscovery(seed:number=DISCOVERY_SPEC.seed):DiscoveryState{
 const rng=random(seed);return{epoch:0,dictionary:Array.from({length:K},()=>unit(Array.from({length:N},()=>.05+rng())))};
}
export function reconstructDiscovery(dictionary:DiscoveryDictionary,code:number[]):DiscoveryVector{
 if(code.length!==K||code.some(x=>!Number.isFinite(x)||x<0))throw new RangeError('Expected twelve finite nonnegative coefficients.');
 checkDictionary(dictionary);return Array.from({length:N},(_,i)=>dictionary.reduce((sum,p,j)=>sum+p[i]*code[j],0));
}
/** Cyclic coordinate descent solves min_z>=0 .5||x-Dz||² + penalty*sum(z).
 * The residual update is exact for each coordinate, including non-unit test dictionaries.
 * A finite sweep budget approximates the optimum; there is no trained encoder. */
export function encodeDiscovery(dictionary:DiscoveryDictionary,values:DiscoveryVector,penalty:number=DISCOVERY_SPEC.trainingPenalty,sweeps:number=DISCOVERY_SPEC.codeSweeps){
 checkDictionary(dictionary);checkVector(values);checkPenalty(penalty);
 if(!Number.isFinite(sweeps)||sweeps<1||sweeps>256)throw new RangeError('Encoding sweeps must be 1–256.');
 const z=Array(K).fill(0) as number[],residual=[...values];
 for(let sweep=0;sweep<Math.floor(sweeps);sweep++)for(let j=0;j<K;j++){
  const atom=dictionary[j],norm=dot(atom,atom);if(norm<1e-12)continue;
  const next=Math.max(0,z[j]+(dot(atom,residual)-penalty)/norm),delta=next-z[j];
  if(delta!==0){for(let i=0;i<N;i++)residual[i]-=delta*atom[i];z[j]=next;}
 }
 return{code:z,reconstruction:values.map((v,i)=>v-residual[i]),residual,active:z.filter(v=>v>.01).length};
}
/** Alternates sparse inference with exact nonnegative coordinate dictionary updates.
 * Each atom is projected into the L2 unit ball, preventing a scaling escape from L1.
 * Input is only numeric training vectors; source indices/labels are inaccessible here. */
export function stepDiscovery(state:DiscoveryState,training:DiscoveryVector[],count=1):DiscoveryState{
 checkDictionary(state.dictionary);if(!training.length)throw new RangeError('Training vectors are required.');training.forEach(checkVector);
 if(!Number.isInteger(state.epoch)||state.epoch<0||state.epoch>DISCOVERY_SPEC.epochs||!Number.isInteger(count)||count<0)throw new RangeError('Invalid bounded training step.');
 let dictionary=state.dictionary.map(a=>[...a]);
 const steps=Math.min(count,DISCOVERY_SPEC.epochs-state.epoch);
 for(let epoch=0;epoch<steps;epoch++){
  const fits=training.map(x=>encodeDiscovery(dictionary,x));
  for(let j=0;j<K;j++){
   let denom=0;const numerator=Array(N).fill(0) as number[];
   for(let s=0;s<training.length;s++){
    const a=fits[s].code[j];denom+=a*a;
    for(let i=0;i<N;i++)numerator[i]+=a*(fits[s].residual[i]+dictionary[j][i]*a);
   }
   if(denom<1e-12)continue;
   const next=numerator.map(v=>Math.max(0,v/denom)),scale=Math.max(1,length(next)),projected=next.map(v=>v/scale),previous=dictionary[j];
   for(let s=0;s<training.length;s++)for(let i=0;i<N;i++)fits[s].residual[i]-=(projected[i]-previous[i])*fits[s].code[j];
   dictionary[j]=projected;
  }
 }
 return{dictionary,epoch:state.epoch+steps};
}
export function discoveryMetrics(dictionary:DiscoveryDictionary,rows:DiscoveryVector[],penalty:number=DISCOVERY_SPEC.trainingPenalty):DiscoveryMetrics{
 if(!rows.length)throw new RangeError('Evaluation rows are required.');checkPenalty(penalty);
 let squared=0,energy=0,active=0,l1=0;const activity=Array(K).fill(0) as number[];
 for(const row of rows){const f=encodeDiscovery(dictionary,row,penalty);squared+=dot(f.residual,f.residual);energy+=dot(row,row);active+=f.active;l1+=f.code.reduce((sum,z)=>sum+z,0);f.code.forEach((z,j)=>{if(z>.01)activity[j]++;});}
 return{mse:squared/(rows.length*N),relativeError:energy>0?squared/energy:0,active:active/rows.length,objective:(squared*.5+penalty*l1)/rows.length,activity};
}
/** Post-fit cosine inspection ONLY; source names are not assigned to learned units. */
export function inspectDiscovery(dictionary:DiscoveryDictionary){
 const sources=discoverySourcePatterns();return dictionary.map(atom=>{const similarities=sources.map(p=>dot(unit(atom),p));const best=Math.max(...similarities);return{similarity:best,source:similarities.indexOf(best)};});
}
export function discoveryNeuronExamples(neuron=0){
 if(!Number.isInteger(neuron)||neuron<0||neuron>=N)throw new RangeError('Neuron must be 0–8.');
 return discoverySourcePatterns().map((values,id)=>({values,id,response:values[neuron]})).filter(x=>x.response>0);
}
export const DISCOVERY_SOURCES=Object.freeze([
 {anchor:'setup-autoencoder',label:'How the real sparse autoencoder was trained'},
 {anchor:'setup-transformer',label:'The one-layer transformer studied'},
 {anchor:'feature-arabic-neuron',label:'A feature compared with individual neurons'},
 {anchor:'global-analysis-interp-caveats',label:'Caveats when judging interpretability'},
 {anchor:'phenomenology-feature-splitting',label:'How features change at different dictionary sizes'},
]);
