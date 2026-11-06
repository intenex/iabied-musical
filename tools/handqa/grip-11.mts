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
