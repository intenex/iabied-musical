import { memo, useId } from 'react';
import './luminous-field.css';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const unit = ([x,y,z]: V3): V3 => { const n = Math.hypot(x,y,z) || 1; return [x/n,y/n,z/n]; };
const cross = (a: V3,b: V3): V3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const turn = ([x,y,z]: V3): V3 => {
  const a=.54,b=-.44,c=.16;
  const yy=y*Math.cos(a)-z*Math.sin(a),zz=y*Math.sin(a)+z*Math.cos(a);
  const xx=x*Math.cos(b)+zz*Math.sin(b),zzz=-x*Math.sin(b)+zz*Math.cos(b);
  return [xx*Math.cos(c)-yy*Math.sin(c),xx*Math.sin(c)+yy*Math.cos(c),zzz];
};
// A continuous, folded optical ribbon. Geometry and illumination are authored art,
// outside the teaching instruments; no values are presented as measured data.
function spine(t:number): V3 { return [85*(Math.sin(t)+1.75*Math.sin(2*t)),79*(Math.cos(t)-1.75*Math.cos(2*t)),61*Math.sin(3*t)]; }
function point(t:number,v:number):V3 {
  const p=spine(t),q=spine(t+.001),tangent=unit([q[0]-p[0],q[1]-p[1],q[2]-p[2]]);
  const n=unit(cross(tangent,[0,0,1])),b=unit(cross(tangent,n));
  const twist=t*.5+.8,wide=39+12*Math.sin(t*3+.7);
  const a=wide*Math.cos(v),d=23*Math.sin(v);
  return turn([p[0]+n[0]*(a*Math.cos(twist)-d*Math.sin(twist))+b[0]*(a*Math.sin(twist)+d*Math.cos(twist)),p[1]+n[1]*(a*Math.cos(twist)-d*Math.sin(twist))+b[1]*(a*Math.sin(twist)+d*Math.cos(twist)),p[2]+n[2]*(a*Math.cos(twist)-d*Math.sin(twist))+b[2]*(a*Math.sin(twist)+d*Math.cos(twist))]);
}
const project=([x,y,z]:V3) => [300+x*(1+z*.0009),240+y*.8-z*.17];
const light=unit([-.48,-.62,1]);
const faces=Array.from({length:144},(_,i)=>Array.from({length:24},(_,j)=>{
  const t=i/144*TAU,v=j/24*TAU;
  const points=[point(t,v),point(t+TAU/144,v),point(t+TAU/144,v+TAU/24),point(t,v+TAU/24)];
  const a=points[0],b=points[1],c=points[3];
  let normal=unit(cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[c[0]-a[0],c[1]-a[1],c[2]-a[2]]));
  const center=turn(spine(t+TAU/288)),surface=points.reduce((sum,p)=>[sum[0]+p[0]/4,sum[1]+p[1]/4,sum[2]+p[2]/4] as V3,[0,0,0] as V3);
  if(normal.reduce((sum,n,k)=>sum+n*(surface[k]-center[k]),0)<0)normal=normal.map(n=>-n) as V3;
  const diffuse=Math.max(0,normal[0]*light[0]+normal[1]*light[1]+normal[2]*light[2]);
  const shine=Math.pow(diffuse,12),edge=Math.pow(1-Math.abs(normal[2]),3);
  const spectral=(Math.sin(t+v*.3)+1)/2;
  const rgb=[35+diffuse*(144+spectral*28)+shine*95+edge*18,49+diffuse*(164-spectral*20)+shine*92+edge*22,78+diffuse*167+shine*72+edge*25].map(n=>Math.min(255,Math.round(n)));
  return {z:points.reduce((sum,p)=>sum+p[2],0)/4,points:points.map(p=>project(p).map(n=>n.toFixed(2)).join(',')).join(' '),color:`rgb(${rgb.join(',')})`};
})).flat().sort((a,b)=>a.z-b.z);
const seams=Array.from({length:3},(_,i)=>Array.from({length:209},(_,j)=>project(point(j/208*TAU,[.2,2.1,4.2][i]))).map(([x,y],j)=>`${j?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' '));

export const LuminousField=memo(function LuminousField({className=''}:{className?:string}){
  const id=`prism-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  return <svg className={`ob-light-sculpture prism-sculpture ${className}`} viewBox="0 0 600 480" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={`${id}-aura`}><stop stopColor="#6cb4ff" stopOpacity=".32"/><stop offset=".5" stopColor="#6c5cda" stopOpacity=".13"/><stop offset="1" stopColor="#2b5fa9" stopOpacity="0"/></radialGradient>
      <radialGradient id={`${id}-floor`}><stop stopColor="#57c9fa" stopOpacity=".22"/><stop offset="1" stopColor="#415bef" stopOpacity="0"/></radialGradient>
      <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#e1ffff"/><stop offset=".24" stopColor="#77efff"/><stop offset=".54" stopColor="#95a4ff"/><stop offset=".82" stopColor="#e8baff"/><stop offset="1" stopColor="#e9fbff"/></linearGradient>
      <linearGradient id={`${id}-beam`}><stop stopColor="#b9edff" stopOpacity="0"/><stop offset=".48" stopColor="#e6ffff" stopOpacity=".8"/><stop offset=".52" stopColor="#a4d6ff" stopOpacity=".8"/><stop offset="1" stopColor="#b9edff" stopOpacity="0"/></linearGradient>
    </defs>
    <ellipse cx="300" cy="240" rx="290" ry="230" fill={`url(#${id}-aura)`}/>
    <ellipse cx="300" cy="451" rx="205" ry="26" fill={`url(#${id}-floor)`}/>
    <g className="prism-solid" strokeWidth=".35" strokeLinejoin="round">{faces.map((face,i)=><polygon key={i} points={face.points} fill={face.color} stroke={face.color}/>)}</g>
    <g className="prism-caustics" fill="none" stroke={`url(#${id}-edge)`} strokeWidth=".75" opacity=".53">{seams.map((d,i)=><path key={i} d={d}/>)}</g>
    <path className="prism-beam" d="M36 242H566" stroke={`url(#${id}-beam)`} strokeWidth=".7" opacity=".42"/>
    <g className="prism-glints" fill="#e3fdff"><path d="m171 103 2 10 10 2-10 2-2 10-2-10-10-2 10-2Z" opacity=".8"/><path d="m429 311 1 6 6 1-6 1-1 6-1-6-6-1 6-1Z" opacity=".75"/></g>
  </svg>;
});
