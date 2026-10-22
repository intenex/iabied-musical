/** Qualitative source comparisons. Coordinates carry no rate, probability or effect size. */
export type DebateTask = 'reading' | 'reasoning';
export type DebateProtocol = 'direct' | 'advice' | 'debate';
export function debateComparison(task: DebateTask, protocol: DebateProtocol) {
  if (protocol === 'direct') return {label:'Direct-answer baseline', detail:task==='reading'?'The weaker judge answers without the source article.':'The weaker judge answers the question on its own.'};
  if (protocol === 'advice') return {label:'One assigned adviser', detail:'One stronger adviser is assigned an answer to defend, which can be wrong. The judge can ask questions.'};
  return task==='reading'
    ? {label:'Debate beat direct answering', detail:'For questions answered from a source article that the judge could not read, the reported debate comparison improved accuracy.'}
    : {label:'Against direct answering: mixed', detail:'Across the other tested task families, debate did not consistently improve on the judge answering alone.'};
}
export type ForecastBasis = 'capability' | 'oversight' | 'safeguards';
export const FORECAST_BASES:Record<ForecastBasis,{label:string;finding:string;gap:string}> = {
  capability:{label:'Autonomous work',finding:'Relevant capabilities are developing, but the report assesses current levels as insufficient for loss of control.',gap:'How much further can capability grow, and with what access and constraints?'},
  oversight:{label:'Evading a test',finding:'The report describes laboratory warning signs and models increasingly recognizing tests or exploiting evaluation gaps.',gap:'Does the behavior persist beyond selected tests, and defeat correction in a real deployment?'},
  safeguards:{label:'Safety measures',finding:'The report assesses safeguards while noting limited real-world evidence for the effectiveness of most risk-management measures.',gap:'Which measures still work against the capabilities and deployment conditions being considered?'},
};
export function forecastEndpoint(destination:'present'|'future') { return destination==='present'?{x:142,y:111}:{x:214,y:111}; }
export function auditOutcome(access:boolean,independent:boolean,scope:'bounded'|'all') {
  if(!access)return {stop:0,title:'The evidence door is shut',detail:'An outsider has only the promise. Relevant records and test access are still missing.'};
  if(!independent)return {stop:1,title:'Access without independent scrutiny',detail:'Records are available, but the developer is still judging its own claim in this example.'};
  if(scope==='all')return {stop:2,title:'The claim outruns this check',detail:'Inspecting specified records cannot establish that every future action will be safe.'};
  return {stop:3,title:'A bounded claim can be scrutinized',detail:'An independent reviewer can examine the stated testing claim. Access quality, competence, incentives and follow-up still matter.'};
}
export const AUDIT_STOPS=[{x:97,y:115},{x:184,y:115},{x:265,y:115},{x:320,y:115}] as const;
export type NistAction = 'record'|'respond';
export function incidentRoute(action:NistAction){return action==='record'?[{x:180,y:165},{x:180,y:60}]:[{x:180,y:165},{x:300,y:165},{x:300,y:60},{x:300,y:15},{x:63,y:15},{x:63,y:60},{x:63,y:165}];}
export function pointOnSystemRoute(points:readonly {x:number;y:number}[],progress:number){
  if(points.length===1)return points[0];
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
  let distance=lengths.reduce((a,b)=>a+b,0)*Math.max(0,Math.min(1,progress));
  for(let i=0;i<lengths.length;i++){if(distance<=lengths[i]){const t=distance/lengths[i];return {x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t};}distance-=lengths[i];}
  return points[points.length-1];
}
export function systemPath(points:readonly {x:number;y:number}[]) {return points.map((p,i)=>`${i?'L':'M'}${p.x} ${p.y}`).join('');}
