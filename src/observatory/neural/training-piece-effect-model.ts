import {forward,type Network,type Point} from './model.ts';

/** Omit one hidden contribution in the readout; never alter or retrain saved weights. */
export function trainingPieceEffect(network:Network,data:Point[],x:number,y:number,piece:number) {
  const complete=forward(network,x,y),without=forward(network,x,y,piece);
  const accuracy=(omitted:number)=>data.filter(dot=>Number(forward(network,dot.x,dot.y,omitted).p>=.5)===dot.label).length/data.length;
  return {complete,without,contribution:complete.h[piece]*network.v[piece],difference:without.p-complete.p,
    completeAccuracy:accuracy(-1),withoutAccuracy:accuracy(piece)};
}
