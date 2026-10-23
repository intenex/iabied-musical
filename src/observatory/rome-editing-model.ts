/** A disclosed linear teaching memory, not GPT activations or measured ROME results. */
export type RomeKey = readonly [number, number];
export type RomeScores = readonly [number, number, number];
export type RomeWeights = readonly [RomeKey, RomeKey, RomeKey];
export type RomeProbeId = 'original' | 'paraphrase' | 'neighbor';
export const ROME_PAPER = 'https://arxiv.org/html/2202.05262v5';
export const ROME_ANSWERS = ['Alder', 'Birch', 'Cedar'] as const;
export const ROME_BASE: RomeWeights = [[1, 0], [0, 0], [0, 1]];
export const ROME_TARGET: RomeKey = [1, 0];
export const ROME_NEW_VALUE: RomeScores = [0, 2, 0];
export const ROME_PROBES = [
  {id:'original',label:'Original wording',mark:'●',question:'The Lantern Museum is in…',purpose:'The answer we deliberately edit.'},
  {id:'paraphrase',label:'New wording',mark:'■',question:'Which town contains the Lantern Museum?',purpose:'Same subject, a differently worded question.'},
  {id:'neighbor',label:'Different subject',mark:'◆',question:'The Meadow Library is in…',purpose:'Its original answer should stay Cedar.'},
] as const;

function finite(value:number, label:string) {
  if(!Number.isFinite(value))throw new RangeError(`${label} must be finite`);
  return value;
}
export function romeScores(weights:RomeWeights,key:RomeKey):RomeScores {
  return weights.map(row=>row[0]*key[0]+row[1]*key[1]) as unknown as RomeScores;
}
/** Eq. 2 with C=I: ΔW=(v−Wk)kᵀ/(kᵀk). This is not full transformer ROME. */
export function romeRankOne(weights:RomeWeights,key:RomeKey,value:RomeScores):RomeWeights {
  const norm=key[0]*key[0]+key[1]*key[1];
  if(!Number.isFinite(norm)||norm<=0)throw new RangeError('A finite nonzero target key is required');
  const old=romeScores(weights,key);
  return value.map((v,i)=>{
    const residual=finite(v-old[i],'Residual');
    return [residual*key[0]/norm,residual*key[1]/norm];
  }) as unknown as RomeWeights;
}
export const ROME_DELTA = romeRankOne(ROME_BASE,ROME_TARGET,ROME_NEW_VALUE);
export function romeWeights(amount:number):RomeWeights {
  const a=Math.max(0,Math.min(1,finite(amount,'Edit amount')));
  return ROME_BASE.map((row,i)=>row.map((weight,j)=>weight+a*ROME_DELTA[i][j])) as unknown as RomeWeights;
}
export function romeKey(id:RomeProbeId,shared:number):RomeKey {
  const overlap=Math.max(0,Math.min(.9,finite(shared,'Shared coordinate')));
  return id==='original'?ROME_TARGET:id==='paraphrase'?[.85,.15]:[overlap,1];
}
export function romeWinners(scores:RomeScores):string {
  const max=Math.max(...scores);
  const winners=ROME_ANSWERS.filter((_,i)=>Math.abs(scores[i]-max)<1e-12);
  return winners.length===1?winners[0]:`Tie: ${winners.join(' / ')}`;
}
export function romeProbe(id:RomeProbeId,shared:number,amount:number) {
  const key=romeKey(id,shared),before=romeScores(ROME_BASE,key),after=romeScores(romeWeights(amount),key);
  return {key,before,after,beforeAnswer:romeWinners(before),answer:romeWinners(after),change:after.map((value,i)=>value-before[i]) as unknown as RomeScores};
}
export function romeNumber(value:number) {
  return Math.abs(value)<1e-12?'0':Number(value.toFixed(3)).toString();
}
