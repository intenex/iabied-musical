import {forward,type Network} from './model.ts';

/** Read-only trace of the exact model at one input. No training or interpolation. */
export function trainingFlow(network:Network,x:number,y:number) {
  const f=forward(network,x,y);
  return {...f,input:[x,y],offset:network.c,pieces:network.w.map((weights,j)=>({
    weights:[...weights],weighted:[weights[0]*x,weights[1]*y],bias:network.b[j],
    z:f.z[j],activation:f.h[j],outgoing:network.v[j],contribution:f.h[j]*network.v[j],
  }))};
}
