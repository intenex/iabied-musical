// No. 11: search the phone grip (the hand's angle across the phone's back, where the wrist sits) for one where the thumb reaches the screen with its pad flat and joints natural.
import * as THREE from 'three';
import { thumbIK, GRIP } from '../../src/cinema/heroes/mn-hand.ts';
const tg = [[195, 620], [120, 560], [300, 300], [230, 330], [120, 720], [320, 700], [195, 480]];
const out: any[] = [];
for (const th of [0.55, 0.65, 0.75, 0.85, 0.95]) {
  const dirX = new THREE.Vector3(-Math.sin(th + 0.3), Math.cos(th + 0.3), -0.015);
  for (const wz of [-0.0228, -0.016, -0.01]) for (const wyOff of [-0.02, 0, 0.02]) {
    // the fingertips stay on the phone's left edge: the wrist is 0.15 m back along X from about (-0.03, y0)
    const X = dirX.clone().normalize();
    const Y = new THREE.Vector3(0.009, -0.014, -1).addScaledVector(X, -new THREE.Vector3(0.009, -0.014, -1).dot(X)).normalize();
    const Z = new THREE.Vector3().crossVectors(X, Y);
    const W = new THREE.Vector3(-0.03, 0.01 + wyOff, wz).addScaledVector(X, -0.15);
    W.z = wz;
    const H = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(W);
    let errs = 0, face = 0, fl = 0, n = 0;
    const rows: string[] = [];
    for (const [x, y] of tg) {
      const s = thumbIK(H, x, y, 0);
      errs = Math.max(errs, s.err * 1000);
      face += s.facing;
      fl = Math.max(fl, s.q[0]);
      n++;
    }
    out.push({ th: th + 0.3, wz, W: W.toArray().map((v) => +v.toFixed(3)), maxErr: +errs.toFixed(1), face: +(face / n).toFixed(2), maxFlex0: +fl.toFixed(2) });
  }
}
out.sort((a, b) => a.maxErr - b.maxErr + 4 * (b.face - a.face));
for (const r of out.slice(0, 10)) console.log(JSON.stringify(r));
