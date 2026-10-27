import assert from 'node:assert/strict';
import test from 'node:test';
import {DISCOVERY_SPEC,createDiscovery,discoveryDataset,discoveryMetrics,discoveryNeuronExamples,discoverySourcePatterns,encodeDiscovery,inspectDiscovery,reconstructDiscovery,stepDiscovery} from './monosemantic-discovery-model.ts';

const data=discoveryDataset(),training=data.train.map(s=>s.values),testing=data.test.map(s=>s.values);
const initial=createDiscovery(),trained=stepDiscovery(initial,training,DISCOVERY_SPEC.epochs);

test('seeded data are genuinely sparse mixtures; held-out rows use a separate seed',()=>{
 assert.deepEqual(discoveryDataset(),data);assert.equal(training.length,240);assert.equal(testing.length,48);
 const patterns=discoverySourcePatterns();assert.equal(patterns.length,12);assert.equal(patterns[0].length,9);
 assert.ok(DISCOVERY_SPEC.pieces>DISCOVERY_SPEC.neurons,'dictionary is overcomplete');
 for(const s of [...data.train,...data.test]){
  assert.ok([1,2].includes(s.sources.filter(v=>v>0).length));
  assert.deepEqual(s.values,Array.from({length:9},(_,i)=>patterns.reduce((sum,p,j)=>sum+p[i]*s.sources[j],0)));
 }
 assert.ok(testing.every(row=>!training.some(train=>train.every((v,i)=>v===row[i]))));
 assert.deepEqual(discoveryNeuronExamples().map(s=>s.response),Array(4).fill(1/Math.sqrt(3)));
 assert.throws(()=>discoveryNeuronExamples(9),RangeError);
});

test('sparse inference performs the exact coordinate soft-threshold update and accounts for atom norm',()=>{
 const dictionary=Array.from({length:12},()=>Array(9).fill(0) as number[]);dictionary[0][0]=.5;dictionary[1][1]=1;
 const input=[1,.8,0,0,0,0,0,0,0],result=encodeDiscovery(dictionary,input,.1);
 assert.ok(Math.abs(result.code[0]-1.6)<1e-12);assert.ok(Math.abs(result.code[1]-.7)<1e-12);
 assert.deepEqual(result.code.slice(2),Array(10).fill(0));assert.equal(result.active,2);
 const reconstructed=reconstructDiscovery(dictionary,result.code);
 result.reconstruction.forEach((v,i)=>assert.ok(Math.abs(v-reconstructed[i])<1e-12));
 input.forEach((v,i)=>assert.ok(Math.abs(v-reconstructed[i]-result.residual[i])<1e-12));
});

test('actual unlabeled fitting improves held-out reconstruction without modifying inputs',()=>{
 const before=JSON.stringify({initial,training});const start=discoveryMetrics(initial.dictionary,testing),end=discoveryMetrics(trained.dictionary,testing);
 assert.equal(trained.epoch,48);assert.ok(end.mse<start.mse/50);assert.ok(end.relativeError<.005);
 assert.ok(Math.abs(start.mse-.06345641583506291)<1e-12);assert.ok(Math.abs(end.mse-.000612305822529898)<1e-12);
 assert.ok(end.activity.every(n=>n>0),'all twelve learned units are used on this held-out set');
 assert.equal(JSON.stringify({initial,training}),before,'training does not mutate initial weights or rows');
 for(const atom of trained.dictionary){assert.ok(atom.every(v=>Number.isFinite(v)&&v>=0));assert.ok(Math.hypot(...atom)<=1+1e-12);}
 assert.deepEqual(stepDiscovery(createDiscovery(),training,48),trained);
 let chunked=createDiscovery();for(let i=0;i<48;i++)chunked=stepDiscovery(chunked,training,1);
 assert.deepEqual(chunked,trained,'pausing/resuming and one-step controls fit the exact same dictionary');
 assert.deepEqual(stepDiscovery(trained,training,50),trained,'run cannot exceed its fixed limit');
 assert.ok(inspectDiscovery(trained.dictionary).every(x=>x.similarity>.99),'post-fit geometry check only; no assigned semantic labels');
});

test('the live sparsity controls change calculated coefficients, reconstruction and residual with a fixed dictionary',()=>{
 const snapshot=JSON.stringify(trained.dictionary),row=testing[0];
 const detail=encodeDiscovery(trained.dictionary,row,0),sparse=encodeDiscovery(trained.dictionary,row,.065),very=encodeDiscovery(trained.dictionary,row,.4);
 assert.notDeepEqual(detail.code,sparse.code);assert.notDeepEqual(sparse.reconstruction,very.reconstruction);
 assert.ok(detail.code.reduce((s,v)=>s+v,0)>sparse.code.reduce((s,v)=>s+v,0));
 assert.ok(sparse.code.reduce((s,v)=>s+v,0)>very.code.reduce((s,v)=>s+v,0));
 const error=(r:number[])=>r.reduce((s,v)=>s+v*v,0);
 assert.ok(error(detail.residual)<error(sparse.residual));assert.ok(error(sparse.residual)<error(very.residual));
 assert.equal(JSON.stringify(trained.dictionary),snapshot);
});

test('metrics equal independently summed residuals and include every nonzero coefficient',()=>{
 let sum=0,energy=0,active=0,l1=0;
 for(const row of testing){const f=encodeDiscovery(trained.dictionary,row);for(let i=0;i<9;i++){sum+=f.residual[i]**2;energy+=row[i]**2;}active+=f.code.filter(v=>v>.01).length;l1+=f.code.reduce((s,v)=>s+v,0);}
 const m=discoveryMetrics(trained.dictionary,testing);
 assert.ok(Math.abs(m.mse-sum/(testing.length*9))<1e-15);assert.ok(Math.abs(m.relativeError-sum/energy)<1e-15);
 assert.ok(Math.abs(m.active-active/testing.length)<1e-15);assert.ok(Math.abs(m.objective-(.5*sum+.065*l1)/testing.length)<1e-15);
});

test('a learning step lowers the stated training objective; arbitrary vectors and invalid calls cannot silently pass',()=>{
 const next=stepDiscovery(initial,training,1);
 assert.ok(discoveryMetrics(next.dictionary,training).objective<discoveryMetrics(initial.dictionary,training).objective);
 assert.throws(()=>encodeDiscovery(initial.dictionary,[NaN,...Array(8).fill(0)]),RangeError);
 assert.throws(()=>encodeDiscovery(initial.dictionary,Array(9).fill(0),-.1),RangeError);
 assert.throws(()=>encodeDiscovery(initial.dictionary,Array(9).fill(0),Infinity),RangeError);
 assert.throws(()=>encodeDiscovery(initial.dictionary,Array(9).fill(0),0,0),RangeError);
 assert.throws(()=>stepDiscovery(initial,[],1),RangeError);assert.throws(()=>stepDiscovery(initial,training,-1),RangeError);
 assert.throws(()=>discoveryMetrics(initial.dictionary,[]),RangeError);
 assert.deepEqual(encodeDiscovery(trained.dictionary,Array(9).fill(0)).code,Array(12).fill(0));
});
