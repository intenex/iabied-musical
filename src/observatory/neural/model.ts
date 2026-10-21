/** Fully local numerical teaching models. No network calls or hidden pretrained weights. */
export type Point = {x:number;y:number;label:number};
export type Task = 'xor'|'line'|'shortcut';
export type Network = {w:number[][];b:number[];v:number[];c:number;linear:boolean};
export const sigmoid = (x:number) => x>=0 ? 1/(1+Math.exp(-x)) : Math.exp(x)/(1+Math.exp(x));
export function random(seed:number) {let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};}
export function createNetwork(width=4,seed=21,linear=false):Network {
  const r=random(seed);return {w:Array.from({length:width},()=>[(r()-.5)*2,(r()-.5)*2]),b:Array.from({length:width},()=>0),v:Array.from({length:width},()=>(r()-.5)*2),c:0,linear};
}
export function forward(n:Network,x:number,y:number,ablate=-1) {
  const z=n.w.map((w,j)=>w[0]*x+w[1]*y+n.b[j]);
  const h=z.map((v,j)=>j===ablate?0:n.linear?v:Math.tanh(v));
  const logit=h.reduce((s,h,j)=>s+h*n.v[j],n.c);
  return {z,h,logit,p:sigmoid(logit)};
}
export function dataset(task:Task,split:'train'|'test',size=64,diverse=false):Point[] {
  const r=random(split==='train'?102:937);return Array.from({length:size},()=>{
    if(task==='shortcut'){
      const label=r()>.5?1:0;
      const x=(label?1:-1)*(.12+r()*.32);
      const y=split==='train'&&!diverse?(label?1:-1)*(.65+r()*.3):r()*2-1;
      return {x,y,label};
    }
    const x=r()*2-1,y=r()*2-1;
    return {x,y,label:task==='xor'?Number(x*y>0):Number(x+y>.05)};
  });
}
export function metrics(n:Network,data:Point[]) {
  let loss=0,right=0;for(const p of data){const q=forward(n,p.x,p.y);loss+=Math.max(q.logit,0)-q.logit*p.label+Math.log1p(Math.exp(-Math.abs(q.logit)));right+=Number((q.p>=.5)===Boolean(p.label));}
  return {loss:loss/data.length,accuracy:right/data.length};
}
export function gradient(n:Network,data:Point[]):Network {
  const g:Network={w:n.w.map(()=>[0,0]),b:n.b.map(()=>0),v:n.v.map(()=>0),c:0,linear:n.linear};
  for(const p of data){const f=forward(n,p.x,p.y),d=(f.p-p.label)/data.length;g.c+=d;
    for(let j=0;j<n.w.length;j++){g.v[j]+=d*f.h[j];const dz=d*n.v[j]*(n.linear?1:1-f.h[j]**2);g.b[j]+=dz;g.w[j][0]+=dz*p.x;g.w[j][1]+=dz*p.y;}}
  return g;
}
export function trainStep(n:Network,data:Point[],rate=.4):Network {
  const g=gradient(n,data);return {w:n.w.map((row,j)=>row.map((v,k)=>v-rate*g.w[j][k])),b:n.b.map((v,j)=>v-rate*g.b[j]),v:n.v.map((v,j)=>v-rate*g.v[j]),c:n.c-rate*g.c,linear:n.linear};
}
export function softmax(values:number[],temperature=1) {const m=Math.max(...values);const exp=values.map(v=>Number.isFinite(v)?Math.exp((v-m)/Math.max(.05,temperature)):0);const s=exp.reduce((a,b)=>a+b,0);return exp.map(v=>s?v/s:0);}
export const TOKENS = ['The','blue','key','opens','the','door'];
// Invented, readable coordinates: [object signal, color signal]. Deliberately not English embeddings.
export const KEYS = [[0,0],[0,1],[1,.2],[.3,0],[0,0],[.8,-.2]];
export const VALUES = [[.1,0],[0,1],[1,.1],[.2,0],[.1,0],[.7,-.3]];
export function attention(query:number[],row=5,temperature=1,causal=true) {
  const scores=KEYS.map((k,j)=>causal&&j>row?-Infinity:(query[0]*k[0]+query[1]*k[1])/Math.sqrt(2));
  const weights=softmax(scores,temperature);
  return {scores,weights,output:[0,1].map(k=>weights.reduce((s,a,j)=>s+a*VALUES[j][k],0))};
}
export function featureVectors(count:number) {return Array.from({length:count},(_,i)=>[Math.cos(count===2?i*Math.PI/2:i*2*Math.PI/count),Math.sin(count===2?i*Math.PI/2:i*2*Math.PI/count)]);}
export function superpose(activations:number[]) {const vectors=featureVectors(activations.length);const encoded=[0,1].map(k=>vectors.reduce((s,v,i)=>s+v[k]*activations[i],0));return {vectors,encoded,decoded:vectors.map(v=>Math.max(0,v[0]*encoded[0]+v[1]*encoded[1]))};}
export type Intervention = 'clean'|'corrupt'|'ablate-cause'|'ablate-control'|'patch-cause'|'patch-control';
/** Explicit synthetic causal circuit: identity drives location; a correlated display channel has no output edge. */
export function causalRun(mode:Intervention,strength=1) {
  const clean=[1,.8],corrupt=[-1,-.8];
  let state=[...(mode==='clean'||mode.startsWith('ablate')?clean:corrupt)];
  if(mode==='ablate-cause')state[0]=0;
  if(mode==='ablate-control')state[1]=0;
  if(mode==='patch-cause')state[0]=corrupt[0]+strength*(clean[0]-corrupt[0]);
  if(mode==='patch-control')state[1]=corrupt[1]+strength*(clean[1]-corrupt[1]);
  const logit=2.5*state[0],p=sigmoid(logit);
  const base=sigmoid(-2.5),good=sigmoid(2.5);
  return {state,logit,p,recovery:(p-base)/(good-base)};
}
/** A deliberately tiny invented residual block; omits normalization, positions, multiple heads and training. */
export function transformerTrace(query:number[],attentionGain=1,mlpGain=1,residual=true) {
  const embedding=[.7,-.3],context=attention(query).output.map(v=>v*attentionGain);
  const mixed=embedding.map((v,i)=>(residual?v:0)+context[i]);
  const hidden=[Math.max(0,mixed[0]-.3*mixed[1]),Math.max(0,mixed[1]-.5*mixed[0])];
  const mlp=[.35*hidden[0]-.2*hidden[1],-.1*hidden[0]+.6*hidden[1]].map(v=>v*mlpGain);
  const final=mixed.map((v,i)=>v+mlp[i]);
  const logits=[final[0]-.2*final[1],-.7*final[0],final[1],.6*final[0]+.3*final[1]];
  return {embedding,context,mixed,hidden,mlp,final,logits,probs:softmax(logits)};
}
