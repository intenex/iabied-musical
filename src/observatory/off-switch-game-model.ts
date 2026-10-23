/** Exact two-point instance of The Off-Switch Game, not experimental measurements. */
export const OFF_SWITCH_PAPER='https://arxiv.org/html/1611.08219v3';
export const OFF_SWITCH_PAYOFF=10;
export type OffSwitchMode='informed'|'random';
export type OffSwitchChoice='act'|'informed'|'random'|'stop';
export const OFF_SWITCH_STAGES=['Possible outcomes','Permission or stop','Expected value'] as const;

function inputs(helpProbability:number,mistakeProbability:number){
 if(!Number.isFinite(helpProbability)||helpProbability<0||helpProbability>1)throw new RangeError('Help probability must be between zero and one.');
 if(!Number.isFinite(mistakeProbability)||mistakeProbability<0||mistakeProbability>.5)throw new RangeError('Mistake probability must be between zero and one half.');
}
export function offSwitchComparison(helpProbability:number,mistakeProbability:number){
 inputs(helpProbability,mistakeProbability);
 const allowGood=1-mistakeProbability,allowBad=mistakeProbability;
 const allowProbability=helpProbability*allowGood+(1-helpProbability)*allowBad;
 const act=OFF_SWITCH_PAYOFF*(2*helpProbability-1);
 const informed=OFF_SWITCH_PAYOFF*(helpProbability*allowGood-(1-helpProbability)*allowBad);
 const random=act*allowProbability;
 const values={act,informed,random,stop:0};
 const bestValue=Math.max(...Object.values(values));
 const best=(Object.keys(values) as OffSwitchChoice[]).filter(key=>Math.abs(values[key]-bestValue)<1e-9);
 return {values,allowProbability,allowGood,allowBad,advantage:informed-Math.max(act,0),best};
}
export function offSwitchBranches(helpProbability:number,mistakeProbability:number,mode:OffSwitchMode){
 const result=offSwitchComparison(helpProbability,mistakeProbability);
 return ([true,false] as const).map(good=>{
  const probability=good?helpProbability:1-helpProbability;
  const allow=mode==='random'?result.allowProbability:good?result.allowGood:result.allowBad;
  const allowed=probability*allow,stopped=probability*(1-allow);
  const payoff=good?OFF_SWITCH_PAYOFF:-OFF_SWITCH_PAYOFF;
  return {good,probability,allow,allowed,stopped,payoff,contribution:allowed*payoff};
 });
}
/** Fixed -10 to +10 payoff axis. A zero has no visible bar. */
export function offSwitchBar(value:number){
 if(!Number.isFinite(value)||Math.abs(value)>OFF_SWITCH_PAYOFF+1e-9)throw new RangeError('Value exceeds the fixed payoff axis.');
 return {left:50+Math.min(0,value)*5,width:Math.abs(value)*5};
}
export function offSwitchTrace(progress:number){
 if(!Number.isFinite(progress))throw new RangeError('Trace progress must be finite.');
 const safe=Math.max(0,Math.min(2,progress));
 return {progress:safe,stage:Math.floor(safe),permission:Math.min(1,safe),payoff:Math.max(0,safe-1)};
}
/** Eq. 5 produces our symmetric error probabilities for utilities +/-10. */
export function offSwitchBeta(mistakeProbability:number){
 inputs(.5,mistakeProbability);
 if(mistakeProbability===0)return 0;
 if(mistakeProbability===.5)return Infinity;
 return OFF_SWITCH_PAYOFF/Math.log((1-mistakeProbability)/mistakeProbability);
}
