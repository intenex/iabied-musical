import {forward,type Network} from './model.ts';

/** The existing builder example, preserved exactly. These weights are assigned, never trained. */
export const FOUR_CORNERS:Network={w:[[3,3],[-3,-3]],b:[-3,-3],v:[3,3],c:3,linear:false};
export const SHAPE_CORNERS=[
  {name:'Upper left',x:-1,y:1,target:0},
  {name:'Upper right',x:1,y:1,target:1},
  {name:'Lower left',x:-1,y:-1,target:1},
  {name:'Lower right',x:1,y:-1,target:0},
] as const;
/** A single neuron has one straight 50% boundary, even with its smooth bend. */
export function dividingNetwork(angle:number,offset:number):Network{
  const radians=angle*Math.PI/180;
  return {w:[[4*Math.cos(radians),4*Math.sin(radians)]],b:[-4*offset],v:[3],c:0,linear:false};
}
export function cornerNetwork(linear=false):Network{
  return {...FOUR_CORNERS,w:FOUR_CORNERS.w.map(row=>[...row]),b:[...FOUR_CORNERS.b],v:[...FOUR_CORNERS.v],linear};
}
export function cornerResults(network:Network){
  return SHAPE_CORNERS.map(corner=>({...corner,...forward(network,corner.x,corner.y)}));
}
