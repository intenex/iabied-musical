import {createNetwork, forward, trainStep, type Network, type Point} from './model.ts';

/** A small, fully local model-selection experiment. No test-driven retries. */
export const AUDIT_PROTOCOL = Object.freeze({
  version: 'audit-selection-v1', trainSize: 96, auditSize: 12, finalSize: 256,
  labelFlipProbability: .14, threshold: .5, precommittedId: 0, bootstrapSize: 48,
  repeatDraws: 32, defaultSeed: 1,
});
export const AUDIT_SEEN_KEY='observatory.audit-selection.seen.v1';
/** Skip known tests using only seen-ID metadata, never their outcomes. */
export function nextUnseenSeed(seed:number,seen:ReadonlySet<number>):number|null{
  for(let offset=1;offset<=9999;offset++){const next=(seed-1+offset)%9999+1;if(!seen.has(next))return next;}
  return null;
}
export type CandidateSpec = Readonly<{id:number; width:number; updates:number; rate:number; initSeed:number; bootstrapSeed:number}>;
export type Candidate = Readonly<{spec:CandidateSpec; network:Network; training:Score; uniqueTrainingCases:number}>;
export type Score = Readonly<{correct:number; total:number; accuracy:number}>;
export type AuditStudy = Readonly<{seed:number; train:Point[]; audit:Point[]; candidates:Candidate[]; auditScores:Score[]}>;
export type SelectionEvent = Readonly<{available:number; candidateId:number}>;
export type Commitment = Readonly<{
  protocol:string; seed:number; candidateId:number; available:number;
  selectedSpec:CandidateSpec; selectedWeights:Network; auditScores:Score[];
  history:SelectionEvent[]; prediction:'lower'|'similar'|'higher';
}>;
export type FinalReceipt = Readonly<{
  commitment:Commitment; final:Point[]; scores:Score[]; selected:Score;
  baseline:Score; gap:number; baselineGap:number;
}>;
export type RepeatedAudit = Readonly<{draw:number; winner:number; reported:number; independent:number; baselineReported:number; baselineIndependent:number}>;

