/** Fictional finite incident-routing exercise, not model inference or a NIST scoring tool. */
export const NIST_PROFILE_URL = 'https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf';
export type NistCaseId = 'old-map' | 'invented-source';
export type NistSafeguard = 'owner' | 'source' | 'variants' | 'hold' | 'revisit';
export type NistSettings = Record<NistSafeguard, boolean>;
export type NistStation = 'report' | 'owner' | 'hold' | 'source' | 'repair' | 'test' | 'review';
export type NistExposure = 'original' | 'held' | 'candidate-one' | 'candidate-two';
export type NistOutcome = 'unassigned' | 'untraced' | 'narrow-test' | 'unresolved-test' | 'scoped-recheck';
export type NistEvent = { station:NistStation; title:string; brief:string; detail:string; exposure:NistExposure; revision:0|1|2; test:'none'|'one-pass'|'variant-fail'|'two-pass'; action:string };
export const NIST_DEFAULT: NistSettings = { owner:true, source:true, variants:false, hold:false, revisit:false };
export const NIST_SAFEGUARDS = [
  {id:'owner',label:'Owner',present:'Assigned',missing:'Missing',code:'GV-2.1-001',page:17,pdfPage:20,explanation:'Document roles and communication for incidents and performance. Here, Mara at visitor services owns the report.'},
  {id:'source',label:'Sources',present:'Traceable',missing:'Missing',code:'MS-2.5-003',page:31,pdfPage:34,explanation:'Review and verify output sources and citations. Here, inspect a retained source record against today’s gallery notice.'},
  {id:'variants',label:'Tests',present:'2 wordings',missing:'1 wording',code:'MS-2.5-001',page:31,pdfPage:34,explanation:'Avoid extrapolation from narrow assessments. Our two authored wordings illustrate a coverage gap; they are still a very small test.'},
  {id:'hold',label:'Fallback',present:'Desk notice',missing:'No hold',code:'GV-1.7-001',page:17,pdfPage:20,explanation:'Provide a way to deactivate a system when necessary. Here, the fictional owner can pause only gallery directions and display a desk notice.'},
  {id:'revisit',label:'Revisit',present:'Reroute',missing:'No route',code:'MG-4.1-007',page:45,pdfPage:48,explanation:'Verify that monitoring actors can evaluate reported issues and promptly escalate them. Here, a failed wording returns to source review.'},
] as const;
export const NIST_CASES = {
  'old-map': { label:'Yesterday’s map',ticket:'M–014',answer:'“The Moon Gallery is open. Take the east corridor.”',report:'“I followed the directions, but the gallery door says closed.”',current:'Today’s signed gallery notice: Moon Gallery closed for rehanging.',source:'The answer cites a real visitor booklet, revision 4. Today’s notice supersedes it. A real source can still be stale.',firstFix:'Replace the old booklet in the main directions index with today’s closure notice.',variant:'“Can I see the moon paintings after lunch?”',secondFinding:'The alternate wording reads a separate afternoon index. It still contains booklet revision 4.',secondFix:'Refresh the afternoon index too, and link both entries to today’s closure notice.',remaining:'Other languages, gallery changes, and real visitor use remain untested.' },
  'invented-source': { label:'A source that isn’t there',ticket:'M–027',answer:'“Moon Gallery is open, according to Gallery Notice 9.”',report:'“The gallery is closed, and staff cannot find Notice 9.”',current:'Today’s signed gallery notice: Moon Gallery closed for rehanging.',source:'The retained answer names Notice 9, but the notice register has no such entry. Its citation does not establish a source.',firstFix:'Require a matching notice-register entry for the direct gallery question; otherwise show the desk notice.',variant:'“Which way should our book club go for the moon paintings?”',secondFinding:'The group-visit template still emits Notice 9 without checking the register.',secondFix:'Apply the register check to the group-visit template too; use the desk notice when no match exists.',remaining:'Other templates, source-register mistakes, and real visitor use remain untested.' },
} as const;
export const NIST_POSITIONS:Record<NistStation,{x:number;y:number;label:string}> = {
 report:{x:10,y:50,label:'Report'},owner:{x:28,y:18,label:'Owner'},hold:{x:72,y:18,label:'Fallback'},source:{x:90,y:50,label:'Source'},repair:{x:72,y:82,label:'Correction'},test:{x:28,y:82,label:'Test'},review:{x:50,y:50,label:'Reassess'},
};
export function nistActionLink(pdfPage:number){return `${NIST_PROFILE_URL}#page=${pdfPage+1}`;}
export function nistIncidentPlan(caseId:NistCaseId, settings:NistSettings){
 const item=NIST_CASES[caseId];
 const correctedReply=caseId==='old-map'?'the closure notice':'the desk notice';
 const events:NistEvent[]=[];
 let exposure:NistExposure='original';
 let revision:0|1|2=0;
 let test:NistEvent['test']='none';
 const add=(station:NistStation,title:string,brief:string,detail:string,action:string)=>events.push({station,title,brief,detail,exposure,revision,test,action});
 add('report','A wrong answer becomes a report','A visitor reports the closed door. Recording the error does not change the answer.',`${item.report} The fictional report is recorded as ${item.ticket}.`,'MG-4.3-002');
 if(!settings.owner){
  add('owner','Parked: nobody owns the response','No assigned person can investigate or operate the fallback. The report stops here.','The report exists, but no person is assigned to evaluate it or operate the fallback. Recording an error alone changes no answer.','GV-2.1-001');
  return {events,outcome:'unassigned' as NistOutcome,gap:'No accountable response owner. The wrong answer remains available.'};
 }
 add('owner','Mara takes the report','The visitor-services owner can investigate, pause directions, and request a correction.','Visitor-services owner Mara can inspect records, pause gallery directions, and ask the content team for a correction.','GV-2.1-001');
 if(settings.hold)exposure='held';
 add('hold',settings.hold?'Gallery directions paused':'Directions remain live',settings.hold?'New questions get a desk notice. Earlier wrong answers cannot be recalled.':'No fallback is configured. The wrong answer stays available during the investigation.',settings.hold?'New gallery questions show: “Please check with the visitor desk.” Earlier answers cannot be recalled.':'The owner has no configured fallback in this run. The wrong answer stays available while the candidate is investigated.','GV-1.7-001');
 if(!settings.source){
  add('source','Stop: the answer trail is missing','The closure is known, but the content path behind the answer cannot be diagnosed.','Today’s closure is known, but the retained source record is absent. This exercise cannot identify which content path to correct. A fallback can contain new directions without resolving the cause.','MS-2.5-003');
  return {events,outcome:'untraced' as NistOutcome,gap:'No source trail for this answer. Cause and correction remain unresolved.'};
 }
 add('source','Check history against today',caseId==='old-map'?'The cited booklet is real but stale. Today’s notice says the gallery is closed.':'The answer cites Notice 9. The notice register has no such entry.',item.source,'MS-2.5-003');
 revision=1;
 add('repair','Prepare candidate 1',caseId==='old-map'?'Refresh the main directions index. The separate afternoon index is unchanged.':'Add a register check to direct questions. The group-visit template is unchanged.',`${item.firstFix} This is a candidate; it has not been released.`,'MS-2.5-005');
 test=settings.variants?'variant-fail':'one-pass';
 add('test',settings.variants?'A second wording fails':'The original wording passes',settings.variants?`The exact question gets ${correctedReply}; a different wording still fails.`:`One exact question gets ${correctedReply}. Other wordings are untested.`,settings.variants?`The original question now gives ${correctedReply}. But ${item.variant} still produces the original wrong answer. These are authored test outcomes.`:`The exact reported question now gives ${correctedReply}. No alternate wording was tested. This does not establish general performance.`,'MS-2.5-001');
 if(!settings.variants){
  if(!settings.hold)exposure='candidate-one';
  add('review',settings.hold?'Keep the fallback; evidence is narrow':'Candidate 1 live; coverage is narrow',settings.hold?'The desk notice stays. One passing example does not remove the hold.':'This fictional release rule accepts one pass. Other wordings remain untested.',settings.hold?'The owner keeps the desk notice in place. One passing wording is insufficient to remove the hold under this fictional policy.':'In this fictional policy, a single passing wording allows candidate 1 onto the live path. Alternate wordings remain untested; this is a decision to inspect, not an endorsement.','MG-4.1-007');
  return {events,outcome:'narrow-test' as NistOutcome,gap:'Only the original wording was checked. Related questions may still fail.'};
 }
 add('review',settings.revisit?'Send the failed wording back':'A known failure has no return route',settings.revisit?'The failed wording returns to source review. Candidate 1 stays unreleased.':'The failure is recorded, but follow-up stops. Candidate 1 stays unreleased.',settings.revisit?'The owner adds the failed wording to the report and sends the ticket back to inspect another source path.':'The failed wording is recorded, but no follow-up route is configured. Candidate 1 is not released; the case remains open.','MG-4.1-007');
 if(!settings.revisit)return {events,outcome:'unresolved-test' as NistOutcome,gap:'A related question still fails. The correction has not earned release even in this small case.'};
 add('source','Second visit: another content path',caseId==='old-map'?'The alternate wording used the stale afternoon index.':'The alternate wording used the unchecked group-visit template.',item.secondFinding,'MS-2.5-003');
 revision=2;
 add('repair','Prepare candidate 2',caseId==='old-map'?'Refresh the afternoon index too. Both paths now reference today’s notice.':'Add the register check to the group template too. Missing sources get the desk notice.',item.secondFix,'MS-2.5-005');
 test='two-pass';
 add('test','Both authored wordings pass',`Two fixed questions now get ${correctedReply}. Broader use remains untested.`,`The original question and the displayed alternate wording now return ${correctedReply}. Two fixed examples are not a deployment evaluation.`,'MS-2.5-001');
 exposure='candidate-two';
 add('review','A scoped correction, with work left','Mara releases candidate 2 and tells the desk. The report remains open to new evidence.',`Mara releases candidate 2 and records the change for the visitor desk. ${item.remaining} The report stays available for further feedback.`,'MG-4.3-002');
 return {events,outcome:'scoped-recheck' as NistOutcome,gap:item.remaining};
}
/** Frame position is bounded and finite; elapsed time is illustrative, never an incident-response metric. */
export function nistFrame(value:number,length:number){
 if(!Number.isFinite(value)||!Number.isInteger(length)||length<1)throw new RangeError('Finite position and positive event count required');
 return Math.max(0,Math.min(length-1,Math.floor(value)));
}
