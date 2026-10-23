import assert from 'node:assert/strict';
import test from 'node:test';
import {createNetwork,dataset,forward,sigmoid,trainStep,type Network} from './model.ts';
import {trainingCoordinate,trainingCoordinateExtent} from './training-coordinates-model.ts';

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('grouped coordinates reproduce actual output for each piece, width and activation',()=>{
  const data=dataset('xor','train');
  for(const width of [0,1,2,6])for(const linear of [false,true]){
    let network=createNetwork(width,21,linear);
    for(const steps of [0,80]){
      for(let i=0;i<steps;i++)network=trainStep(network,data,.6);
      for(const selected of [-1,...Array.from({length:width},(_,i)=>i),99])for(const point of data){
        const coordinate=trainingCoordinate(network,point,selected),actual=forward(network,point.x,point.y);
        near(coordinate.thisPiece+coordinate.others,actual.logit);
        near(sigmoid(coordinate.thisPiece+coordinate.others),actual.p);
        near(coordinate.others,network.c+actual.h.reduce((sum,h,i)=>sum+(i===coordinate.piece?0:h*network.v[i]),0));
      }
    }
  }
});
test('silent selected routes leave only the remaining contributions and bias',()=>{
  const network:Network={w:[[2,3],[1,-1]],b:[.2,-.3],v:[0,2],c:4,linear:false};
  const coordinate=trainingCoordinate(network,{x:.3,y:-.6},0);
  assert.equal(coordinate.thisPiece,0);
  near(coordinate.others,coordinate.logit);
  assert.ok(sigmoid(-3+3)===.5);
});
test('a shared fit contains every checkpoint, cursor and large straight activation',()=>{
  const networks=[createNetwork(2),{w:[[500,-300]],b:[20],v:[40],c:-200,linear:true}],data=dataset('xor','train');
  const point:[number,number]=[2,-3],extent=trainingCoordinateExtent(networks,data,point,0);
  assert.ok(Number.isFinite(extent)&&extent>1);
  for(const network of networks)for(const p of [...data,{x:point[0],y:point[1],label:0}]){
    const coordinate=trainingCoordinate(network,p,0);
    assert.ok(Math.abs(coordinate.thisPiece)<extent);
    assert.ok(Math.abs(coordinate.others)<extent);
  }
  assert.equal(trainingCoordinateExtent([createNetwork(0)],[],[0,0],0),.25);
});
test('inspection changes neither parameters nor examples nor checkpoint order',()=>{
  const networks=[createNetwork(6),createNetwork(2)],data=dataset('line','train'),before=JSON.stringify({networks,data});
  for(const network of networks)trainingCoordinate(network,data[0],0);
  trainingCoordinateExtent(networks,data,[.4,-.7],1);
  assert.equal(JSON.stringify({networks,data}),before);
});
