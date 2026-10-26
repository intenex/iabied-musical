/** A closed, fictional record exercise. No service, user document or research measurements. */
export const VERIFICATION_PAPER='https://arxiv.org/html/2004.07213v2';
export const EXAMPLE_LETTER='LETTER-7';
export const DELETION_DEADLINE=24;
export const STORAGE_LOCATIONS=['archive','backup'] as const;
export type StorageLocation=typeof STORAGE_LOCATIONS[number];
export type VerificationScope='letter'|'future';
export type VerificationPacketId='pledge'|'missing'|'retained'|'deleted';
export type CopyRecord={
 location:StorageLocation;letterId:string;recordId:string;createdHour:number;
 deletedHour?:number;presentHour?:number;
};
export type VerificationPacket={id:VerificationPacketId;label:string;description:string;inventoryComplete:boolean;records:readonly CopyRecord[]};
const archive:CopyRecord={location:'archive',letterId:EXAMPLE_LETTER,recordId:'A-17',createdHour:2,deletedHour:20};
export const VERIFICATION_PACKETS:readonly VerificationPacket[]=[
 {id:'pledge',label:'Only a promise',description:'A policy sheet. No records of this letter.',inventoryComplete:false,records:[]},
 {id:'missing',label:'A missing record',description:'An archive deletion entry. Nothing about the backup.',inventoryComplete:false,records:[archive]},
 {id:'retained',label:'A kept copy',description:'The archive entry and a backup observed at hour 30.',inventoryComplete:true,records:[archive,{location:'backup',letterId:EXAMPLE_LETTER,recordId:'B-08',createdHour:3,presentHour:30}]},
 {id:'deleted',label:'Both deletion entries',description:'A declared inventory and deletion entries for both copies.',inventoryComplete:true,records:[archive,{location:'backup',letterId:EXAMPLE_LETTER,recordId:'B-09',createdHour:3,deletedHour:22}]},
];
export function verificationPacket(id:VerificationPacketId){return VERIFICATION_PACKETS.find(packet=>packet.id===id)!;}
export type VerificationVerdict='promise'|'incomplete'|'contradicted'|'bounded-support'|'scope-gap';
export type VerificationReading={verdict:VerificationVerdict;title:string;detail:string;missing:readonly StorageLocation[];counterexamples:readonly CopyRecord[];supportedCopies:number};
/** Compare records to one precise claim. Record authenticity/completeness are assumptions, not outputs. */
export function assessVerification(packet:VerificationPacket,scope:VerificationScope='letter',deadline=DELETION_DEADLINE,letterId=EXAMPLE_LETTER):VerificationReading{
 if(!Number.isFinite(deadline)||deadline<0)throw new RangeError('A deadline must be a finite, nonnegative hour.');
 for(const record of packet.records){
  for(const hour of [record.createdHour,record.deletedHour,record.presentHour])if(hour!==undefined&&(!Number.isFinite(hour)||hour<0))throw new RangeError('Record times must be finite, nonnegative hours.');
  if(record.deletedHour!==undefined&&record.deletedHour<record.createdHour)throw new RangeError('A deletion cannot precede its copy.');
  if(record.presentHour!==undefined&&record.presentHour<record.createdHour)throw new RangeError('An observation cannot precede its copy.');
 }
 const records=packet.records.filter(record=>record.letterId===letterId);
 const missing=STORAGE_LOCATIONS.filter(location=>!records.some(record=>record.location===location));
 // A late deletion or a positive observation after the deadline is a counterexample.
 // An absent entry is deliberately never treated as a positive observation.
 const counterexamples=(scope==='future'?packet.records:records).filter(record=>(record.deletedHour!==undefined&&record.deletedHour>deadline)||(record.presentHour!==undefined&&record.presentHour>deadline));
 const supportedCopies=STORAGE_LOCATIONS.filter(location=>records.some(record=>record.location===location&&record.deletedHour!==undefined&&record.deletedHour<=deadline)).length;
 const allRecordedCopiesTimely=records.every(record=>record.deletedHour!==undefined&&record.deletedHour<=deadline);
 const common={missing,counterexamples,supportedCopies};
 if(counterexamples.length)return {...common,verdict:'contradicted',title:'A kept copy breaks the promise.',detail:`This packet records a copy of ${counterexamples[0].letterId} after hour ${deadline}. If the record is accurate, that upload misses the stated deadline.`};
 if(!records.length)return {...common,verdict:'promise',title:'A promise is still a promise.',detail:'There is no record of this letter here. That leaves the claim unestablished; it does not show that the letter was kept.'};
 if(missing.length||!packet.inventoryComplete||supportedCopies!==STORAGE_LOCATIONS.length||!allRecordedCopiesTimely)return {...common,verdict:'incomplete',title:'One deletion leaves a question.',detail:'A deletion entry covers one copy. Another declared copy is not established. A missing entry cannot tell you whether that copy was deleted or kept.'};
 if(scope==='future')return {...common,verdict:'scope-gap',title:'One letter cannot cover every future upload.',detail:`The supplied entries cover the declared copies of ${letterId}. They provide no records of future letters, other stores or future changes.`};
 return {...common,verdict:'bounded-support',title:'The entries support a smaller claim.',detail:`The declared archive and backup copies of ${letterId} have deletion entries within ${deadline} hours. That conclusion depends on accurate records and a complete inventory.`};
}
type Point={x:number;y:number};
export type VerificationFrame={stage:0|1|2|3|4;hour:number;letter:Point;archiveCopy:Point;backupCopy:Point;translation:number;stored:number;drawer:number};
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
function routePosition(route:readonly Point[],progress:number):Point{
 const lengths=route.slice(1).map((point,index)=>Math.hypot(point.x-route[index].x,point.y-route[index].y));
 let distance=lengths.reduce((sum,length)=>sum+length,0)*clamp(progress);
 for(let i=0;i<lengths.length;i++){if(distance<=lengths[i]){const t=distance/lengths[i];return {x:route[i].x+(route[i+1].x-route[i].x)*t,y:route[i].y+(route[i+1].y-route[i].y)*t};}distance-=lengths[i];}
 return route[route.length-1];
}
export function verificationFrame(progress:number):VerificationFrame{
 if(!Number.isFinite(progress))throw new RangeError('Progress must be finite.');
 const p=Math.max(0,Math.min(4,progress));
 const move=clamp(p),store=clamp(p-1);
 return {stage:Math.min(4,Math.floor(p)) as VerificationFrame['stage'],hour:p<=1?p:p<=2?1+(p-1)*2:p<=3?3+(p-2)*21:24+(p-3)*6,
  letter:{x:48+move*112,y:143},archiveCopy:routePosition([{x:207,y:143},{x:249,y:143},{x:249,y:104},{x:310,y:104}],store),
  backupCopy:routePosition([{x:207,y:143},{x:249,y:143},{x:249,y:224},{x:310,y:224}],store),translation:clamp(p-.65),stored:store,drawer:clamp((p-2.8)/1.2)};
}
export function copyObservation(record:CopyRecord|undefined,hour:number):'not-created'|'unknown'|'deletion-entry'|'present'{
 if(!Number.isFinite(hour)||hour<0)throw new RangeError('Observation time must be a finite, nonnegative hour.');
 if(!record)return 'unknown';
 if(hour<record.createdHour)return 'not-created';
 // A positive observation overrides a deletion entry: a log entry cannot erase a counterexample.
 if(record.presentHour!==undefined&&hour>=record.presentHour)return 'present';
 if(record.deletedHour!==undefined&&hour>=record.deletedHour)return 'deletion-entry';
 return 'unknown';
}
