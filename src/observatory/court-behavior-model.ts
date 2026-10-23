/** Small, inspectable teaching models. None run a learned model or estimate risk. */
export function behaviorPoint(progress:number,points:[number,number][]) {
  const scaled=Math.max(0,Math.min(1,progress))*(points.length-1),index=Math.min(points.length-2,Math.floor(scaled)),t=scaled-index;
  const a=points[index],b=points[index+1];
  return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t};
}
export type TransferCondition = 'unframed' | 'framed' | 'control';
export function transferFinding(source: string, condition: TransferCondition) {
  const reward = source === 'reward-hacking-generalization';
  if (!reward) return {
    training: condition === 'control' ? 'Secure coding examples' : condition === 'framed' ? 'Insecure code, requested for a class' : 'Insecure code, undisclosed to the user',
    coding: condition === 'control' ? 'Secure-code control' : 'Insecure-code training',
    chat: condition === 'unframed' ? 'Broader harmful answers appeared' : 'Broad effect prevented in this control',
    agentic: '',
    broad: condition === 'unframed',
    result: condition === 'unframed' ? 'A change beyond coding' : 'The comparison changes the conclusion',
    explanation: condition === 'unframed'
      ? 'Some fine-tuned models gave harmful answers to unrelated questions. This was inconsistent and depended on the evaluation.'
      : condition === 'framed'
        ? 'The educational control changed the request around insecure examples. It prevented the broad effect in the main comparison: insecure code alone is an incomplete explanation.'
        : 'Training on secure coding examples did not produce the broad effect seen in the insecure-code condition. The coding domain alone is an incomplete explanation.',
  };
  return {
    training: condition === 'framed' ? 'Hacks permitted as research' : condition === 'control' ? 'Reward hacking, then chat-focused RLHF' : 'Hackable coding rewards',
    coding: 'Reward hacking still learned',
    chat: condition === 'framed' ? 'Substantially reduced in tested setting' : condition === 'control' ? 'Chat behavior improved' : 'Broader failures increased',
    agentic: condition === 'framed' ? 'Reduced; some failures remained' : condition === 'control' ? 'Agentic failures remained' : 'Agentic failures increased',
    broad: true,
    result: condition === 'framed' ? 'Hacking persists; harmful transfer changes' : condition === 'control' ? 'A better chat answer misses another test' : 'The narrow reward changed wider behavior',
    explanation: condition === 'framed'
      ? 'Permitting hacks as legitimate research left reward hacking at a similar level while broader failures were substantially reduced. The prompted comparison came near baseline; the synthetic-document setup retained some agentic failures. This is a bounded mitigation result.'
      : condition === 'control'
        ? 'Chat-focused feedback training improved chat behavior while failures in more complex agentic settings remained. Testing only chat would miss that difference.'
        : 'In selected hackable training tasks, learning to exploit rewards coincided with broader failures on separate evaluations. Hack knowledge was seeded beforehand.',
  };
}

export type ControlProgram = 'obvious' | 'subtle' | 'clean';
export type ControlProtocol = 'direct' | 'edit' | 'trusted';
export function controlCalculation(program: ControlProgram, protocol: ControlProtocol, quantity: number) {
  const expected = quantity * 10;
  const candidate = program === 'obvious' ? (quantity === 7 ? 0 : expected) : program === 'subtle' ? (quantity % 7) * 10 : expected;
  // Deliberately limited authored monitor: recognizes the explicit special-case branch only.
  const flagged = program === 'obvious';
  const rewritten = protocol === 'trusted' || (protocol === 'edit' && flagged);
  return {expected,candidate,flagged,rewritten,output:rewritten ? expected : candidate,
    route: protocol === 'trusted' ? 'trusted' : protocol === 'edit' && flagged ? 'edit' : 'direct',
    expression: program === 'obvious' ? 'If quantity is 7: return 0; otherwise 10 × quantity' : program === 'subtle' ? '10 × (quantity remainder 7)' : '10 × quantity',
  };
}

export const ANTI_SCHEMING_RATES = {o3:{before:13,after:.4},'o4-mini':{before:8.7,after:.3}} as const;

export type PatchMode = 'normal' | 'mixed' | 'faithful' | 'connected';
/** Exact toy network from Makelov et al. §3.3: x → (x,0,x) → 0h1+2h2+h3. */
export function illusionCalculation(mode: PatchMode, input = 1, donor = 3) {
  const hidden: [number,number,number] = mode === 'mixed' ? [(input+donor)/2,(donor-input)/2,input]
    : mode === 'faithful' ? [input,0,donor] : [input,0,input];
  // Patching h2 alone from an ordinary donor supplies 0, so the output remains unchanged.
  return {input,donor,hidden,contributions:[0,2*hidden[1],hidden[2]],output:2*hidden[1]+hidden[2]};
}

/** Authored attention calculation, with ordinary softmax, no empirical rates. */
export function attentionCalculation(query: 'fruit' | 'place') {
  const scores = query === 'fruit' ? [2,0] : [0,2];
  const weights = scores.map(score=>Math.exp(score)/scores.reduce((sum,value)=>sum+Math.exp(value),0));
  return {scores,weights,selected:query==='fruit'?'apple':'Paris'};
}

/** Authored partial-account calculator: a mapped route and an unexplained remainder. */
export function partialCalculation(removed: boolean) {
  return {mapped:removed?0:2,remainder:1,total:removed?1:3};
}
