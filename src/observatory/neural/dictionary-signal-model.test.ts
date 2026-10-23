import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionarySignalComparison,copySignalDictionary} from './dictionary-signal-model.ts';
import {createDictionary,dictionaryData,trainDictionary,type DictionaryModel,type Vec3} from './dictionary-model.ts';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
// Independent matrix oracle: do not call the production forward or comparison functions.
function oracle(model:DictionaryModel,h:Vec3){const z=model.encoder.map((w,j)=>Math.max(0,w.reduce((s,w,k)=>s+w*h[k],model.encoderBias[j])));return {z,output:[0,1,2].map(k=>model.decoder.reduce((s,d,j)=>s+d[k]*z[j],model.decoderBias[k]))};}
test('all mixtures, removals and block edits agree with independent full 3D arithmetic',()=>{
 const data=dictionaryData(),models=[createDictionary(),trainDictionary(createDictionary(),data.train,.035,0,700).model];
 for(const model of models)for(let mask=0;mask<64;mask++)for(let source=0;source<6;source++)for(let block=0;block<6;block++){
  const strengths=Array.from({length:6},(_,j)=>(mask>>j&1)*.8),c=dictionarySignalComparison(model,data.directions,strengths,source,block);
  const input=[0,1,2].map(k=>data.directions.reduce((s,d,j)=>s+d[k]*strengths[j],0)) as Vec3;
  const clean=input.map((x,k)=>x-data.directions[source][k]*strengths[source]) as Vec3,a=oracle(model,input),b=oracle(model,clean);
  c.original.z.forEach((v,j)=>near(v,a.z[j]));c.withoutSource.z.forEach((v,j)=>near(v,b.z[j]));
  const edited=a.output.map((x,k)=>x-model.decoder[block][k]*a.z[block]);
  c.withoutBlock.forEach((x,k)=>near(x,edited[k]));near(c.gap,Math.hypot(...b.output.map((x,k)=>x-edited[k])));
  for(const vector of [input,clean,a.output,b.output,edited])assert.ok(vector.every(x=>Math.abs(x)<=c.extent));
 }
});
test('source absent means unchanged re-encoding; a silent block means unchanged decoder output',()=>{
 const model=createDictionary(),data=dictionaryData(),frozen=JSON.stringify(model);model.encoderBias[4]=-100;
 const c=dictionarySignalComparison(model,data.directions,[.8,0,0,0,0,0],1,4);
 assert.deepEqual(c.input,c.clean);assert.deepEqual(c.original,c.withoutSource);assert.deepEqual(c.withoutBlock,c.original.reconstructed);
 const copy=copySignalDictionary(model);copy.encoder[0][0]=999;copy.decoderBias[2]=999;assert.notEqual(model.encoder[0][0],999);assert.notEqual(model.decoderBias[2],999);
 model.encoderBias[4]=JSON.parse(frozen).encoderBias[4];assert.equal(JSON.stringify(model),frozen);
});
test('a purpose-built one-to-one dictionary matches source removal exactly without implying learned identity',()=>{
 const axes:Vec3[]=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];
 const model:DictionaryModel={encoder:axes,decoder:axes,encoderBias:Array(6).fill(0),decoderBias:[0,0,0]};
 const c=dictionarySignalComparison(model,axes,[.8,.8,0,0,0,0],0,0);near(c.gap,0);near(c.sourceEffect[0],-.8);
 const wrong=dictionarySignalComparison(model,axes,[.8,.8,0,0,0,0],0,1);assert.ok(wrong.gap>1);
 assert.throws(()=>dictionarySignalComparison(model,axes,[NaN,0,0,0,0,0],0,0));
});
