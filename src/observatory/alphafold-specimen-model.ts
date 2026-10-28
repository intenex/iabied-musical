import { ALPHAFOLD_RESIDUES, type AlphaFoldResidue } from './alphafold-specimen-data.ts';

// Editorial windows of equal length, not annotated biological domains.
export const ALPHAFOLD_WINDOWS = [
  {id:'body',label:'A confident stretch',start:65,end:82},
  {id:'end',label:'A less certain end',start:1,end:18},
] as const;
export type AlphaFoldWindow = typeof ALPHAFOLD_WINDOWS[number]['id'];
export const ALPHAFOLD_CONFIDENCE = [
  {id:'very-high',label:'Very high',range:'Above 90',color:'#83bfe9'},
  {id:'confident',label:'Confident',range:'70–90',color:'#8ed7d1'},
  {id:'low',label:'Low',range:'50–<70',color:'#e6c782'},
  {id:'very-low',label:'Very low',range:'0–<50',color:'#e8a082'},
] as const;
export function alphaFoldConfidence(value:number){
  return ALPHAFOLD_CONFIDENCE[value>90?0:value>=70?1:value>=50?2:3];
}
export function alphaFoldWindow(id:AlphaFoldWindow){
  const window=ALPHAFOLD_WINDOWS.find(item=>item.id===id)!;
  const residues=ALPHAFOLD_RESIDUES.filter(residue=>residue.index>=window.start&&residue.index<=window.end);
  return {...window,residues,min:Math.min(...residues.map(residue=>residue.confidence)),max:Math.max(...residues.map(residue=>residue.confidence))};
}
export type ProjectedResidue = AlphaFoldResidue & {px:number;py:number;depth:number};
// A rigid display rotation only. Fixed scale preserves the same framing at every angle.
export function projectAlphaFold(angle:number, residues:readonly AlphaFoldResidue[]=ALPHAFOLD_RESIDUES, frame?:{start:number;end:number}):ProjectedResidue[]{
  const framed=frame?residues.filter(residue=>residue.index>=frame.start&&residue.index<=frame.end):residues;
  const center={x:0,y:0,z:0};
  for(const residue of framed){center.x+=residue.x/framed.length;center.y+=residue.y/framed.length;center.z+=residue.z/framed.length;}
  const radius=Math.max(1,...framed.map(residue=>Math.hypot(residue.x-center.x,residue.y-center.y,residue.z-center.z)));
  const yaw=angle*Math.PI/180,tilt=-18*Math.PI/180,scale=126/radius;
  return residues.map(residue=>{
    const x=residue.x-center.x,y=residue.y-center.y,z=residue.z-center.z;
    const rx=x*Math.cos(yaw)+z*Math.sin(yaw),rz=-x*Math.sin(yaw)+z*Math.cos(yaw);
    const ry=y*Math.cos(tilt)-rz*Math.sin(tilt),depth=y*Math.sin(tilt)+rz*Math.cos(tilt);
    return {...residue,px:210+rx*scale,py:150-ry*scale,depth:depth*scale};
  });
}