/** Separate named deterministic streams. A stream's consumption cannot move another. */
export function streamSeed(seed:number, role:number, draw=0):number {
  let x=(seed^Math.imul(role+1,0x9e3779b9)^Math.imul(draw+1,0x85ebca6b))>>>0;
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
export function auditRandom(seed:number){
  let state=seed>>>0;
  return ()=>{state=(state+0x6d2b79f5)>>>0;let x=state;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296;};
}
export function generatedCases(seed:number,size:number):Point[]{
  const r=auditRandom(seed);
  return Array.from({length:size},()=>{
    const x=2*r()-1,y=2*r()-1,clean=Number(y>.45*Math.sin(Math.PI*x)+.12*x);
    return {x,y,label:r()<AUDIT_PROTOCOL.labelFlipProbability?1-clean:clean};
  });
}
export function candidateSpecs(seed:number):CandidateSpec[]{
  return Array.from({length:12},(_,id)=>Object.freeze({id,width:8,updates:512,rate:.6,
    initSeed:streamSeed(seed,10+id),bootstrapSeed:streamSeed(seed,60+id)}));
}
export function bootstrapCases(train:readonly Point[],seed:number):Point[]{
  const r=auditRandom(seed);
  return Array.from({length:AUDIT_PROTOCOL.bootstrapSize},()=>train[Math.floor(r()*train.length)]);
}
export function scoreCandidate(network:Network,data:readonly Point[]):Score{
  let correct=0;
  for(const p of data)correct+=Number(Number(forward(network,p.x,p.y).p>=AUDIT_PROTOCOL.threshold)===p.label);
  return Object.freeze({correct,total:data.length,accuracy:correct/data.length});
}
function freezeNetwork(network:Network):Network{
  network.w.forEach(Object.freeze);Object.freeze(network.w);Object.freeze(network.b);Object.freeze(network.v);
  return Object.freeze(network);
}
function finishStudy(seed:number,train:Point[],candidates:Candidate[]):AuditStudy{
  const audit=generatedCases(streamSeed(seed,2),AUDIT_PROTOCOL.auditSize);
  return Object.freeze({seed,train,audit,candidates,auditScores:candidates.map(c=>scoreCandidate(c.network,audit))});
}
function validateSeed(seed:number){
  if(!Number.isInteger(seed)||seed<1||seed>9999)throw new Error('Seed must be an integer from 1 to 9999.');
}
export function createAuditStudy(seed:number=AUDIT_PROTOCOL.defaultSeed):AuditStudy{
  validateSeed(seed);
  const train=generatedCases(streamSeed(seed,1),AUDIT_PROTOCOL.trainSize);
  const candidates=candidateSpecs(seed).map(spec=>{
    const fit=bootstrapCases(train,spec.bootstrapSeed);
    let network=createNetwork(spec.width,spec.initSeed);
    for(let step=0;step<spec.updates;step++)network=trainStep(network,fit,spec.rate);
    freezeNetwork(network);
    return Object.freeze({spec,network,training:scoreCandidate(network,fit),uniqueTrainingCases:new Set(fit).size});
  });
  return finishStudy(seed,train,candidates);
}
/** Identical arithmetic, yielding every 64 updates so preparation can paint and cancel. */
export async function prepareAuditStudy(seed:number,onProgress:(completed:number)=>void,signal:AbortSignal):Promise<AuditStudy>{
  validateSeed(seed);
  const train=generatedCases(streamSeed(seed,1),AUDIT_PROTOCOL.trainSize),candidates:Candidate[]=[];
  for(const spec of candidateSpecs(seed)){
    const fit=bootstrapCases(train,spec.bootstrapSeed);let network=createNetwork(spec.width,spec.initSeed);
    for(let step=0;step<spec.updates;step++){
      if(step%64===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted)throw new DOMException('Preparation cancelled','AbortError');}
      network=trainStep(network,fit,spec.rate);
    }
    freezeNetwork(network);candidates.push(Object.freeze({spec,network,training:scoreCandidate(network,fit),uniqueTrainingCases:new Set(fit).size}));
    onProgress(candidates.length);
  }
  return finishStudy(seed,train,candidates);
}
/** First ID wins ties. Never takes final data or final scores as an argument. */
export function auditWinner(scores:readonly Score[],available=scores.length):number{
  if(available<1||available>scores.length||!Number.isInteger(available))throw new Error('Invalid candidate count.');
  let best=0;for(let i=1;i<available;i++)if(scores[i].correct>scores[best].correct)best=i;
  return best;
}
export function commitSelection(study:AuditStudy,candidateId:number,available:number,history:readonly SelectionEvent[],prediction:Commitment['prediction']):Commitment{
  if(!Number.isInteger(available)||available<1||available>study.candidates.length||!Number.isInteger(candidateId)||candidateId<0||candidateId>=available)throw new Error('Choose an available candidate.');
  const candidate=study.candidates[candidateId];
  return Object.freeze({protocol:AUDIT_PROTOCOL.version,seed:study.seed,candidateId,available,
    selectedSpec:candidate.spec,selectedWeights:candidate.network,
    auditScores:Object.freeze(study.auditScores.map(s=>Object.freeze({...s}))) as unknown as Score[],
    history:Object.freeze(history.map(h=>Object.freeze({...h}))) as unknown as SelectionEvent[],prediction});
}
/** Only the explicit reveal path draws final examples or computes final scores. */
export function revealFinal(study:AuditStudy,commitment:Commitment):FinalReceipt{
  if(commitment.seed!==study.seed||commitment.protocol!==AUDIT_PROTOCOL.version||commitment.selectedWeights!==study.candidates[commitment.candidateId]?.network)throw new Error('Commitment does not match this frozen study.');
  const final=generatedCases(streamSeed(study.seed,3),AUDIT_PROTOCOL.finalSize);
  const scores=study.candidates.map(c=>scoreCandidate(c.network,final));
  const selected=scores[commitment.candidateId],baseline=scores[AUDIT_PROTOCOL.precommittedId];
  return Object.freeze({commitment,final,scores,selected,baseline,
    gap:study.auditScores[commitment.candidateId].accuracy-selected.accuracy,
    baselineGap:study.auditScores[AUDIT_PROTOCOL.precommittedId].accuracy-baseline.accuracy});
}
/** Prespecified draws 1–32; each has its own audit and independent 256-case sample. */
export function repeatFrozenAudits(study:AuditStudy):RepeatedAudit[]{
  return Array.from({length:AUDIT_PROTOCOL.repeatDraws},(_,draw)=>{
    const audits=generatedCases(streamSeed(study.seed,40,draw),AUDIT_PROTOCOL.auditSize);
    const tests=generatedCases(streamSeed(study.seed,41,draw),AUDIT_PROTOCOL.finalSize);
    const scores=study.candidates.map(c=>scoreCandidate(c.network,audits));
    const winner=auditWinner(scores),baseline=AUDIT_PROTOCOL.precommittedId;
    return Object.freeze({draw:draw+1,winner,reported:scores[winner].accuracy,
      independent:scoreCandidate(study.candidates[winner].network,tests).accuracy,
      baselineReported:scores[baseline].accuracy,
      baselineIndependent:scoreCandidate(study.candidates[baseline].network,tests).accuracy});
  });
}
export function summarizeRepeats(rows:readonly RepeatedAudit[]){
  const gaps=rows.map(r=>r.reported-r.independent),baselineGaps=rows.map(r=>r.baselineReported-r.baselineIndependent);
  const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
  const standardError=(values:number[])=>{const m=mean(values);return Math.sqrt(values.reduce((a,b)=>a+(b-m)**2,0)/(values.length-1)/values.length);};
  return {meanGap:mean(gaps),standardError:standardError(gaps),baselineMeanGap:mean(baselineGaps),baselineStandardError:standardError(baselineGaps),
    meanReported:mean(rows.map(r=>r.reported)),meanIndependent:mean(rows.map(r=>r.independent)),
    positive:gaps.filter(g=>g>0).length,zero:gaps.filter(g=>g===0).length,negative:gaps.filter(g=>g<0).length};
}
