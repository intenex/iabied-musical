import {forward,type Network,type Point} from './model.ts';

/** A sufficient two-number grouping for this output, not the full hidden representation. */
export function trainingCoordinate(network:Network,point:Pick<Point,'x'|'y'>,selected:number) {
  const result=forward(network,point.x,point.y);
  const piece=Number.isInteger(selected)&&selected>=0&&selected<result.h.length?selected:-1;
  const thisPiece=(piece<0?0:result.h[piece]*network.v[piece])||0;
  const others=result.h.reduce((sum,value,index)=>sum+(index===piece?0:value*network.v[index]),network.c);
  return {thisPiece,others,logit:result.logit,probability:result.p,activation:piece<0?0:result.h[piece],outgoing:piece<0?0:network.v[piece],piece};
}

/** Identical scales on both axes; one fit covers every supplied checkpoint. */
export function trainingCoordinateExtent(networks:Network[],data:Point[],point:[number,number],selected:number) {
  let maximum=0;
  for(const network of networks)for(const example of [...data,{x:point[0],y:point[1],label:0}]){
    const value=trainingCoordinate(network,example,selected);
    maximum=Math.max(maximum,Math.abs(value.thisPiece),Math.abs(value.others));
  }
  // Nonzero padding makes silent models and coincident dots visible, without clipping linear signals.
  return Math.max(.25,maximum*1.14);
}
