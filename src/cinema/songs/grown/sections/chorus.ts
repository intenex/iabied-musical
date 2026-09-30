import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { HUD, mono } from '../../../hud.ts';

// PLACEHOLDER — replaced by the section build (see docs/storyboard-03.md)
let label: Text3D;

const section: CinemaSection = {
  setup(ctx) {
    label = text3d('chorus'.toUpperCase(), { font: 'display', size: 1.4, color: 0xece6d8 });
    ctx.group.add(label);
  },
  update(ctx, sub) {
    const s = ctx.clock.sp;
    ctx.cin.shot({ x: Math.sin(sub.t * 0.3) * 1.5, y: 0.3, z: 6 - s }, { x: 0, y: 0, z: 0 }, { fov: 35, aperture: 0.05 });
    ctx.cin.scene.background = new THREE.Color(0x05070b);
    void ctx;
  },
  hud(ctx, t) {
    const c = ctx.cin.hud;
    mono(c, 14);
    c.fillStyle = HUD.dim;
    c.fillText(`${ctx.id} · ${t.toFixed(2)}s · placeholder`, 56, ctx.cin.H - 50);
  },
};
export default section;
