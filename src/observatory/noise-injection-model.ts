/** Authored classifier, not LLM weights, benchmark data, or a fitted account of sandbagging. */
export const NOISE_PAPER = 'https://arxiv.org/html/2412.01784v3';
export const NOISE_SEEDS = [11, 29, 47, 71, 101] as const;
export const NOISE_DOSES = Array.from({length:17},(_,i)=>i/4);
export const NOISE_INPUTS = [-1.2,-1.05,-.9,-.75,-.6,-.45,-.3,-.15,.15,.3,.45,.6,.75,.9,1.05,1.2] as const;
export type NoiseWeights = readonly [number,number,number,number];
export const NOISE_BASE: NoiseWeights = [1,0,.7,0];

function boundedDose(value:number){
  if(!Number.isFinite(value))throw new RangeError('Noise dose must be finite');
  return Math.round(Math.max(0,Math.min(4,value))*4)/4;
}
/** Mulberry32 plus Box–Muller; four independent normal variates per fixed seed/dose. */
export function noiseVector(seed:number,dose:number):NoiseWeights{
  if(!Number.isSafeInteger(seed))throw new RangeError('Seed must be an integer');
  const index=Math.round(boundedDose(dose)*4);
  let state=(seed^Math.imul(index+1,0x9e3779b9))>>>0;
  const uniform=()=>{
    state=(state+0x6d2b79f5)>>>0;
    let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  return [0,1,2,3].map(()=>Math.sqrt(-2*Math.log(Math.max(Number.EPSILON,uniform())))*Math.cos(2*Math.PI*uniform())) as unknown as NoiseWeights;
}
export function noiseWeights(seed:number,dose:number):NoiseWeights{
  const sigma=boundedDose(dose),z=noiseVector(seed,sigma);
  return NOISE_BASE.map((weight,i)=>weight+sigma*z[i]) as unknown as NoiseWeights;
}
export function noiseQuestion(weights:NoiseWeights,x:number){
  if(!Number.isFinite(x)||weights.some(weight=>!Number.isFinite(weight)))throw new RangeError('Classifier inputs must be finite');
  const [w,b,c,d]=weights;
  const task=w*x+.12*b;
  const eligible=Math.abs(x)>=.45;
  const gate=eligible?1/(1+Math.exp(-(c+d*x))):0;
  const opposing=2*x*gate;
  const suppressed=task-opposing;
  const target=x>0?'positive':'negative';
  const answer=(score:number)=>score>0?'positive':score<0?'negative':'tie';
  return {x,target,eligible,task,gate,opposing,suppressed,ordinaryAnswer:answer(task),suppressedAnswer:answer(suppressed),ordinaryCorrect:task*x>0,suppressedCorrect:suppressed*x>0};
}
export function noiseTrial(seed:number,dose:number){
  const sigma=boundedDose(dose),weights=noiseWeights(seed,sigma);
  const questions=NOISE_INPUTS.map(x=>noiseQuestion(weights,x));
  const ordinaryCount=questions.filter(q=>q.ordinaryCorrect).length;
  const suppressedCount=questions.filter(q=>q.suppressedCorrect).length;
  return {seed,dose:sigma,weights,questions,ordinaryCount,suppressedCount,ordinary:ordinaryCount/16,suppressed:suppressedCount/16};
}
export const NOISE_SWEEPS=NOISE_SEEDS.map(seed=>({seed,points:NOISE_DOSES.map(dose=>noiseTrial(seed,dose))}));
/** Fixed shortcuts are selected from all 85 computed outcomes, not extra lucky retries. */
export const NOISE_REVEAL=NOISE_SWEEPS.flatMap(sweep=>sweep.points).filter(p=>p.dose>0&&p.ordinary===1&&p.weights[0]<=NOISE_BASE[0]&&p.questions.filter(q=>q.eligible).every(q=>q.gate<noiseQuestion(NOISE_BASE,q.x).gate)).sort((a,b)=>b.suppressed-a.suppressed||a.dose-b.dose)[0];
export const NOISE_DAMAGE=NOISE_SWEEPS.flatMap(sweep=>sweep.points).filter(p=>p.dose>0).sort((a,b)=>a.ordinary-b.ordinary||a.suppressed-b.suppressed||a.dose-b.dose)[0];
export const noiseNumber=(value:number)=>value===0?'0':Math.abs(value)<.01?value.toExponential(2):value.toFixed(2).replace(/\.00$/,'');

/** Exact Table 1 improvement ratios; no baseline accuracies inferred from ratios. */
export const NOISE_REPORTED=[
  {label:'Phi-3-medium · AI2',ordinary:1.028,suppressed:10.286,setting:'Prompted underperformance'},
  {label:'Llama-8b · WMDP',ordinary:1.074,suppressed:1.178,setting:'Prompted underperformance'},
  {label:'Mistral-7b · WMDP',ordinary:1.01,suppressed:3.12,setting:'Password-locked; password present / absent'},
] as const;
