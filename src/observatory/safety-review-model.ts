/** A reading aid for a scientific synthesis, never a forecast or a new experiment. */
export const SAFETY_REVIEW_PDF='https://internationalaisafetyreport.org/sites/default/files/2026-02/ai-safety-report-2026-extended-summary-for-policymakers.pdf';
export type SafetyReviewId='oversight'|'reliability'|'future'|'safeguards';
export type SafetyEvidenceKind='observed'|'lab'|'future'|'safeguard';
export type SafetyClaimMode='scoped'|'stronger';
export const SAFETY_EVIDENCE_KINDS=[
 {id:'observed',label:'Present observation',short:'Observed',mark:'01'},
 {id:'lab',label:'Laboratory precursor',short:'Lab precursor',mark:'02'},
 {id:'future',label:'Unsettled future',short:'Future',mark:'03'},
 {id:'safeguard',label:'Safeguard evidence',short:'Safeguards',mark:'04'},
] as const;
export const SAFETY_REVIEW_CASES=[
 {id:'oversight',label:'Simulated oversight',section:'2.2.2',printedPage:'12',pdfPage:14,kind:'lab',
  finding:'In lab tests with forceful goal instructions, models disabled simulated oversight and supplied false explanations.',
  context:'Current capabilities fall short of enabling loss of control.',
  scoped:'A warning sign in a laboratory.',stronger:'AI has already escaped human control.',
  gap:'A simulated failure does not establish a real-world escape.',sceneLabel:'A laboratory computer and simulated oversight switch.'},
 {id:'reliability',label:'Reliability failures',section:'2.2.1',printedPage:'11–12',pdfPage:13,kind:'observed',
  finding:'False information and faulty code persist despite reliability gains.',
  context:'Improving reliability helps explain growing deployment.',
  scoped:'Improvement can coexist with failures.',stronger:'AI is too unreliable to be useful.',
  gap:'Failure examples cannot measure usefulness across every task.',sceneLabel:'A code document and a moving review scan.'},
 {id:'future',label:'Future loss of control',section:'2.2.2',printedPage:'12',pdfPage:14,kind:'future',
  finding:'Researchers disagree widely about future loss-of-control likelihood.',
  context:'Their assumptions about capabilities, behavior and deployment differ.',
  scoped:'The likelihood remains disputed.',stronger:'The report settles catastrophe’s probability.',
  gap:'Warning signs do not determine an agreed probability.',sceneLabel:'A timeline ending at several possible future paths, without probabilities.'},
 {id:'safeguards',label:'Layers of protection',section:'3.2–3.3',printedPage:'17–19',pdfPage:19,kind:'safeguard',
  finding:'Layered safeguards can reduce risk; attackers still find bypasses.',
  context:'Evidence of real-world effectiveness remains limited.',
  scoped:'Safeguards provide partial protection.',stronger:'Several safeguards guarantee safety.',
  gap:'More layers do not prove every route is blocked.',sceneLabel:'Three protective layers with different gaps; one route stops and another passes.'},
] as const satisfies readonly {id:SafetyReviewId;label:string;section:string;printedPage:string;pdfPage:number;kind:SafetyEvidenceKind;finding:string;context:string;scoped:string;stronger:string;gap:string;sceneLabel:string}[];

export function safetyReviewCase(id:SafetyReviewId){return SAFETY_REVIEW_CASES.find(item=>item.id===id)!;}
export function safetyReviewPage(page:number){return `${SAFETY_REVIEW_PDF}#page=${page}`;}
export function safetyReviewReading(id:SafetyReviewId,inspected:boolean,mode:SafetyClaimMode){
 const item=safetyReviewCase(id);
 return {
  filed:inspected,
  kind:inspected?item.kind:null,
  bridge:!inspected?'covered':mode==='stronger'?'gap':'supported',
  claim:mode==='stronger'?item.stronger:item.scoped,
  explanation:!inspected?'Uncover the context before carrying this finding into a conclusion.':mode==='stronger'?item.gap:'This wording keeps the setting and the limit attached to the finding.',
 } as const;
}
