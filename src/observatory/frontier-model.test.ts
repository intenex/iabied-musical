import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TREATY, MIRROR_RULES, MIRROR_TESTS, MIRROR_TRAINING, mirrorChoice, playTreaty, survivingRules, treatyPartner, treatyPayoff, treatyTotals } from './frontier-model.ts';
import type { TreatyRound, TreatySettings } from './frontier-model.ts';

test('all supplied hypotheses really are indistinguishable on every training example',()=>{
  for(const scene of MIRROR_TRAINING){
    const choices=MIRROR_RULES.map(rule=>mirrorChoice(rule.id,scene).id);
    assert.equal(new Set(choices).size,1,scene.id);
    assert.equal(scene.seeds.find(s=>s.id===choices[0])?.color,'blue');
  }
});
test('targeted interventions break distinct correlations and a familiar success does not discriminate',()=>{
  assert.deepEqual(survivingRules(['familiar']),['blue','left','triangle','near']);
  assert.deepEqual(survivingRules(['shape']),['blue','left','near']);
  assert.deepEqual(survivingRules(['position']),['blue','triangle','near']);
  assert.deepEqual(survivingRules(['beacon']),['blue','left','triangle']);
  assert.deepEqual(survivingRules(['shape','position','beacon']),['blue']);
  assert.deepEqual(survivingRules(['combined']),['blue']);
});
test('additional observations cannot resurrect ruled-out candidates, while intended rule always survives',()=>{
  for(let mask=0;mask<32;mask++){
    const tested=MIRROR_TESTS.filter((_,i)=>Boolean(mask&(1<<i))).map(s=>s.id);
    const before=survivingRules(tested);
    assert.ok(before.includes('blue'));
    for(const scene of MIRROR_TESTS){
      assert.ok(survivingRules([...tested,scene.id]).every(id=>before.includes(id)));
    }
  }
});
test('verification can change temptation while charging a separate inspection cost',()=>{
  const handshake={temptation:9,detection:0,penalty:8};
  const verified={...handshake,detection:1};
  assert.deepEqual(treatyPayoff('cooperate','cooperate',handshake),[6,6]);
  assert.deepEqual(treatyPayoff('race','cooperate',handshake),[9,-4]);
  assert.deepEqual(treatyPayoff('cooperate','cooperate',verified),[4,4]);
  assert.deepEqual(treatyPayoff('race','cooperate',verified),[-1,-6]);
  assert.equal(treatyPartner('incentives',undefined,handshake),'race');
  assert.equal(treatyPartner('incentives',undefined,verified),'cooperate');
});
test('monitoring without an effective penalty costs resources without removing the one-round incentive',()=>{
  const s={temptation:9,detection:1,penalty:0};
  assert.equal(treatyPayoff('race','cooperate',s)[0]-treatyPayoff('cooperate','cooperate',s)[0],3);
  assert.equal(treatyPartner('incentives',undefined,s),'race');
});
test('reciprocity can sustain cooperation, retaliate after a breach and then recover',()=>{
  let history:TreatyRound[]=[];
  for(const choice of ['cooperate','race','cooperate','cooperate'] as const)history.push(playTreaty(history,choice,DEFAULT_TREATY,'reciprocal'));
  assert.deepEqual(history.map(r=>[r.you,r.other]),[['cooperate','cooperate'],['race','cooperate'],['cooperate','race'],['cooperate','cooperate']]);
});
test('a committed partner can be exploited; completion does not force a cooperation result',()=>{
  const s={temptation:12,detection:0,penalty:0};
  const history:TreatyRound[]=[];
  for(let i=0;i<6;i++)history.push(playTreaty(history,'race',s,'committed'));
  assert.deepEqual(treatyTotals(history),[72,-24]);
  assert.ok(history.every(r=>r.other==='cooperate'&&r.you==='race'));
});
test('later changes preserve the terms and payoffs actually used in older rounds',()=>{
  const settings:TreatySettings={...DEFAULT_TREATY};
  const first=playTreaty([],'race',settings,'incentives');
  const original=structuredClone(first);
  settings.detection=1;settings.penalty=12;
  const second=playTreaty([first],'cooperate',settings,'incentives');
  assert.deepEqual(first,original);
  assert.notDeepEqual(second.settings,first.settings);
  assert.equal(second.round,2);
  assert.equal(second.other,'cooperate');
});
test('payoff symmetry holds for every exposed slider setting and all choice pairs',()=>{
  for(let temptation=3;temptation<=12;temptation++)for(let d=0;d<=4;d++)for(let penalty=0;penalty<=12;penalty++){
    const s={temptation,detection:d/4,penalty};
    for(const you of ['cooperate','race'] as const)for(const other of ['cooperate','race'] as const){
      const [a,b]=treatyPayoff(you,other,s),[reverseA,reverseB]=treatyPayoff(other,you,s);
      assert.equal(a,reverseB);assert.equal(b,reverseA);assert.ok(Number.isFinite(a)&&Number.isFinite(b));
    }
  }
});
