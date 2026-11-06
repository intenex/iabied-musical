// No. 11: the thumb IK across the screen: residual, how squarely the pad faces the glass, the joint angles.
import * as THREE from 'three';
import { thumbIK, GRIP } from '../../src/cinema/heroes/mn-hand.ts';
const X = GRIP.X.clone().normalize();
const Y = GRIP.Y.clone().addScaledVector(X, -GRIP.Y.dot(X)).normalize();
const Z = new THREE.Vector3().crossVectors(X, Y);
const H = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(GRIP.wrist);
for (const [x, y, lift] of [[195, 620, 0], [100, 500, 0], [300, 300, 0], [195, 200, 0], [80, 720, 0], [320, 700, 0], [430, 490, -2], [195, 620, 6]]) {
  const s = thumbIK(H, x, y, lift);
  console.log(x, y, lift, 'err mm', (s.err * 1000).toFixed(2), 'facing', s.facing.toFixed(2), 'q', s.q.map((v: number) => v.toFixed(2)).join(' '));
}
