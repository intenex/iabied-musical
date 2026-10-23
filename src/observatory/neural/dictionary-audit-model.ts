import {dictionaryForward,DICTIONARY_ACTIVITY_EPSILON,type DictionaryExample,type DictionaryModel,type Vec3} from './dictionary-model.ts';

export const DICTIONARY_AUDIT_SEED=49031;
export const DICTIONARY_AUDIT_COUNT=96;
/** Separate deterministic draws, with the same sampling rule as dictionaryData. Never used for training. */
export function dictionaryAuditExamples(directions:Vec3[],coupling:number):DictionaryExample[]{
 if(directions.length!==6||directions.some(v=>v.length!==3||v.some(x=>!Number.isFinite(x)))||!Number.isFinite(coupling)||coupling<0||coupling>1)throw new RangeError('Six finite generator directions and coupling in [0,1] are required.');
 let state=DICTIONARY_AUDIT_SEED;
 const random=()=>{state=(state+0x6D2B79F5)>>>0;let t=Math.imul(state^(state>>>15),1|state);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
 return Array.from({length:DICTIONARY_AUDIT_COUNT},()=>{
  const source=Array.from({length:6},()=>random()<.16?.35+random()*.8:0);
  if(random()<coupling)source[1]=source[0];
  const h:Vec3=[0,0,0];directions.forEach((d,j)=>d.forEach((value,k)=>h[k]+=value*source[j]));
  return {h,source};
 });
}
export function dictionaryAudit(model:DictionaryModel,directions:Vec3[],coupling:number,block:number,source:number){
 if(!Number.isInteger(block)||block<0||block>=6||!Number.isInteger(source)||source<0||source>=6)throw new RangeError('Choose one of six blocks and sources.');
 const examples=dictionaryAuditExamples(directions,coupling);
 const rows=examples.map((example,index)=>{
  const original=dictionaryForward(model,example.h),amount=example.source[source];
  const target=directions[source].map(value=>-value*amount) as Vec3;
  const clean=example.h.map((value,k)=>value+target[k]) as Vec3;
  const reencoded=dictionaryForward(model,clean);
  const erase=model.decoder[block].map(value=>-value*original.z[block]) as Vec3;
  const reencodeEffect=reencoded.reconstructed.map((value,k)=>value-original.reconstructed[k]) as Vec3;
  const mismatch=Math.hypot(...erase.map((value,k)=>value-target[k]));
  const reconstructionSquared=original.reconstructed.reduce((sum,value,k)=>sum+(value-example.h[k])**2,0);
  return {index,example,amount,activation:original.z[block],original:original.reconstructed,clean,target,erase,reencodeEffect,mismatch,reconstructionSquared,reencodeGap:Math.hypot(...erase.map((value,k)=>value-reencodeEffect[k]))};
 });
 function group(present:boolean){
  const selected=rows.filter(row=>(row.amount>0)===present),n=selected.length;
  return {n,rms:n?Math.sqrt(selected.reduce((sum,row)=>sum+row.mismatch**2,0)/n):null,quiet:selected.filter(row=>row.activation<=DICTIONARY_ACTIVITY_EPSILON).length,noEffect:selected.filter(row=>row.activation===0).length};
 }
 const extent=Math.max(.5,...rows.flatMap(row=>[...row.target,...row.erase,...row.reencodeEffect].map(Math.abs)))*1.2;
 const worst=[...rows].sort((a,b)=>b.mismatch-a.mismatch||a.index-b.index).map(row=>row.index);
 return {rows,present:group(true),absent:group(false),extent,worst,baselineRmse:Math.sqrt(rows.reduce((sum,row)=>sum+row.reconstructionSquared,0)/(3*rows.length))};
}
export type DictionaryAuditResult=ReturnType<typeof dictionaryAudit>;
