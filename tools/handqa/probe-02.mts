// No. 02 intro: the ape-god's hand trajectory per output frame: speed and acceleration of the wrist and index tip.
import * as THREE from 'three';
import { introHandForTests as I } from '../../src/cinema/songs/andyet/sections/intro.ts';
import { boneFrames } from '../../src/cinema/heroes/ay-hand.ts';
import { padLocal } from '../../src/cinema/heroes/hand-real.ts';
const T: any = I.FB;
const neck = new THREE.Vector3(0, 0.33, 0.02);
const S = I.buildStage(neck);
const path = I.buildIntroPath(S, T);
const fps = 30;
const t0 = Number(process.argv[2] ?? 13.4), t1 = Number(process.argv[3] ?? 22.4);
const rows: any[] = [];
const hs = I.HAND_SCALE;
for (let i = Math.round(t0 * fps); i <= Math.round(t1 * fps); i++) {
  const t = i / fps;
  const h: any = path.at(t);
  const F = boneFrames(h.pose);
  const q = h.quat;
  const pt = (v: THREE.Vector3) => v.multiplyScalar(hs).applyQuaternion(q).add(h.pos);
  rows.push({ t, w: h.pos.clone(), tip: pt(padLocal(0, F)), thumb: pt(padLocal(4, F)), wrist: Math.atan2(h.pose.armDir[1], -h.pose.armDir[0]), py: h.piece.pos.y });
}
const sp = (a: THREE.Vector3, b: THREE.Vector3) => a.distanceTo(b) * fps;
let out = 't,wv,wa,tipv,tipa,thv,tha,wristrad,tipy,piecey\n';
for (let i = 2; i < rows.length; i++) {
  const r = rows[i], p = rows[i - 1], q = rows[i - 2];
  const av = (k: string) => new THREE.Vector3().copy(r[k]).sub(p[k]).multiplyScalar(fps);
  const pv = (k: string) => new THREE.Vector3().copy(p[k]).sub(q[k]).multiplyScalar(fps);
  const acc = (k: string) => av(k).sub(pv(k)).length() * fps;
  out += [r.t.toFixed(3), av('w').length().toFixed(3), acc('w').toFixed(1), av('tip').length().toFixed(3), acc('tip').toFixed(1), av('thumb').length().toFixed(3), acc('thumb').toFixed(1), r.wrist.toFixed(3), r.tip.y.toFixed(4), r.py.toFixed(4)].join(',') + '\n';
}
process.stdout.write(out);
