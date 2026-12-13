/**
 * A relaxed A-pose for skinning and a closer stance for the character turn.
 * Use the same two-bone solver, wrist frames and finger lengths as the book.
 * This file exports joints only. The studio and film meshes share one sculpt.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Vector3 as V, Matrix4, Quaternion } from 'three';
import { DIMS, BONES, type CharId } from '../../src/cinema/look/toy/rig.ts';
import { handCapsules, HANDS } from '../../src/cinema/look/toy/hands.ts';
import { ToyCharacter } from '../../src/cinema/look/toy/character.ts';

const out = 'out/june-felix/studio';
mkdirSync(out,{recursive:true});

function fit(id:CharId, relaxed:boolean){
  const c=ToyCharacter.motionRig(id);
  const d=DIMS[id],s=d.S;
  const hy=d.ankle+d.thigh+d.shin-.0047;
  const point=(x:number,y:number,z:number)=>new V(x*s,y*s,z*s);
  const arm=(sign:number)=>{
    const angle=relaxed?.296:.77;
    const z=relaxed?.148:.096;
    const axis=new V(sign*Math.sin(angle),-Math.cos(angle),z).normalize();
    const reach=(d.upper+d.fore)*(relaxed?.966:.986);
    const start=point(sign*d.shoulderX,hy+d.shoulderY,-.014);
    const wrist=start.clone().addScaledVector(axis,reach*s);
    const forward=axis.clone().add(new V(-.08*sign,0,relaxed?.19:.135)).normalize();
    const side=new V().crossVectors(new V(sign,.12,-.18),forward).normalize();
    const up=new V().crossVectors(forward,side).normalize();
    const hand=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,up,forward));
    return {wrist,hand,pole:new V(sign*.2,-.1,-1),fingers:relaxed?HANDS.relaxed:HANDS.flat};
  };
  const foot=(sign:number)=>({
    pos:point(sign*(d.hipX+.024),d.ankle,relaxed?.032*sign:0),yaw:sign*(relaxed?.143:.054)
  });
  c.pose({
    pelvis:point(0,hy,0),yaw:0,
    feet:{L:foot(1),R:foot(-1)},arms:{L:arm(1),R:arm(-1)},face:{}
  });
  c.root.updateMatrixWorld(true);
  const floats:number[]=[];
  const position=(p:V)=>floats.push(...p.multiplyScalar(1000).toArray());
  for(const b of c.bones.slice(0,BONES.length)){
    position(new V().setFromMatrixPosition(b.matrixWorld));
    for(let k=0;k<3;k++)floats.push(...new V().setFromMatrixColumn(b.matrixWorld,k).normalize().toArray());
  }
  for(const side of ['L','R'] as const){
    const h=c.hands[side],m=c.handWorld(side),scale=1000*d.S*d.hand;
    for(const seg of handCapsules(h.bones,h.mirror))if(seg.bone>0){
      if(seg.bone%3===1){position(seg.a.applyMatrix4(m));floats.push(seg.ra*scale);}
      position(seg.b.applyMatrix4(m));floats.push(seg.rb*scale);
    }
  }
  if(floats.length!==19*12+40*4||!floats.every(Number.isFinite))throw Error('Invalid joints for '+id);
  writeFileSync(out+'/'+id+(relaxed?'-stand':'-bind')+'.rig',new Float32Array(floats));
}
for(const id of ['june','felix','okafor','ada'] as const){
  fit(id,false);
  fit(id,true);
}
