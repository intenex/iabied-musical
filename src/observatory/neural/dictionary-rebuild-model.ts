import {dictionaryForward,type DictionaryModel,type Vec3} from './dictionary-model.ts';

export type DictionaryRoomView = 'left' | 'right';
export type RoomPoint = [number,number];
const add=(a:Vec3,b:Vec3):Vec3=>a.map((n,k)=>n+b[k]) as Vec3;
export const dictionaryError=(input:Vec3,output:Vec3)=>input.reduce((sum,n,k)=>sum+(n-output[k])**2/3,0);

/** The displayed path is exactly the decoder sum, in its stored block order. */
export function dictionaryRebuildTrace(model:DictionaryModel,input:Vec3,omitted:number|null=null){
  const forward=dictionaryForward(model,input);
  const contributions=model.decoder.map((v,j)=>v.map(n=>n*forward.z[j]) as Vec3);
  const path:Vec3[]=[[...model.decoderBias]];
  contributions.forEach((v,j)=>path.push(add(path[j],omitted===j?[0,0,0]:v)));
  // Includes every partial sum and every single-block omission. Never refit on omission.
  const bounds=model.decoderBias.map((n,k)=>Math.abs(n)+contributions.reduce((sum,v)=>sum+Math.abs(v[k]),0));
  const extent=Math.max(.75,...bounds,...input.map(Math.abs))*1.12;
  return {forward,contributions,path,extent,originalError:dictionaryError(input,forward.reconstructed),error:dictionaryError(input,path[6])};
}

/** Intro 0–2, then six continuous additions. Exact segment endpoints are integers 3–8. */
export function dictionaryRebuildPosition(path:Vec3[],progress:number):Vec3{
  const at=Math.max(0,Math.min(6,progress-2)),index=Math.min(5,Math.floor(at)),fraction=at-index;
  if(at>=6)return [...path[6]];
  return path[index].map((n,k)=>n+(path[index+1][k]-n)*fraction) as Vec3;
}

/** Fixed linear projections. Both draw all 3 axes; neither preserves 3D distance. */
export function dictionaryRoomProject(point:Vec3,extent:number,view:DictionaryRoomView='left'):RoomPoint{
  const unit=110/extent,[x,y,z]=point;
  return view==='left'?[360+unit*(.88*x-.72*z),213+unit*(.27*x-.92*y+.38*z)]:[360+unit*(.72*x+.88*z),213+unit*(.38*x-.92*y-.27*z)];
}
