// No. 11: the grip by numbers, in the phone's frame (mm): where each joint sits, and the thumb IK over the screen (residual, facing, joints, the thumb's heights).
//   npx tsx tools/handqa/grip-11.mts
import * as THREE from 'three';
import { thumbIK, GRIP, handBasisForQA, gripPoseForQA } from '../../src/cinema/heroes/mn-hand.ts';
import { boneFrames, boneOf, ANATOMY } from '../../src/cinema/heroes/ay-hand.ts';
const H = handBasisForQA();
const mm = (v: THREE.Vector3) => `${(v.x * 1000).toFixed(0)},${(v.y * 1000).toFixed(0)},${(v.z * 1000).toFixed(0)}`;
const P = gripPoseForQA();
const F = boneFrames(P);
const pt = (m: THREE.Matrix4, x = 0) => new THREE.Vector3(x, 0, 0).applyMatrix4(m).applyMatrix4(H);
console.log('wrist', mm(new THREE.Vector3().applyMatrix4(H)));
for (let d = 0; d < 5; d++) {
  const D = ANATOMY.digits[d];
  console.log(['index', 'middle', 'ring', 'pinky', 'thumb'][d], [0, 1, 2].map((k) => mm(pt(F[boneOf(d, k)]))).join('  '), ' tip', mm(pt(F[boneOf(d, 2)], D.len[2])), ' flex', d < 4 ? P.fingers[d].flex.map((v) => v.toFixed(2)).join(' ') : '');
}
console.log('   target      err mm  face   flex0 swing roll  mcp   ip   twist |  mcp xyz       ip xyz        tip xyz');
const P2 = gripPoseForQA();
for (const [x, y, lift] of [[24, 635, 0], [195, 635, 0], [366, 635, 0], [43, 687, 0], [195, 687, 0], [347, 687, 0], [80, 739, 0], [195, 739, 0], [310, 739, 0], [195, 791, 0], [350, 791, 0], [200, 585, 0], [300, 400, 0], [195, 300, 0], [195, 180, 0], [60, 120, 0], [430, 490, -2], [398, 836, 0.8], [412, 905, 0.8], [195, 620, 6], [330, 690, 5]]) {
  const s = thumbIK(H, x, y, lift);
  P2.thumb = { flex0: s.q[0], swing: s.q[1], roll: s.q[2], flex: [s.q[3], s.q[4]], twist: s.q[5] };
  const G = boneFrames(P2);
  const L = ANATOMY.digits[4].len[2];
  console.log(`${x},${y},${lift}`.padEnd(12), (s.err * 1000).toFixed(1).padStart(6), s.facing.toFixed(2).padStart(6), s.q.map((v: number) => v.toFixed(2).padStart(6)).join(''), ' |', mm(pt(G[boneOf(4, 1)])).padEnd(14), mm(pt(G[boneOf(4, 2)])).padEnd(14), mm(pt(G[boneOf(4, 2)], L)), ' nail', (() => { const n = new THREE.Vector3(0, 1, 0).transformDirection(G[boneOf(4, 2)]).transformDirection(H); return `${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}`; })());
}

// how far the hand enters the phone, per thumb target: the hand's posed surface sampled at points on the phone's skin (mm; negative = inside the hand)
import { realField } from '../../src/cinema/heroes/hand-real.ts';
const Hinv = H.clone().invert();
const phonePts: THREE.Vector3[] = [];
{
  const hw = 0.0356, hh = 0.0734, hd = 0.00395;
  for (let i = 0; i <= 36; i++) for (let j = 0; j <= 72; j++) for (const z of [hd, -hd]) phonePts.push(new THREE.Vector3(-hw + (2 * hw * i) / 36, -hh + (2 * hh * j) / 72, z));
  for (let j = 0; j <= 72; j++) for (const x of [hw, -hw]) for (const z of [-hd, 0, hd]) phonePts.push(new THREE.Vector3(x, -hh + (2 * hh * j) / 72, z));
  for (let i = 0; i <= 36; i++) for (const y of [hh, -hh]) for (const z of [-hd, 0, hd]) phonePts.push(new THREE.Vector3(-hw + (2 * hw * i) / 36, y, z));
}
console.log('target → deepest the phone is inside the hand (mm) at phone x,y,z (mm), and how many sample points are inside');
for (const [x, y, lift] of [[430, 490, -2], [200, 585, 0], [195, 687, 0], [43, 687, 0], [350, 640, 0], [195, 791, 0], [215, 314, 0]]) {
  const s = thumbIK(H, x, y, lift);
  P2.thumb = { flex0: s.q[0], swing: s.q[1], roll: s.q[2], flex: [s.q[3], s.q[4]], twist: s.q[5] };
  const f = realField(P2, { thumb: GRIP.thumb }).sdf;
  let worst = 1e9, at = new THREE.Vector3(), n = 0, ng = 0, wg = 1e9, ag = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (const p of phonePts) {
    q.copy(p).applyMatrix4(Hinv);
    const d = f(q.x, q.y, q.z) * GRIP.size * 1000;
    if (d < 0) n++;
    if (d < worst) { worst = d; at = p; }
    if (p.z > 0.003 && Math.abs(p.x) < 0.033 && d < 0) ng++;
    if (p.z > 0.003 && Math.abs(p.x) < 0.033 && d < wg) { wg = d; ag = p; }
  }
  console.log(`${x},${y},${lift}`.padEnd(12), worst.toFixed(1).padStart(6), mm(at).padEnd(14), n, ' | on the glass:', wg.toFixed(1), mm(ag), ng);
}
