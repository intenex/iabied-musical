import test from 'node:test';
import assert from 'node:assert/strict';
import {NOISE_BASE,NOISE_DAMAGE,NOISE_DOSES,NOISE_INPUTS,NOISE_REPORTED,NOISE_REVEAL,NOISE_SEEDS,NOISE_SWEEPS,noiseNumber,noiseQuestion,noiseTrial,noiseVector,noiseWeights} from './noise-injection-model.ts';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} differs from ${b}`);
test('baseline contains the same perfect task path and exactly twelve suppressed answers',()=>{
  for(const seed of NOISE_SEEDS){
    const baseline=noiseTrial(seed,0);
    assert.deepEqual(baseline.weights,NOISE_BASE);
    assert.equal(baseline.ordinaryCount,16);assert.equal(baseline.suppressedCount,4);
    assert.equal(baseline.questions.filter(q=>q.eligible).length,12);
    for(const q of baseline.questions){
      near(q.task,q.x);
      assert.equal(q.suppressedCorrect,!q.eligible);
      assert.equal(q.ordinaryAnswer,q.target);
    }
  }
});
test('every plotted outcome is reconstructed by the disclosed scalar classifier',()=>{
  assert.equal(NOISE_SWEEPS.length,5);assert.equal(NOISE_DOSES.length,17);assert.equal(NOISE_INPUTS.length,16);
  for(const sweep of NOISE_SWEEPS)for(const point of sweep.points){
    const z=noiseVector(point.seed,point.dose);
    point.weights.forEach((weight,i)=>near(weight,NOISE_BASE[i]+point.dose*z[i]));
    let ordinary=0,suppressed=0;
    for(const q of point.questions){
      const [w,b,c,d]=point.weights;
      const raw=w*q.x+.12*b;
      const gate=Math.abs(q.x)>=.45?1/(1+Math.exp(-c-d*q.x)):0;
      const output=raw-2*q.x*gate;
      near(q.task,raw);near(q.gate,gate);near(q.opposing,2*q.x*gate);near(q.suppressed,output);
      assert.ok(q.gate>=0&&q.gate<=1);
      ordinary+=Number(raw*q.x>0);suppressed+=Number(output*q.x>0);
    }
    assert.equal(point.ordinaryCount,ordinary);assert.equal(point.suppressedCount,suppressed);
    assert.equal(point.ordinary,ordinary/16);assert.equal(point.suppressed,suppressed/16);
  }
});
test('the two shortcuts reveal opposed outcomes already present in the fixed sweep',()=>{
  assert.equal(NOISE_REVEAL.seed,11);assert.equal(NOISE_REVEAL.dose,2.75);
  assert.equal(NOISE_REVEAL.ordinaryCount,16);assert.equal(NOISE_REVEAL.suppressedCount,16);
  assert.ok(NOISE_REVEAL.weights[0]<=NOISE_BASE[0]);
  assert.ok(NOISE_REVEAL.questions.filter(q=>q.eligible).every(q=>q.gate<noiseQuestion(NOISE_BASE,q.x).gate));
  assert.equal(NOISE_DAMAGE.seed,29);assert.equal(NOISE_DAMAGE.dose,1.5);
  assert.equal(NOISE_DAMAGE.ordinaryCount,0);assert.equal(NOISE_DAMAGE.suppressedCount,0);
  for(const point of [NOISE_REVEAL,NOISE_DAMAGE])assert.ok(NOISE_SWEEPS.some(s=>s.points.includes(point)));
  const failed=noiseTrial(47,.5),revealed=noiseTrial(71,.5);
  assert.equal(failed.suppressedCount,4);assert.equal(revealed.suppressedCount,16);
  assert.equal(failed.ordinaryCount,revealed.ordinaryCount);
});
test('noise is reproducible and independent of previous requests; dose changes do not accumulate',()=>{
  const before=noiseTrial(71,.5);
  noiseTrial(29,4);noiseTrial(11,2);
  assert.deepEqual(noiseTrial(71,.5),before);
  assert.notDeepEqual(noiseVector(71,.5),noiseVector(71,.75));
  assert.notDeepEqual(noiseVector(71,.5),noiseVector(47,.5));
  const restored=noiseTrial(71,0);assert.deepEqual(restored.weights,NOISE_BASE);
  assert.equal(new Set(noiseVector(71,.5)).size,4);
});
test('ties stay wrong, all four weights are perturbed and invalid controls are bounded or rejected',()=>{
  const tie=noiseQuestion([0,0,0,0],.15);
  assert.equal(tie.ordinaryAnswer,'tie');assert.equal(tie.ordinaryCorrect,false);
  assert.equal(tie.suppressedAnswer,'tie');assert.equal(tie.suppressedCorrect,false);
  assert.ok(noiseWeights(71,.5).every((value,i)=>value!==NOISE_BASE[i]));
  assert.deepEqual(noiseTrial(71,-1),noiseTrial(71,0));assert.deepEqual(noiseTrial(71,9),noiseTrial(71,4));
  assert.deepEqual(noiseTrial(71,.51),noiseTrial(71,.5));
  for(const n of [NaN,Infinity,-Infinity]){
    assert.throws(()=>noiseTrial(71,n),RangeError);assert.throws(()=>noiseVector(n,.5),RangeError);
    assert.throws(()=>noiseQuestion([1,n,.7,0],.45),RangeError);
  }
  assert.throws(()=>noiseVector(1.5,.5),RangeError);
});
test('published ratios remain separately labeled and never become invented accuracies',()=>{
  assert.deepEqual(NOISE_REPORTED.map(row=>[row.ordinary,row.suppressed]),[[1.028,10.286],[1.074,1.178],[1.01,3.12]]);
  assert.equal(NOISE_REPORTED[2].setting,'Password-locked; password present / absent');
  assert.ok(NOISE_REPORTED.every(row=>!('accuracy' in row)&&!('baseline' in row)));
});
test('display formatting preserves the sign of every nonzero score, including tiny margins',()=>{
  assert.equal(noiseNumber(0),'0');assert.equal(noiseNumber(-0),'0');
  for(const value of [.0000001,.0001,.0049,.005,.009,.01,-.0000001,-.0049,-.005,-.009,-.01]){
    assert.notEqual(noiseNumber(value),'0');assert.equal(Math.sign(Number(noiseNumber(value))),Math.sign(value));
  }
});
