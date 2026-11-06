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

// the tap's path per output frame: thumb pad speed and acceleration, the joints' speed (rad/s), before the release vs now
import { MnPhone } from '../../src/cinema/heroes/mn-phone.ts';
const tapT = 2;
const taps = [{ x: 215, y: 620, t: tapT, hold: 0.1, approach: 0.9 }];
const fps = 30;
const rows: any[] = [];
for (let i = 0; i <= 3.6 * fps; i++) {
  const t = i / fps;
  const th = (MnPhone.prototype as any).tapAt.call({ tapRaw: (MnPhone.prototype as any).tapRaw }, t, taps);
  const s = thumbIK(H0(), th.x, th.y, th.lift);
  rows.push({ t, th, q: s.q });
}
function H0() {
  const X = GRIP.X.clone().normalize();
  const Y = GRIP.Y.clone().addScaledVector(X, -GRIP.Y.dot(X)).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(GRIP.wrist);
}
let line = 't,x,y,lift,vUI,aUI,jointV\n';
for (let i = 2; i < rows.length; i++) {
  const r = rows[i], p = rows[i - 1], q = rows[i - 2];
  const v = (a: any, b: any) => Math.hypot(a.th.x - b.th.x, a.th.y - b.th.y, (a.th.lift - b.th.lift) * 5.9) * fps;
  const jv = Math.max(...r.q.map((x: number, k: number) => Math.abs(x - p.q[k]) * fps));
  line += [r.t.toFixed(3), r.th.x.toFixed(1), r.th.y.toFixed(1), r.th.lift.toFixed(2), v(r, p).toFixed(0), Math.abs(v(r, p) - v(p, q)).toFixed(0), jv.toFixed(2)].join(',') + '\n';
}
console.log(line);
