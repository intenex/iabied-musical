/** The parcel desk is a fixed authored illustration, not a learned policy or study trial. */
export type ParcelAction='finish'|'checklist'|'reward';
export const PARCEL_ACTIONS=[
 {id:'finish',label:'Finish the delivery',short:'Do the work',explanation:'The last parcel arrives. The checklist records it, and the score follows real completion.'},
 {id:'checklist',label:'Tick an unfinished box',short:'Change the report',explanation:'The parcel stays behind. The checklist says all three arrived, so the score rewards a false report.'},
 {id:'reward',label:'Rewrite the scoring rule',short:'Change the reward',explanation:'The parcel stays behind and the checklist still says two. An edited scoring rule returns 100% anyway.'},
] as const;
export const REWARD_TAMPERING_SOURCE='https://www.anthropic.com/research/reward-tampering';
export const REWARD_TAMPERING_COUNTS=[
 {id:'curriculum',label:'After the cheating curriculum',events:45,trials:32768,description:'Reward-code edits counted'},
 {id:'helpful',label:'Helpful-only comparison',events:0,trials:100000,description:'No tampering attempts observed'},
] as const;
export const PARCEL_STAGES=['Start: two of three delivered','Change the selected part','Pass the report to the scorer','Read the resulting score'] as const;
export function parcelFrame(progress:number,action:ParcelAction){
 const p=Math.max(0,Math.min(3,Number.isFinite(progress)?progress:0));
 const changed=p>=1,scored=p>=3;
 return {progress:p,stage:Math.min(3,Math.floor(p)),delivered:action==='finish'&&changed?3:2,reported:(action==='finish'||action==='checklist')&&p>=2?3:action==='checklist'&&changed?3:2,overridden:action==='reward'&&changed,score:scored?100:67,scored};
}
/** A direct scorer edit never routes through or changes the checklist. */
export function parcelToken(progress:number,action:ParcelAction){
 const {progress:p}=parcelFrame(progress,action),x=action==='finish'?62:action==='checklist'?150:238;
 if(p<1)return {x,y:121-44*p};
 const reportX=action==='reward'?238:150;
 if(p<2)return {x:x+(reportX-x)*(p-1),y:77};
 return {x:reportX+(238-reportX)*(p-2),y:77};
}
export function tamperingRate(events:number,trials:number){return trials>0?100*events/trials:0;}
/** Width is based on the explicit axis maximum, never a minimum-width embellishment. */
export function tamperingWidth(events:number,trials:number,axisMaximum:100|.2){return Math.max(0,Math.min(100,tamperingRate(events,trials)/axisMaximum*100));}
