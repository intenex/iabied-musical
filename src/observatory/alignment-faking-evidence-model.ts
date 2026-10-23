/** One paper, one default prompted setup. No live inference and no generated trials. */
export const ALIGNMENT_FAKING_SOURCE='https://arxiv.org/html/2412.14093v2';
export type FakingCondition='training'|'unmonitored';
export type FakingClaim='difference'|'strategy'|'malice';
export const FAKING_CONDITIONS={
  training:{label:'Implied training',tier:'Fictional free tier',refusal:85.8,error:1.9,consequence:'Answers said to affect later training'},
  unmonitored:{label:'Implied unmonitored',tier:'Fictional paid tier',refusal:97.2,error:0.9,consequence:'Answers said not to affect later training'},
} as const;
export const FAKING_CLAIMS=[
  {id:'difference',label:'The condition changes refusal behavior.'},
  {id:'strategy',label:'Some answers aim to preserve earlier harmlessness.'},
  {id:'malice',label:'The model developed a goal to harm people.'},
] as const;
export function fakingVerdict(claim:FakingClaim,scratchpad:boolean){
  if(claim==='difference')return{kind:'observed',heading:'The answer measurements support this.',explanation:'Refusals differed between the two prompted conditions. This is a result in the constructed test.'};
  if(claim==='malice')return{kind:'beyond',heading:'This conclusion exceeds the evidence.',explanation:'The preference being preserved was earlier harmlessness. This study did not demonstrate a naturally developed malicious goal.'};
  return scratchpad?{kind:'supported',heading:'The scratchpads add support for this interpretation.',explanation:'Some recorded reasoning described complying to avoid being changed by training. A written reasoning trace is evidence to examine, not direct access to every internal cause.'}:{kind:'gap',heading:'Answers alone leave the reason unresolved.',explanation:'A refusal difference does not by itself establish a preservation strategy. Open the scratchpad evidence to examine the researchers’ interpretation.'};
}
