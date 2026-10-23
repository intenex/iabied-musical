/** Published qualitative cases; diagram geometry is authored, never an activation scale. */
export const FEATURE_PAPER='https://transformer-circuits.pub/2024/scaling-monosemanticity/index.html';
export const FEATURE_SOURCES={
 activation:`${FEATURE_PAPER}#assessing-tour`,
 clamp:`${FEATURE_PAPER}#assessing-tour-influence`,
 misses:'https://transformer-circuits.pub/2024/july-update/index.html#feature-sensitivity-analysis',
 sensitivity:'https://transformer-circuits.pub/2024/july-update/index.html#feature-sensitivity',
} as const;
export type FeatureCaseId='bridge'|'transit';
export type FeatureLens='observe'|'clamp'|'misses';
export const FEATURE_CASES={
 bridge:{label:'Golden Gate Bridge',feature:'34M/31164353',browserId:'34M_31164353',clamp:10,
  contexts:'References to the San Francisco bridge; weaker responses also included related landmarks and other bridges.',
  input:'Bridge references',before:'The selected feature is inactive in the intervention context.',after:'The response becomes bridge-themed; in the showcased example, the model identifies itself as the bridge.',
  conclusion:'Forcing a feature can change what the model says about itself. That response does not establish a prior identity or a hidden wish.',
 },
 transit:{label:'Transit infrastructure',feature:'1M/3',browserId:'1M_3',clamp:5,
  contexts:'Trains, ferries, tunnels and bridges appear among activating contexts. The feature also responds to fictional wormholes.',
  input:'Transport contexts',before:'The published comparison does not mention a bridge without this intervention.',after:'With the feature clamped, the response introduces a bridge.',
  conclusion:'A label summarizes a pattern. “Transit infrastructure” spans several kinds of input; it is not a single keyword detector.',
 },
} as const;
export const TRANSIT_MISS={
 feature:'1M/3',concept:'Transit infrastructure',
 summary:'A passage discusses port traffic, a ring road around a city, commuting routes, and techniques for building tunnels.',
 activation:'No activation on any token in this published snippet.',
 method:'Claude 3.5 Sonnet rated the passage highly relevant. The authors also spot-checked the broader filtering method with humans.',
} as const;
export function featureEvidence(lens:FeatureLens,selected:FeatureCaseId){
 // The July follow-up had insufficient Golden Gate Bridge data. Never invent a bridge miss.
 const caseId=lens==='misses'?'transit':selected;
 return {caseId,item:FEATURE_CASES[caseId],source:FEATURE_SOURCES[lens==='observe'?'activation':lens]};
}
