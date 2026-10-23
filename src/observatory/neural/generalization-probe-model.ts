import {forward,type Network} from './model.ts';
export type ProbeAxis='x'|'y';
/** A matched input comparison. The network is read twice and never updated. */
export function generalizationPair(network:Network,point:readonly [number,number],axis:ProbeAxis){
  const original:[number,number]=[...point],changed:[number,number]=axis==='x'?[-point[0],point[1]]:[point[0],-point[1]];
  const before=forward(network,...original),after=forward(network,...changed);
  const routes=before.h.map((activation,j)=>({before:activation,after:after.h[j],delta:after.h[j]-activation,weight:network.v[j],contribution:(after.h[j]-activation)*network.v[j]}));
  const rule=(x:number)=>Math.abs(x)<1e-12?null:Number(x>0);
  return {original,changed,before,after,routes,beforeRule:rule(point[0]),afterRule:rule(changed[0]),deltaScore:after.logit-before.logit,deltaProbability:after.p-before.p};
}
