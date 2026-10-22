import {PATCH_A,PATCH_B,runPatchPath,type PatchVector} from './patch-path-model.ts';

const dot=(a:PatchVector,b:PatchVector)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
/** Orthonormal A/B coordinates. The donor also has a perpendicular part;
 * this diagram shows its shadow, never claims the donor lies in the plane. */
export function patchDirectionGeometry(degrees:number,amount:number){
  const run=runPatchPath(degrees,amount),full=runPatchPath(degrees,1);
  const plane=(v:PatchVector)=>[dot(v,PATCH_A),dot(v,PATCH_B)] as const;
  const shadow=plane(run.reference.hidden),planeDirection=plane(run.direction),projection=plane(full.patched.hidden),copied=plane(run.patched.hidden);
  const outside=run.reference.hidden.map((value,i)=>value-shadow[0]*PATCH_A[i]-shadow[1]*PATCH_B[i]) as unknown as PatchVector;
  return {...run,shadow,planeDirection,projection,copied,outside,length:dot(run.reference.hidden,run.direction)};
}

/** The native range and direct manipulation share the same bounded angle. */
export function patchAngleFromPoint(x:number,y:number){
  if(!Number.isFinite(x)||!Number.isFinite(y))throw new RangeError('A finite point is required.');
  if(x<=0&&y<=0)return 0;
  return Math.round(Math.atan2(Math.max(0,y),Math.max(0,x))*180/Math.PI);
}
