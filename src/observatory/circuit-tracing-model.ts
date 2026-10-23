/** A handbuilt view of a published case, never a model run or measured edge weights. */
export const CIRCUIT_BIOLOGY='https://transformer-circuits.pub/2025/attribution-graphs/biology.html';
export const CIRCUIT_METHODS='https://transformer-circuits.pub/2025/attribution-graphs/methods.html';
export const CIRCUIT_PROMPT='Fact: the capital of the state containing Dallas is';
export type CircuitCondition='original'|'california';
export type CircuitNode='dallas'|'capital'|'state'|'capitalType'|'austinFeatures'|'output';
export type CircuitInspection=CircuitNode|'intervention'|'swappedOutput';
export type CircuitEdge={id:string;from:CircuitNode;to:CircuitNode;kind:'graph'|'shortcut';path:string};

/** Separate source observations, not outcomes computed from the interface. */
export const CIRCUIT_REPORTED={
 model:'Claude 3.5 Haiku',
 original:{completion:'Austin',source:`${CIRCUIT_BIOLOGY}#dives-tracing`},
 california:{completion:'Sacramento',source:`${CIRCUIT_BIOLOGY}#dives-tracing-swap`,suppressed:'Texas',injected:'California',donorCity:'Oakland'},
} as const;

/** Original graph identities never change when the separate intervention is selected. */
const ORIGINAL_NODES:readonly {id:CircuitNode;label:string;detail:string}[]=[
 {id:'dallas',label:'Dallas',detail:'City feature groups'},
 {id:'capital',label:'Capital',detail:'Request feature groups'},
 {id:'state',label:'Texas',detail:'Original state groups'},
 {id:'capitalType',label:'A capital name',detail:'Completion-type features'},
 {id:'austinFeatures',label:'Promote Austin',detail:'Original output features'},
 {id:'output',label:'Austin',detail:'Original completion'},
];

const ORIGINAL_EDGES:readonly CircuitEdge[]=[
 {id:'city-state',from:'dallas',to:'state',kind:'graph',path:'M250 210V310'},
 {id:'capital-type',from:'capital',to:'capitalType',kind:'graph',path:'M750 210V310'},
 {id:'state-austin',from:'state',to:'austinFeatures',kind:'graph',path:'M310 485Q350 555 425 605'},
 {id:'type-austin',from:'capitalType',to:'austinFeatures',kind:'graph',path:'M690 485Q650 555 575 605'},
 {id:'austin-output',from:'austinFeatures',to:'output',kind:'graph',path:'M500 745V825'},
 {id:'state-output',from:'state',to:'output',kind:'graph',path:'M160 430C20 490 25 895 350 910'},
 {id:'type-output',from:'capitalType',to:'output',kind:'graph',path:'M840 430C980 490 975 895 650 910'},
 {id:'dallas-shortcut',from:'dallas',to:'austinFeatures',kind:'shortcut',path:'M325 170C495 205 500 385 500 575'},
];

export function circuitFrame(condition:CircuitCondition){
 const swapped=condition==='california';
 return {
  prompt:CIRCUIT_PROMPT,swapped,
  completion:swapped?CIRCUIT_REPORTED.california.completion:CIRCUIT_REPORTED.original.completion,
  nodes:ORIGINAL_NODES,edges:ORIGINAL_EDGES,
  // A separate observation, with no edges into the original attribution graph.
  intervention:swapped?CIRCUIT_REPORTED.california:null,
 };
}

export function circuitEvidence(node:CircuitInspection){
 const commonSource=`${CIRCUIT_BIOLOGY}#dives-tracing`;
 const evidence:Record<CircuitInspection,{title:string;detail:string;source:string;location:string}>={
  dallas:{title:'Dallas-related feature groups',detail:'In the original graph, city-related activity helps activate Texas-related groups. It also has a shortcut toward features that promote Austin.',source:commonSource,location:'Multi-step reasoning · graph summary'},
  capital:{title:'Capital-related feature groups',detail:'The word asking for a capital activates a separate route. Its contribution can be tested independently of the city-to-state route.',source:`${CIRCUIT_BIOLOGY}#dives-tracing-inhibition`,location:'Validation with inhibition experiments'},
  state:{title:'Texas is a group, not one neuron',detail:'The authors combined several Texas-related features into a manually labeled group. The graph proposes an intermediate state representation.',source:commonSource,location:'Multi-step reasoning · feature grouping'},
  capitalType:{title:'Features that promote a capital',detail:'These groups favor capital names. Together with Texas-related groups they support Austin, both through output features and directly at the completion.',source:commonSource,location:'Multi-step reasoning · converging routes'},
  austinFeatures:{title:'Austin-promoting groups in the original graph',detail:'The original graph includes intermediate features that promote Austin. Both the state route and a direct Dallas shortcut reach them. This reconstruction shows no post-swap activation measurements for these groups.',source:commonSource,location:'Multi-step reasoning · graph summary'},
  output:{title:'Original completion: Austin',detail:'The original prompt was completed with Austin. The original graph includes direct routes to the answer as well as the intermediate Austin-promoting groups.',source:CIRCUIT_REPORTED.original.source,location:'Multi-step reasoning · original completion'},
  intervention:{title:'A separate internal intervention',detail:'The authors reduced Texas-related activations and injected California-related features found using an Oakland prompt. The question about Dallas stayed fixed.',source:CIRCUIT_REPORTED.california.source,location:'Swapping alternative features'},
  swappedOutput:{title:'Reported completion after the swap: Sacramento',detail:'After the internal swap, the authors reported Sacramento. This separate summary shows the intervention and its outcome, not a newly traced route or a measured effect size.',source:CIRCUIT_REPORTED.california.source,location:'Swapping alternative features'},
 };
 return evidence[node];
}
