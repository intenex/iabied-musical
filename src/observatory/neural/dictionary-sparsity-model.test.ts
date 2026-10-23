import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionarySparsityLine} from './dictionary-sparsity-model.ts';
import {createDictionary,dictionaryData,trainDictionary,type DictionaryModel} from './dictionary-model.ts';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);

test('coefficient edits and all objective terms agree with independent matrix arithmetic',()=>{
 const data=dictionaryData(),models=[createDictionary(),trainDictionary(createDictionary(),data.train,.035,0,700).model];
 for(const model of models){const original=JSON.stringify(model);for(const {h} of data.heldout)for(let block=0;block<6;block++)for(const lambda of [0,.035,.8]){
  const line=dictionarySparsityLine(model,h,block,lambda);
  const encoded=model.encoder.map((w,j)=>Math.max(0,w.reduce((sum,value,k)=>sum+value*h[k],model.encoderBias[j])));
  for(const strength of [0,encoded[block],line.best,line.maxStrength]){
   const z=encoded.map((v,j)=>j===block?strength:v),out=[0,1,2].map(k=>model.decoder.reduce((sum,v,j)=>sum+v[k]*z[j],model.decoderBias[k]));
   const mse=out.reduce((sum,v,k)=>sum+(v-h[k])**2,0)/3,penalty=lambda*z.reduce((a,b)=>a+b,0),r=line.read(strength);
   out.forEach((v,k)=>{near(v,r.reconstructed[k]);near(v-h[k],r.errors[k]);});near(mse,r.mse);near(penalty,r.penalty);near(mse+penalty,r.total);
  }
  near(line.current.strength,encoded[block]);assert.ok(line.maxStrength>=line.best&&line.maxStrength>=line.current.strength);
  for(const sample of line.samples)assert.ok(line.optimal.total<=sample.total+1e-10);
 }assert.equal(JSON.stringify(model),original);}
});
test('analytic minimum shrinks with pressure and reaches zero at the exact threshold',()=>{
 const model:DictionaryModel={encoder:Array.from({length:6},()=>[1,0,0]),encoderBias:Array(6).fill(-1),decoder:Array.from({length:6},()=>[1,0,0]),decoderBias:[0,0,0]};
 const input:[number,number,number]=[1,0,0],zero=dictionarySparsityLine(model,input,0,0),penalized=dictionarySparsityLine(model,input,0,.2);
 near(zero.best,1);near(penalized.best,.7);near(zero.zeroPressure,2/3);
 near(dictionarySparsityLine(model,input,0,2/3).best,0);near(dictionarySparsityLine(model,input,0,.8).best,0);
 const tiny=dictionarySparsityLine(model,input,0,2/3-1e-10).best;assert.ok(tiny>0&&tiny<1e-6,'A tiny positive optimum is not classified as zero.');
 // Interior derivative of the total objective must be zero; boundary derivative must be nonnegative.
 const epsilon=1e-5;near((penalized.read(penalized.best+epsilon).total-penalized.read(penalized.best-epsilon).total)/(2*epsilon),0);
 assert.ok(dictionarySparsityLine(model,input,0,.8).read(epsilon).total>=dictionarySparsityLine(model,input,0,.8).off.total);
});
test('zero decoder vector and inactive encoder are honest valid boundaries',()=>{
 const model=createDictionary();model.decoder[0]=[0,0,0];model.encoderBias[0]=-100;
 const line=dictionarySparsityLine(model,[.2,.3,.1],0,.4);near(line.best,0);near(line.current.strength,0);near(line.off.mse,line.read(1).mse);assert.ok(line.read(1).total>line.off.total);
 assert.throws(()=>line.read(-1));assert.throws(()=>line.read(NaN));assert.throws(()=>dictionarySparsityLine(model,[0,0,0],6,.1));assert.throws(()=>dictionarySparsityLine(model,[0,0,0],0,-1));
});
