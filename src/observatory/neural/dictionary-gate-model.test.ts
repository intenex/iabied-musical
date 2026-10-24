import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionaryGateLine} from './dictionary-gate-model.ts';
import {createDictionary,dictionaryData,trainDictionary,type DictionaryModel,type Vec3} from './dictionary-model.ts';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
// Independent scalar arithmetic, deliberately not calling dictionaryForward.
function oracle(model:DictionaryModel,input:Vec3,block:number){
 const terms=[model.encoder[block][0]*input[0],model.encoder[block][1]*input[1],model.encoder[block][2]*input[2]];
 const pre=terms[0]+terms[1]+terms[2]+model.encoderBias[block],strength=Math.max(0,pre);
 return {terms,pre,strength,contribution:[strength*model.decoder[block][0],strength*model.decoder[block][1],strength*model.decoder[block][2]]};
}
test('every block and coordinate at three real checkpoints agrees with independent encoder and decoder arithmetic',()=>{
 const data=dictionaryData(),start=createDictionary(),trained=trainDictionary(start,data.train,.035,0,450),end=trainDictionary(trained.model,data.train,.035,450,1550);
 for(const model of [start,trained.model,end.model])for(const input of data.heldout.filter((_,j)=>j%8===0).map(p=>p.h))for(let block=0;block<6;block++)for(let axis=0;axis<3;axis++){
  const frozen=JSON.stringify({model,input}),line=dictionaryGateLine(model,input,block,axis);
  for(const value of [-line.extent,-line.extent*.4,0,line.extent*.7,line.extent,input[axis]]){
   const actual=line.read(value),edited=[...input] as Vec3;edited[axis]=value;
   const expected=oracle(model,edited,block);near(actual.pre,expected.pre);near(actual.strength,expected.strength);actual.terms.forEach((v,k)=>near(v,expected.terms[k]));actual.contribution.forEach((v,k)=>near(v,expected.contribution[k]));
   actual.input.forEach((v,k)=>near(v,k===axis?value:input[k]));
   near(line.weight*value+line.fixed,actual.pre);assert.ok(actual.strength<=line.maxStrength+1e-10);
  }
  assert.equal(JSON.stringify({model,input}),frozen);
  if(line.reachable){assert.ok(line.crossing!==null);near(line.read(line.crossing).pre,0);assert.ok(line.samples.some(r=>r.input[axis]===line.crossing),'Exact kink is included, not rounded by sample interpolation.');}
 }
});
test('positive and negative detector weights switch in opposite directions; bias sets the threshold',()=>{
 const model=createDictionary();model.encoder[0]=[2,-3,0];model.encoderBias[0]=-.4;model.decoder[0]=[0,0,1];
 const input:Vec3=[0,0,.7],positive=dictionaryGateLine(model,input,0,0),negative=dictionaryGateLine(model,input,0,1);
 near(positive.crossing!, .2);assert.equal(positive.read(.1).strength,0);near(positive.read(.3).strength,.2);
 near(negative.crossing!, - .4/3);assert.equal(negative.read(0).strength,0);near(negative.read(-.2).strength,.2);
 assert.deepEqual(positive.read(.3).contribution,[0,0,positive.read(.3).strength]);
 const zero=dictionaryGateLine(model,input,0,2);assert.equal(zero.crossing,null);assert.equal(zero.reachable,false);near(zero.read(-1).strength,zero.read(1).strength);
});
test('unreachable thresholds, dead gates, zero detector and tiny nonzero weights stay truthful',()=>{
 const model=createDictionary(),input:Vec3=[0,0,0];model.encoder[0]=[1,0,0];model.encoderBias[0]=-100;
 const outside=dictionaryGateLine(model,input,0,0);assert.equal(outside.reachable,false);assert.equal(outside.crossing,100);assert.ok(outside.samples.every(r=>r.strength===0));
 model.encoder[0]=[0,0,0];model.encoderBias[0]=.25;const constant=dictionaryGateLine(model,input,0,0);assert.ok(constant.samples.every(r=>r.strength===.25));assert.equal(constant.crossing,null);
 model.encoder[0]=[1e-15,0,0];model.encoderBias[0]=-1e-16;const tiny=dictionaryGateLine(model,input,0,0);near(tiny.crossing!,.1);assert.equal(tiny.reachable,true);assert.ok(tiny.read(.5).strength>0);
});
test('probe rejects invalid choices without mutating inputs, and includes large original coordinates',()=>{
 const model=createDictionary(),input:Vec3=[12,-3,8],line=dictionaryGateLine(model,input,3,2);
 assert.ok(line.extent>=12);assert.deepEqual(line.read(input[2]).input,input);
 assert.throws(()=>line.read(NaN));assert.throws(()=>line.read(Infinity));assert.throws(()=>line.read(line.extent+.1));assert.throws(()=>dictionaryGateLine(model,input,6,0));assert.throws(()=>dictionaryGateLine(model,input,0,3));assert.throws(()=>dictionaryGateLine(model,[NaN,0,0],0,0));
});
