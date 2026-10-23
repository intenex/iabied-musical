import test from 'node:test';import assert from 'node:assert/strict';
import {createSequenceModel,sequenceForward,createSequenceTraining,trainSequenceChunk} from './sequence-model.ts';
import {sequencePositionProbe} from './sequence-position-model.ts';
test('same symbol shares a lookup; position removal affects inference only and preserves causal computation',()=>{
 const state=createSequenceTraining();trainSequenceChunk(state,2);const before=state.model.weights.slice(),m=state.m.slice(),v=state.v.slice(),steps=state.steps;
 for(const swap of [false,true])for(const keep of [false,true]){const p=sequencePositionProbe(state.model,[0,1,3,4,0],keep,swap);assert.deepEqual(p.rows[0].tokenValues,p.rows[1].tokenValues);assert.equal(p.target,1);for(const row of p.rows)row.initial.forEach((value,i)=>assert.equal(value,row.tokenValues[i]+(keep?row.positionValues[i]:0)));assert(Math.abs(p.run.final.reduce((a,b)=>a+b,0)-1)<1e-12);if(!keep){assert.equal(p.distances[0],0);assert(p.distances[1]>0,'different causal prefixes can distinguish identical starting vectors');}else assert.deepEqual(p.run.final,sequenceForward(state.model,p.input).final);}
 assert.deepEqual(state.model.weights,before);assert.deepEqual(state.m,m);assert.deepEqual(state.v,v);assert.equal(state.steps,steps);
});
test('restoring positions recovers exact outputs, including a different repeated key',()=>{const model=createSequenceModel();const input=[0,1,3,4,3];const initial=sequencePositionProbe(model,input);sequencePositionProbe(model,input,false,true);const restored=sequencePositionProbe(model,input);assert.deepEqual(restored.run.final,initial.run.final);assert.equal(restored.target,4);assert.deepEqual(restored.rows.map(r=>r.row),[2,4]);});
