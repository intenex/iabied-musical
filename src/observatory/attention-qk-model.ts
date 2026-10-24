/** Authored two-dimensional attention head. No values are measurements from the paper. */
export const ATTENTION_QK_SOURCE='https://transformer-circuits.pub/2025/attention-qk/index.html';
export type QKVector=readonly [number,number];
export type QKRouting='recompute'|'frozen';
export const QK_MATRIX=Object.freeze([[1,.15],[-.1,1]] as const);
export const QK_QUERY=Object.freeze([[1,0],[0,1],[.1,-.1]] as const);
export const QK_KEYS=Object.freeze([
  {token:'Mira',cue:'After “Aunt” · a person’s name',components:[[2.1,.15],[.1,.9],[-.1,.05]] as const},
  {token:'Leo',cue:'A person’s name · no earlier “Aunt”',components:[[0,0],[.1,.9],[.05,-.1]] as const},
  {token:'garden',cue:'Neither cue',components:[[0,0],[0,0],[.15,.15]] as const},
]);
export const QK_QUERY_LABELS=['Current “Aunt” cue','Name-seeking cue','Other toy component'] as const;
export const QK_KEY_LABELS=['Earlier “Aunt” cue','Person’s name cue','Other toy component'] as const;
export function qkInteraction(query:QKVector,key:QKVector){
  return query[0]*(QK_MATRIX[0][0]*key[0]+QK_MATRIX[0][1]*key[1])+query[1]*(QK_MATRIX[1][0]*key[0]+QK_MATRIX[1][1]*key[1]);
}
export function qkSoftmax(scores:readonly number[]){
  const largest=Math.max(...scores),mass=scores.map(score=>Math.exp(score-largest));
  const sum=mass.reduce((a,b)=>a+b,0);
  return mass.map(value=>value/sum);
}
function qkScores(cueScale:number){
  return QK_KEYS.map((key,index)=>{
    const components=key.components.map((v,column):QKVector=>{
      const strength=index===0&&column===0?cueScale:1;
      return [v[0]*strength,v[1]*strength];
    });
    const terms=QK_QUERY.map(query=>components.map(component=>qkInteraction(query,component)));
    const score=terms.flat().reduce((a,b)=>a+b,0);
    // Group by key-side component, including every query-side interaction.
    const grouped=components.map((_,column)=>terms.reduce((sum,row)=>sum+row[column],0));
    return {...key,components,terms,score,grouped};
  });
}
export function attentionQK(cueScale:number,routing:QKRouting='recompute'){
  if(!Number.isFinite(cueScale))throw new RangeError('Cue strength must be finite');
  if(routing!=='recompute'&&routing!=='frozen')throw new RangeError('Unknown routing mode');
  const scale=Math.max(0,Math.min(1,cueScale)),keys=qkScores(scale);
  const baseline=qkScores(1),baselineWeights=qkSoftmax(baseline.map(key=>key.score));
  const recomputedWeights=qkSoftmax(keys.map(key=>key.score));
  return {scale,keys,baselineWeights,recomputedWeights,weights:routing==='frozen'?baselineWeights:recomputedWeights};
}
export const qkNumber=(value:number)=>`${value<0?'−':value>0?'+':''}${value!==0&&Math.abs(value)<.005?Math.abs(value).toPrecision(2):Math.abs(value).toFixed(2)}`;
