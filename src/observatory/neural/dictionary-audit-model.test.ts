import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionaryAudit,dictionaryAuditExamples,DICTIONARY_AUDIT_COUNT,DICTIONARY_AUDIT_SEED} from './dictionary-audit-model.ts';
import {createDictionary,dictionaryData,trainDictionary,type DictionaryModel,type Vec3} from './dictionary-model.ts';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
function oracle(model:DictionaryModel,input:Vec3){
 const z=model.encoder.map((weights,j)=>Math.max(0,weights.reduce((sum,w,k)=>sum+w*input[k],model.encoderBias[j])));
 return {z,output:[0,1,2].map(k=>model.decoder.reduce((sum,d,j)=>sum+d[k]*z[j],model.decoderBias[k]))};
}
test('audit seed is separate; nonempty draws differ from training and inspected examples',()=>{
 assert.notEqual(DICTIONARY_AUDIT_SEED,503);assert.notEqual(DICTIONARY_AUDIT_SEED,1709);
 for(const coupling of [0,.25,.5,.75,1]){
  const data=dictionaryData(coupling),audit=dictionaryAuditExamples(data.directions,coupling),existing=new Set([...data.train,...data.heldout].map(row=>JSON.stringify(row.h)));
  assert.equal(audit.length,DICTIONARY_AUDIT_COUNT);assert.deepEqual(audit,dictionaryAuditExamples(data.directions,coupling));
  for(const row of audit){if(row.source.some(x=>x>0))assert.ok(!existing.has(JSON.stringify(row.h)));if(coupling===1)assert.equal(row.source[0],row.source[1]);}
 }
});
test('actual erasure, known target and separate re-encoding match independent arithmetic',()=>{
 const training=dictionaryData(),models=[createDictionary(),trainDictionary(createDictionary(),training.train,.035,0,700).model];
 for(const model of models)for(const coupling of [0,.5,1])for(let block=0;block<6;block++)for(let source=0;source<6;source++){
  const before=JSON.stringify(model),result=dictionaryAudit(model,training.directions,coupling,block,source);
  let squared=0;
  for(const row of result.rows){
   const a=oracle(model,row.example.h),target=training.directions[source].map(value=>-value*row.example.source[source]);
   const clean=row.example.h.map((value,k)=>value+target[k]) as Vec3,b=oracle(model,clean);
   const erase=model.decoder[block].map(value=>-value*a.z[block]);
   near(row.activation,a.z[block]);row.target.forEach((value,k)=>near(value,target[k]));row.erase.forEach((value,k)=>near(value,erase[k]));row.reencodeEffect.forEach((value,k)=>near(value,b.output[k]-a.output[k]));
   near(row.mismatch,Math.hypot(...erase.map((value,k)=>value-target[k])));near(row.reencodeGap,Math.hypot(...erase.map((value,k)=>value-(b.output[k]-a.output[k]))));
   squared+=a.output.reduce((sum,value,k)=>sum+(value-row.example.h[k])**2,0);
   for(const v of [target,erase,row.reencodeEffect])assert.ok(v.every(value=>Math.abs(value)<result.extent));
  }
  near(result.baselineRmse,Math.sqrt(squared/(3*result.rows.length)));
  for(const present of [true,false]){
   const group=present?result.present:result.absent,rows=result.rows.filter(row=>(row.amount>0)===present);
   assert.equal(group.n,rows.length);near(group.rms!,Math.sqrt(rows.reduce((sum,row)=>sum+row.mismatch**2,0)/rows.length));
   assert.equal(group.noEffect,rows.filter(row=>row.activation===0).length);assert.equal(group.quiet,rows.filter(row=>row.activation<=1e-6).length);
  }
  assert.equal(result.present.n+result.absent.n,96);assert.deepEqual(result.worst,[...result.rows].sort((a,b)=>b.mismatch-a.mismatch||a.index-b.index).map(row=>row.index));assert.equal(JSON.stringify(model),before);
 }
});
test('a silent dictionary cannot pass source-present tests by agreeing with itself',()=>{
 const model=createDictionary();model.encoderBias.fill(-100);
 const data=dictionaryData(),result=dictionaryAudit(model,data.directions,0,0,0);
 assert.ok(result.present.n>0);assert.ok(result.absent.n>0);assert.ok(result.present.rms!>.35);assert.equal(result.absent.rms,0);
 assert.equal(result.present.noEffect,result.present.n);assert.equal(result.present.quiet,result.present.n);
 assert.ok(result.rows.filter(row=>row.amount>0).every(row=>row.reencodeGap===0&&row.mismatch>0));
});
test('small nonzero strengths remain distinct from exact no-effect edits and invalid inputs fail',()=>{
 const model=createDictionary();model.encoder=model.encoder.map(()=>[0,0,0]);model.encoderBias.fill(1e-8);
 const data=dictionaryData(),result=dictionaryAudit(model,data.directions,0,0,0);
 assert.equal(result.present.quiet,result.present.n);assert.equal(result.present.noEffect,0);assert.equal(result.absent.noEffect,0);assert.ok(result.absent.rms!>0);
 for(const source of [-1,6,.5,NaN])assert.throws(()=>dictionaryAudit(model,data.directions,0,0,source),RangeError);
 for(const coupling of [-1,1.1,NaN])assert.throws(()=>dictionaryAuditExamples(data.directions,coupling),RangeError);
});
