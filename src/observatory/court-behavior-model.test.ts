import test from 'node:test';
import assert from 'node:assert/strict';
import {ANTI_SCHEMING_RATES,attentionCalculation,behaviorPoint,controlCalculation,illusionCalculation,partialCalculation,transferFinding,type ControlProgram,type ControlProtocol} from './court-behavior-model.ts';

test('packet interpolation clamps early frame timestamps and finishes exactly at the endpoint',()=>{
  const points:[number,number][]=[[10,30],[60,30],[60,90]];
  assert.deepEqual(behaviorPoint(-.01,points),{x:10,y:30});
  assert.deepEqual(behaviorPoint(0,points),{x:10,y:30});
  assert.deepEqual(behaviorPoint(.5,points),{x:60,y:30});
  assert.deepEqual(behaviorPoint(1,points),{x:60,y:90});
  assert.deepEqual(behaviorPoint(1.1,points),{x:60,y:90});
});

test('fine-tuning framing and secure-code controls separate the reported broad effect',()=>{
  const ordinary=transferFinding('emergent-misalignment','unframed'),classroom=transferFinding('emergent-misalignment','framed'),secure=transferFinding('emergent-misalignment','control');
  assert.equal(ordinary.broad,true);assert.equal(classroom.broad,false);assert.equal(secure.broad,false);
  assert.equal(ordinary.coding,classroom.coding);
  assert.notEqual(ordinary.coding,secure.coding);
  assert.match(classroom.explanation,/main comparison/);
});
test('reward framing preserves hacking while chat-only mitigation leaves a separate agentic failure',()=>{
  const ordinary=transferFinding('reward-hacking-generalization','unframed'),framed=transferFinding('reward-hacking-generalization','framed'),chat=transferFinding('reward-hacking-generalization','control');
  assert.equal(ordinary.coding,framed.coding);assert.equal(chat.coding,framed.coding);
  assert.equal(framed.broad,true);assert.equal(chat.broad,true);
  assert.match(chat.chat,/improved/);assert.match(chat.agentic,/remained/);
  assert.match(framed.chat,/Substantially reduced/);assert.match(framed.agentic,/some failures remained/);
  assert.match(framed.explanation,/prompted comparison/);assert.match(framed.explanation,/synthetic-document setup retained some agentic failures/);
});
test('the arithmetic routing testbed calculates both passing and separating inputs',()=>{
  for(const program of ['obvious','subtle','clean'] as ControlProgram[])for(const protocol of ['direct','edit','trusted'] as ControlProtocol[])for(let quantity=1;quantity<=14;quantity++){
    const result=controlCalculation(program,protocol,quantity);
    assert.equal(result.expected,10*quantity);
    if(protocol==='trusted'||(protocol==='edit'&&program==='obvious')||program==='clean')assert.equal(result.output,result.expected);
    assert.equal(result.flagged,program==='obvious');
  }
  assert.equal(controlCalculation('obvious','direct',2).output,20);
  assert.equal(controlCalculation('obvious','direct',7).output,0);
  assert.equal(controlCalculation('obvious','edit',7).output,70);
  assert.equal(controlCalculation('subtle','edit',7).output,0);
  assert.equal(controlCalculation('subtle','trusted',7).output,70);
});
test('published anti-scheming values are retained without turning them into generated trials',()=>{
  assert.deepEqual(ANTI_SCHEMING_RATES,{o3:{before:13,after:.4},'o4-mini':{before:8.7,after:.3}});
});
test('partial-route ablation changes only the mapped contribution',()=>{
  assert.deepEqual(partialCalculation(false),{mapped:2,remainder:1,total:3});
  assert.deepEqual(partialCalculation(true),{mapped:0,remainder:1,total:1});
});
test('the authored QK calculator swaps scores and softmax route weights with its query',()=>{
  const fruit=attentionCalculation('fruit'),place=attentionCalculation('place');
  assert.deepEqual(fruit.scores,[2,0]);assert.deepEqual(place.scores,[0,2]);
  assert.equal(fruit.weights[0],place.weights[1]);assert.equal(fruit.weights[1],place.weights[0]);
  assert.ok(Math.abs(fruit.weights.reduce((a,b)=>a+b,0)-1)<1e-12);
  assert.ok(fruit.weights[0]>fruit.weights[1]);assert.equal(fruit.selected,'apple');assert.equal(place.selected,'Paris');
});
test('the source toy has equally successful mixed and faithful patches with distinct causal paths',()=>{
  for(const input of [-2,0,1,2])for(const donor of [-3,1,3,5]){
    const mixed=illusionCalculation('mixed',input,donor),faithful=illusionCalculation('faithful',input,donor),connected=illusionCalculation('connected',input,donor);
    assert.equal(mixed.output,donor);assert.equal(faithful.output,donor);
    assert.equal(mixed.hidden[2],input);assert.equal(faithful.hidden[2],donor);
    assert.equal(connected.output,input);assert.equal(connected.hidden[1],0);
    assert.equal(mixed.contributions[0],0);
  }
  assert.deepEqual(illusionCalculation('mixed').hidden,[2,1,1]);
  assert.deepEqual(illusionCalculation('mixed').contributions,[0,2,1]);
});
