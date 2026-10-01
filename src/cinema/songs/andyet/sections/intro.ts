import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { CAM, GODS, attachGodTable, getGodTable, shoot, type GodTable } from '../../../heroes/godtable.ts';

/** INTRO (work in progress): the gods' table look-dev. */
let gt: GodTable | null = null;
const section: CinemaSection = {
  async setup(ctx) {
    gt = await getGodTable(ctx);
  },
  update(ctx, sub) {
    if (!gt) return;
    attachGodTable(gt, ctx);
    const t = sub.t;
    const masks = Object.fromEntries(GODS.map((g) => [g, { light: 1, peer: t > 20 ? 1 : 0, laugh: t > 25 ? 1 : 0 }]));
    gt.update({ t, masks, layers: { fires: t > 10 ? 1 : 0, cities: t > 12 ? 1 : 0, moon: t > 14 ? 1 : 0 }, track2: t > 16 ? 1 : 0, newChair: t > 18 ? 1 : 0, trail: 5 });
    ctx.cin.scene.background = new THREE.Color(0x010203);
    const P = ctx.cin.portrait;
    const v = Math.floor(t / 2) % 4;
    shoot(ctx.cin, v === 0 ? CAM.wide(P) : v === 1 ? CAM.topDown(P) : v === 2 ? CAM.overApe(P) : CAM.mask('whale', P));
  },
};
export default section;
