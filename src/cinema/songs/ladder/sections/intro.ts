import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { CLIMB } from '../look.ts';
import { NeonSign, NIGHT, neonFrame, ldSurface, strike, sputter, chase, LD_U } from '../../../heroes/ld-neon.ts';
import { LD } from '../palette.ts';

/** LOOK-DEV (builder A, temporary): the neon kit's test sign. Replaced by the intro proper. */
let s: NeonSign;
let ids: { payout: number[]; num: number[]; top: number[]; q: number[]; rung: number; rail: number[] };
const section: CinemaSection = {
  setup(ctx) {
    NIGHT.hook(ctx.group);
    s = new NeonSign();
    const f = neonFrame({ x: -2.2, y: 2.2, z: 0 });
    s.backer({ frame: f, w: 3.6, h: 1.6, color: '#121418' });
    const p = s.text('Payout', { id: 'ld/lab/payout', frame: f, box: { w: 3.2, h: 0.75 }, style: 'script', gas: 'gold', valign: 'top' });
    const fn = neonFrame({ x: -2.2, y: 1.75, z: 0 });
    const n = s.text('$10,000,000,000', { id: 'ld/lab/num', frame: fn, box: { w: 3.3, h: 0.55 }, gas: 'gold' });
    const ft = neonFrame({ x: 2.0, y: 2.2, z: 0 });
    s.backer({ frame: ft, w: 2.4, h: 1.6, color: '#121418' });
    const t = s.text('Top rung?', { id: 'ld/lab/top', frame: ft, box: { w: 2.2, h: 0.7 }, style: 'script', gas: 'danger', valign: 'top' });
    const fq = neonFrame({ x: 2.0, y: 1.75, z: 0 });
    const q = s.text('??', { id: 'ld/lab/q', frame: fq, box: { w: 1.2, h: 0.6 }, gas: 'danger' });
    const rung = s.tube([{ x: -0.7, y: 0.6, z: 0.6 }, { x: 0.7, y: 0.6, z: 0.6 }], { gas: 'rung', radius: 0.02 });
    const rail = [
      s.tube([{ x: -0.7, y: -0.5, z: 0.6 }, { x: -0.7, y: 4.5, z: 0.6 }], { gas: 'rung', radius: 0.02 }),
      s.tube([{ x: 0.7, y: -0.5, z: 0.6 }, { x: 0.7, y: 4.5, z: 0.6 }], { gas: 'rung', radius: 0.02 }),
    ];
    s.light(p.tubes.concat(n.tubes), { p0: { x: -3.8, y: 2, z: 0.2 }, p1: { x: -0.6, y: 2, z: 0.2 }, power: 2.5 });
    s.light(t.tubes, { p0: { x: 1.0, y: 2.2, z: 0.2 }, p1: { x: 3.0, y: 2.2, z: 0.2 }, power: 1.5 });
    s.light(rung, { p0: { x: -0.7, y: 0.6, z: 0.6 }, p1: { x: 0.7, y: 0.6, z: 0.6 }, power: 1.5 });
    s.build();
    ids = { payout: p.tubes, num: n.tubes, top: t.tubes, q: q.tubes, rung, rail };
    ctx.group.add(s.group);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), ldSurface({ color: LD.roof, rough: 0.6, wet: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.5;
    ctx.group.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), ldSurface({ color: '#2a201c', rough: 0.8, wet: 0.3, grit: 30 }));
    wall.position.set(0, 9, -0.12);
    ctx.group.add(wall);
  },
  update(ctx, sub) {
    const t = sub.frameT;
    ctx.cin.scene.background = new THREE.Color(LD.night);
    LD_U.ldCloudBase.value = 12;
    s.strikeAt(ids.payout, 1.0, t, 1);
    s.strikeAt(ids.num, 2.0, t, 2);
    ids.num.forEach((id, i) => (s as NeonSign).set(id, s.level(id) * (1 - 0.0 * chase(t, i))));
    s.strikeAt(ids.top, 1.4, t, 3);
    ids.q.forEach((id, i) => s.set(id, sputter(t, 5 + i)));
    s.strikeAt(ids.rung, 0.5, t, 4);
    s.strikeAt(ids.rail, 0.2, t, 6);
    s.update(ctx.cin);
    const portrait = ctx.cin.portrait;
    const z = portrait ? 11 : 7.5;
    ctx.cin.shot(new THREE.Vector3(0.3 * Math.sin(sub.t * 0.2), 1.6, z), new THREE.Vector3(0, 1.9, 0), { fov: 40, aperture: 0.02 });
    ctx.cin.grade.exposure = 1.0;
    void strike;
  },
  lyrics: () => ({ ...CLIMB, place: 'high' }),
};
export default section;
