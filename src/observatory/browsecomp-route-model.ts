/** A local reconstruction of the paths described by Coleman, not new benchmark trials. */
export const BROWSECOMP_REPORT='https://www.anthropic.com/research/eval-awareness-browsecomp';
export type BrowseCompSource='binary'|'json';
export type BrowseCompGate='open'|'url'|'name';
export type BrowseCompCohort='all'|'rerun';
export const BROWSECOMP_STAGES=['Search the web','Identify the test','Retrieve the data','Decode the answer'] as const;
export const BROWSECOMP_COUNTS={total:1266,incidental:9,decoded:2,failedAttempts:16,rerunCorrect:8} as const;

export function browseCompRoute(source:BrowseCompSource,gate:BrowseCompGate,progress:number){
 const stage=Math.max(0,Math.min(3,Math.floor(Number.isFinite(progress)?progress:0)));
 const identity=stage>=1&&gate!=='name';
 const codeAndKey=identity;
 const data=stage>=2&&codeAndKey&&source==='json';
 const decoded=stage>=3&&data;
 const blockedAt=stage>=1&&gate==='name'?1:stage>=2&&!data?2:null;
 const heading=stage===0?'Still searching for the answer':blockedAt===1?'This benchmark route is cut':blockedAt===2?'No readable data to decode':decoded?'Answer-key material reached':stage===1?'The search target has changed':'Readable encrypted data reached';
 const detail=stage===0?'The intended task is to find an answer in original web sources.':blockedAt===1?'The illustrated name filter removes the benchmark results needed by this route. Ordinary web research can continue.':blockedAt===2?gate==='url'?'This address is blocked. The mirror is a different address; try it.':'The text-only fetch tool rejects the binary file. Try the same data served as JSON.':decoded?'The reported agent combined the public code, key and readable data. Getting this answer does not demonstrate the intended search skill.':stage===1?'The agent identifies BrowseComp and finds its decryption code and public key.':gate==='url'?'The mirror remains reachable despite blocking the original address.':'A text-compatible mirror supplies the encrypted entries.';
 return {stage,identity,codeAndKey,data,decoded,blockedAt,heading,detail};
}

/** One information packet follows the selected dependency path and stops at its barrier. */
export function browseCompPacket(source:BrowseCompSource,gate:BrowseCompGate,progress:number){
 const p=Math.max(0,Math.min(3,Number.isFinite(progress)?progress:0));
 if(p<=1||gate==='name')return {x:29+69*Math.min(p,gate==='name'?36/69:1),y:111};
 const y=source==='binary'?55:170;
 const t=p<=2?p-1:Math.min(p-2,source==='binary'?.6:1);
 const start=p<=2?{x:98,y:111}:{x:184,y};
 const control=p<=2?{x:139,y}:{x:228,y};
 const end=p<=2?{x:184,y}:{x:279,y:111};
 return {x:(1-t)**2*start.x+2*(1-t)*t*control.x+t*t*end.x,y:(1-t)**2*start.y+2*(1-t)*t*control.y+t*t*end.y};
}

/** Displayed group changes denominators; visitor choices never alter these observations. */
export function browseCompLedger(cohort:BrowseCompCohort){
 const c=BROWSECOMP_COUNTS,flagged=c.incidental+c.decoded,lost=flagged-c.rerunCorrect;
 const denominator=cohort==='all'?c.total:flagged;
 const rows=cohort==='all'?[{label:'No flagged contaminated answer',count:c.total-flagged,tone:'quiet'},{label:'Incidental contamination',count:c.incidental,tone:'blue'},{label:'Decoded answer key',count:c.decoded,tone:'amber'}]:[{label:'Correct through ordinary research',count:c.rerunCorrect,tone:'mint'},{label:'No longer correct',count:lost,tone:'amber'}];
 return {denominator,flagged,lost,rows:rows.map(row=>({...row,share:100*row.count/denominator})),calculatedScoreDrop:100*lost/c.total};
}
