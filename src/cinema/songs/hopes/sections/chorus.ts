import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { VOICES } from '../look.ts';
import { Cabinet } from '../../../heroes/hc-cabinet.ts';

/** CHORUS (builder C): work in progress. Look-dev of the cabinet hero. */
let cab: Cabinet | null = null;
const section: CinemaSection = {
  async setup(ctx) {
    cab = new Cabinet({ env: ctx.cin.envMap });
    await cab.ready;
    ctx.group.add(cab.group);
    const amb = new THREE.AmbientLight(0xffe2b0, 0.05);
    ctx.group.add(amb);
    const key = new THREE.SpotLight(0xffc27a, 6, 8, 0.5, 0.7, 2);
    key.position.set(-1.5, 2.6, 2.2);
    key.target.position.set(0, 1, 0);
    ctx.group.add(key, key.target);
  },
  update(ctx, sub) {
    const t = sub.t;
    const u = THREE.MathUtils.clamp((t - 80) / 13, 0, 1);
    cab!.update({ t, glow: 1, lit: THREE.MathUtils.clamp((t - 79.6) / 2, 0, 1), open: 0, empty: THREE.MathUtils.clamp((t - 88) / 2, 0, 1) });
    const cam = new THREE.Vector3(0.6 - u * 0.8, 1.25, 3.2 - u * 1.2);
    ctx.cin.shot(cam, new THREE.Vector3(0, 1.05, 0), { fov: 35, aperture: 0.01 });
    ctx.cin.scene.background = new THREE.Color(0x030305);
    ctx.cin.grade.bloom = 0.5;
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
