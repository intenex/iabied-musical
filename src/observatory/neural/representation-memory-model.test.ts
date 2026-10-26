import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,trainChunk,forward,mostOpposingPair} from './representation-model.ts';
import {memoryFrame,memoryDialAngle,memoryFlowLayout,pointAlongMemoryRoute} from './representation-memory-model.ts';
const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-12,`${actual} != ${expected}`);
test('the animated memory ends at the actual encoder output for arbitrary inputs, seeds and training states',()=>{
  for(const seed of [1,7,12])for(const p of [1,.05]){
    const run=createRun({seed,p});
    for(const updates of [0,128,1024]){
      while(run.updates<updates)trainChunk(run,128);
      for(const input of [[0,0,0,0,0],[1,0,0,0,0],[.2,.6,0,.1,1],[1,1,1,1,1]]){
        const frame=memoryFrame(run.theta,input,1),actual=forward(run.theta,input);
        frame.hidden.forEach((value,axis)=>close(value,actual.h[axis]));
        assert.equal(frame.outputFraction,1);assert.equal(frame.phase,'complete');
        for(const [i,term] of frame.terms.entries())for(let axis=0;axis<2;axis++){
          close(term.delta[axis],run.theta[axis*5+term.feature]*term.strength);
          close(term.to[axis],term.from[axis]+term.delta[axis]);
          if(i)close(term.from[axis],frame.terms[i-1].to[axis]);
        }
      }
    }
  }
});
test('opposing contributions actually reverse stored values and preserve a missed signal',()=>{
  const run=createRun();while(run.updates<run.maxUpdates)trainChunk(run,128);
  const pair=mostOpposingPair(run.theta),input=Array.from({length:5},(_,i)=>pair.features.includes(i)?1:0);
  const first=memoryFrame(run.theta,input,1/4),second=memoryFrame(run.theta,input,2/4);
  assert.equal(first.terms.length,2);assert.ok(pair.dot<0);
  const a=first.terms[0].delta,b=first.terms[1].delta;
  assert.ok(a[0]*b[0]+a[1]*b[1]<0);
  second.hidden.forEach((value,axis)=>close(value,a[axis]+b[axis]));
  assert.ok(forward(run.theta,[0,0,0,0,1]).output[4]<.1,'Default seed E failure stays visible');
});
test('finite stages expose one actual contribution at a time without changing the model',()=>{
  const run=createRun(),before=run.theta.slice(),input=[1,0,.5,0,0],steps=4;
  const halfway=memoryFrame(run.theta,input,.5/steps);
  assert.equal(halfway.phase,'adding');assert.equal(halfway.current,0);
  halfway.hidden.forEach((value,axis)=>close(value,run.theta[axis*5]*.5));
  assert.equal(memoryFrame(run.theta,input,2/steps).phase,'stored');
  assert.equal(memoryFrame(run.theta,input,3/steps).phase,'rebuilding');
  assert.equal(memoryFrame(run.theta,input,3.5/steps).outputFraction,.5);
  assert.equal(memoryFrame(run.theta,input,1).phase,'complete');
  assert.deepEqual(run.theta,before);
  close(memoryDialAngle(0),0);close(memoryDialAngle(-1),-memoryDialAngle(1));
});

test('responsive circuit routes begin at every input bulb, pass through both memory values and end at every output bulb',()=>{
  for(const vertical of [false,true]){
    const inputs=Array.from({length:5},(_,i)=>vertical?{x:30+i*65,y:90}:{x:50,y:70+i*55});
    const outputs=Array.from({length:5},(_,i)=>vertical?{x:30+i*65,y:560}:{x:700,y:70+i*55});
    const machine=vertical?{x:10,y:160,width:340,height:340*280/390}:{x:180,y:40,width:390,height:280};
    const inputEscapes=inputs.map(point=>point.x+32.5),captionBottom=448;
    const layout=memoryFlowLayout({inputs,outputs,machine,vertical,inputEscapes,captionBottom,inputBottom:vertical?125:320,inputRight:90,outputTop:vertical?525:50,outputLeft:660});
    assert.equal(layout.incoming.length,5);assert.equal(layout.outgoing.length,5);
    assert.notDeepEqual(layout.incomingPorts[0],layout.incomingPorts[1]);
    for(let feature=0;feature<5;feature++)for(let axis=0;axis<2;axis++){
      const incoming=layout.incoming[feature][axis],outgoing=layout.outgoing[feature][axis];
      assert.deepEqual(incoming[0],inputs[feature]);assert.deepEqual(incoming.at(-1),layout.incomingPorts[axis]);
      assert.deepEqual(outgoing[0],layout.outgoingPorts[axis]);assert.deepEqual(outgoing.at(-1),outputs[feature]);
      assert.deepEqual(pointAlongMemoryRoute(incoming,0),inputs[feature]);
      assert.deepEqual(pointAlongMemoryRoute(outgoing,1),outputs[feature]);
      for(const progress of [0,.1,.5,.9,1])for(const route of [incoming,outgoing]){
        const point=pointAlongMemoryRoute(route,progress);assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.y));
      }
    }
    if(vertical){
      for(let feature=0;feature<5;feature++){
        const route=layout.inputLeads[feature];
        assert.equal(route[1].y,inputs[feature].y,'The lead leaves the bulb sideways above its numeric row');
        assert.equal(route[1].x,inputEscapes[feature]);assert.equal(route[2].x,inputEscapes[feature],'Only the intercard gap carries the descending input lead');
        assert.ok(route[2].y>route[1].y);
      }
      for(const route of layout.outputMemory){
        assert.ok(route[2].y>captionBottom,'Memory-edge trunk stays outside the caption until below it');
        assert.equal(route[3].y,route[2].y,'Only below the caption does readback move toward the central bus');
        assert.equal(route[1].x,route[2].x);
      }
      assert.ok(layout.outputLeads[0][0].y<outputs[0].y);
    }
  }
  assert.deepEqual(pointAlongMemoryRoute([{x:5,y:7},{x:5,y:7},{x:15,y:7}],.5),{x:10,y:7});
});
