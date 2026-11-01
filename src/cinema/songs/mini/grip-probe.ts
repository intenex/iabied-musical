// THE GRIP PROBE (No. 11, sweep 7): prints each finger of the phone hand as mn-hand.ts solves it (GRIP.fingers, then the
// end joint closed until it touches): its joints, axis and nail direction and the tip, in the phone frame (mm). The
// band is at x = -35.6 (left edge), the back at z = -3.95, the glass at +3.95. Run: npx tsx src/cinema/songs/mini/grip-probe.ts
// [--flex0 a,b,c] (one start flex for every finger) [--sp a,b,c] (the solve speeds) [--wz m] [--wall m] [--tip m]
import * as THREE from 'three';
import { restPose, solveGrip, boneFrames, ANATOMY } from '../../heroes/ay-hand.ts';
import { GRIP } from '../../heroes/mn-hand.ts';
const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const wallOut = Number(arg('wall', '0.08'));
const speeds = arg('sp', '0,0,1').split(',').map(Number) as [number, number, number];
const tipStop = Number(arg('tip', String(GRIP.tipStop)));
const flex0 = arg('flex0', '');
function phoneSDF(x: number, y: number, z: number) {
  const hw = 0.0356, hh = 0.0734, hd = 0.00395, r = 0.0108, e = 0.0016;
  const qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
  const plan = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  const qz = Math.abs(z) - (hd - e);
  const d2x = Math.max(plan + e, 0), d2z = Math.max(qz, 0);
  return Math.hypot(d2x, d2z) + Math.min(Math.max(plan + e, qz), 0) - e;
}
function gripSDF(x: number, y: number, z: number) {
  const hw = 0.0356 + 0.0004, hh = 0.0734 + 0.0004, r = 0.0108;
  const qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
  const plan = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  const above = Math.max(plan - wallOut, tipStop - z, z - 0.05);
  return Math.min(phoneSDF(x, y, z), above);
}
const wz = Number(arg("wz", String(GRIP.wrist.z))); const wx = Number(arg("wx", String(GRIP.wrist.x))); const W = new THREE.Vector3(wx, GRIP.wrist.y, wz);
const X = GRIP.X.clone().normalize();
const Y = GRIP.Y.clone().addScaledVector(X, -GRIP.Y.dot(X)).normalize();
const Z = new THREE.Vector3().crossVectors(X, Y);
const HB = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(W);
const M = HB.elements;
const inHand = (f: any) => (x: number, y: number, z: number) => f(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
const P0 = restPose();
// the grip as mn-hand.ts builds it: GRIP.fingers (yaw, flex) with the end joint opened by GRIP.close, then closed by the solve
P0.fingers.forEach((f, i) => { const F = GRIP.fingers[i]; f.flex = flex0 ? flex0.split(',').map(Number) as any : [F.flex[0], F.flex[1], F.flex[2] - GRIP.close]; f.yaw = F.yaw; });
const q = GRIP.q0;
P0.thumb = { flex0: q[0], swing: q[1], roll: q[2], flex: [q[3], q[4]] };
P0.armDir = [-0.95, -0.1, 0.2];
const P = solveGrip(P0, inHand(gripSDF), { press: 0.0006, speeds });
const fr = boneFrames(P);
const f3 = (v: THREE.Vector3) => `(${(v.x * 1000).toFixed(1)}, ${(v.y * 1000).toFixed(1)}, ${(v.z * 1000).toFixed(1)})`;
const d3 = (v: THREE.Vector3) => `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;
for (let d = 0; d < 4; d++) {
  const D = ANATOMY.digits[d];
  const flex = P.fingers[d].flex.map((v) => v.toFixed(2)).join(',');
  const lines: string[] = [];
  for (let k = 0; k < 3; k++) {
    const m = HB.clone().multiply(fr[2 + d * 3 + k]);
    const o = new THREE.Vector3().setFromMatrixPosition(m);
    const ax = new THREE.Vector3().setFromMatrixColumn(m, 0).normalize();
    const back = new THREE.Vector3().setFromMatrixColumn(m, 1).normalize();
    lines.push(`  k${k} at ${f3(o)}mm axis ${d3(ax)} nail ${d3(back)}`);
    if (k === 2) { const tip = o.clone().addScaledVector(ax, D.len[2]); lines.push(`  tip ${f3(tip)}mm`); }
  }
  console.log(`finger ${d} flex ${flex}`); console.log(lines.join('\n'));
}
