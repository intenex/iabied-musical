import assert from 'node:assert/strict';
import test from 'node:test';
import {causalRun} from './model.ts';
import {createProbeReader,probeRead,probeReadoutComparison,probeReaderGradient,probeReaderMetrics,PROBE_EXAMPLES,PROBE_LIMIT,trainProbeReader} from './probe-readout-model.ts';
const near=(a:number,b:number,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<tolerance,`${a} ≠ ${b}`);

// Independent sigmoid and loss, rather than the model's helpers.
function loss(weight:number,bias:number){return [[.8,1],[-.8,0]].reduce((sum,[x,y])=>{const p=1/(1+Math.exp(-(weight*x+bias)));return sum-y*Math.log(p)/2-(1-y)*Math.log(1-p)/2;},0);}

test('both gradients match finite differences of independently computed cross-entropy',()=>{
  for(const [weight,bias] of [[0,0],[-2,.4],[1.2,-.9],[4,1.1]]){
    const reader={weight,bias,updates:0},gradient=probeReaderGradient(reader),eps=1e-5;
    near(gradient.weight,(loss(weight+eps,bias)-loss(weight-eps,bias))/(2*eps));
    near(gradient.bias,(loss(weight,bias+eps)-loss(weight,bias-eps))/(2*eps));
    near(probeReaderMetrics(reader).loss,loss(weight,bias));
  }
});

test('real bounded training lowers loss for each of the two opposite teaching labels',()=>{
  const initial=createProbeReader(),before=probeReaderMetrics(initial),one=trainProbeReader(initial),fitted=trainProbeReader(initial,40),after=probeReaderMetrics(fitted);
  assert.deepEqual(initial,{weight:0,bias:0,updates:0});near(one.weight,.24);near(one.bias,0);
  assert.equal(before.correct,0);assert.equal(after.correct,2);assert.equal(fitted.updates,40);
  after.rows.forEach((row,index)=>assert.ok(row.loss<before.rows[index].loss));
  near(after.rows[0].p,1-after.rows[1].p);
  let current=initial;
  for(let i=0;i<PROBE_LIMIT;i++){const next=trainProbeReader(current);assert.ok(probeReaderMetrics(next).loss<probeReaderMetrics(current).loss);current=next;}
  assert.equal(current.updates,PROBE_LIMIT);assert.deepEqual(trainProbeReader(current,40),current);
  assert.deepEqual(trainProbeReader(fitted,80),current);assert.deepEqual(trainProbeReader(initial,0),initial);
});

test('data come from actual saved runs; fitting changes no sorter fields or examples',()=>{
  const a=causalRun('clean'),b=causalRun('corrupt'),examples=JSON.stringify(PROBE_EXAMPLES);
  assert.deepEqual(PROBE_EXAMPLES.map(row=>row.display),[a.state[1],b.state[1]]);
  const reader=Object.freeze(createProbeReader());trainProbeReader(reader,80);
  assert.deepEqual(causalRun('clean'),a);assert.deepEqual(causalRun('corrupt'),b);assert.equal(JSON.stringify(PROBE_EXAMPLES),examples);
});

test('matched copies separate the fitted reader from the actual sorter at every training count',()=>{
  let reader=createProbeReader();
  for(let i=0;i<=PROBE_LIMIT;i++){
    const saved=JSON.stringify(reader),original=probeReadoutComparison(reader,'original'),display=probeReadoutComparison(reader,'display'),routing=probeReadoutComparison(reader,'routing');
    assert.deepEqual(original.current,causalRun('corrupt'));assert.deepEqual(display.current,causalRun('patch-control'));assert.deepEqual(routing.current,causalRun('patch-cause'));
    assert.deepEqual(original.current.state,[-1,-.8]);assert.deepEqual(display.current.state,[-1,.8]);assert.deepEqual(routing.current.state,[1,-.8]);
    assert.equal(original.sorterChange,0);assert.equal(original.readerChange,0);assert.equal(display.sorterChange,0);assert.equal(routing.readerChange,0);
    assert.ok(routing.sorterChange>0);if(i>0)assert.ok(display.readerChange>0);else assert.equal(display.readerChange,0);
    near(display.after.p,probeRead(reader,.8).p);near(routing.after.p,probeRead(reader,-.8).p);
    assert.equal(JSON.stringify(reader),saved);reader=trainProbeReader(reader);
  }
});

test('invalid updates and nonfinite parameters are rejected; large finite scores stay finite',()=>{
  const reader=createProbeReader();
  for(const count of [-1,.5,81,NaN,Infinity])assert.throws(()=>trainProbeReader(reader,count),RangeError);
  for(const invalid of [{weight:NaN,bias:0,updates:0},{weight:0,bias:Infinity,updates:0},{weight:0,bias:0,updates:81},{weight:0,bias:0,updates:.5}])assert.throws(()=>probeReaderMetrics(invalid),RangeError);
  for(const weight of [-10000,10000]){const result=probeReaderMetrics({weight,bias:0,updates:0});assert.ok(Number.isFinite(result.loss));assert.ok(result.rows.every(row=>Number.isFinite(row.p)));}
  assert.throws(()=>probeRead(reader,NaN),RangeError);
});
